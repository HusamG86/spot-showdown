#!/usr/bin/env python3
"""Strip the MethodParameters class-file attribute.

JDK 21 javac emits MethodParameters on synthetic inner-class constructors with a
zero name_index (shown as "<no name>" by javap). d8 8.2.2 crashes on that with
"NPE: Cannot invoke String.length() because parameter1 is null". The attribute is
purely metadata, so removing it is safe.
"""
import os
import struct
import sys

CP_SIZES = {3: 4, 4: 4, 9: 4, 10: 4, 11: 4, 12: 4, 17: 4, 18: 4}
CP_SIZES.update({7: 2, 8: 2, 16: 2, 19: 2, 20: 2, 15: 3})


def strip(data):
    pos = 0

    def u1():
        nonlocal pos
        v = data[pos]
        pos += 1
        return v

    def u2():
        nonlocal pos
        v = struct.unpack_from(">H", data, pos)[0]
        pos += 2
        return v

    def u4():
        nonlocal pos
        v = struct.unpack_from(">I", data, pos)[0]
        pos += 4
        return v

    if data[:4] != b"\xca\xfe\xba\xbe":
        raise ValueError("not a class file")

    out = bytearray(data[:8])
    pos = 8
    cp_count = u2()
    out += struct.pack(">H", cp_count)

    utf8 = {}
    i = 1
    while i < cp_count:
        start = pos
        tag = u1()
        if tag == 1:
            length = u2()
            utf8[i] = data[pos:pos + length].decode("utf-8", "replace")
            pos += length
        elif tag in (5, 6):
            pos += 8
            i += 1  # Long/Double occupy two constant-pool slots.
        elif tag in CP_SIZES:
            pos += CP_SIZES[tag]
        else:
            raise ValueError("unknown constant pool tag %d at %d" % (tag, start))
        out += data[start:pos]
        i += 1

    start = pos
    pos += 6  # access_flags, this_class, super_class
    iface_count = u2()
    pos += 2 * iface_count
    out += data[start:pos]

    def copy_attrs():
        nonlocal pos
        count = u2()
        kept = []
        for _ in range(count):
            a_start = pos
            name_index = struct.unpack_from(">H", data, pos)[0]
            length = struct.unpack_from(">I", data, pos + 2)[0]
            pos += 6 + length
            if utf8.get(name_index) == "MethodParameters":
                continue
            kept.append(data[a_start:pos])
        out.extend(struct.pack(">H", len(kept)))
        for k in kept:
            out.extend(k)

    def copy_members():
        count = u2()
        out.extend(struct.pack(">H", count))
        for _ in range(count):
            nonlocal pos
            m_start = pos
            pos += 6  # access, name, descriptor
            out.extend(data[m_start:pos])
            copy_attrs()

    copy_members()  # fields
    copy_members()  # methods
    copy_attrs()    # class attributes

    return bytes(out)


def main(argv):
    roots = argv[1:] or ["."]
    changed = 0
    for root in roots:
        for dirpath, _dirnames, filenames in os.walk(root):
            for name in filenames:
                if not name.endswith(".class"):
                    continue
                path = os.path.join(dirpath, name)
                with open(path, "rb") as f:
                    data = f.read()
                fixed = strip(data)
                if fixed != data:
                    with open(path, "wb") as f:
                        f.write(fixed)
                    changed += 1
    print("stripped MethodParameters from %d class files" % changed)


if __name__ == "__main__":
    main(sys.argv)
