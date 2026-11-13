#!/usr/bin/env python3
"""Generate the Spot Showdown pixel-art launcher icons (stdlib only, no Pillow)."""
import os
import struct
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.normpath(os.path.join(HERE, "..", "android", "res"))
WEB_ICONS = os.path.normpath(os.path.join(HERE, "..", "web", "icons"))

BG = (10, 18, 38, 255)
BG2 = (6, 10, 22, 255)
GLOW = (16, 30, 62, 255)
GOLD = (245, 196, 81, 255)
GOLD2 = (255, 217, 122, 255)
GOLDD = (168, 121, 28, 255)
WHITE = (255, 253, 245, 255)
PATCH = (26, 34, 51, 255)
CYAN = (46, 230, 214, 255)


def grid(n, bg=None):
    return [[bg if bg is not None else (0, 0, 0, 0) for _ in range(n)] for _ in range(n)]


def put(g, x, y, c):
    if 0 <= x < len(g) and 0 <= y < len(g):
        g[y][x] = c


def disk(g, cx, cy, r, c):
    rr = r * r
    for y in range(len(g)):
        for x in range(len(g)):
            dx = x - cx
            dy = y - cy
            if dx * dx + dy * dy <= rr:
                g[y][x] = c


def ring(g, cx, cy, r, c, thick=1.0):
    lo = (r - thick + 0.15) ** 2
    hi = (r + 0.45) ** 2
    for y in range(len(g)):
        for x in range(len(g)):
            dx = x - cx
            dy = y - cy
            d = dx * dx + dy * dy
            if lo <= d <= hi:
                g[y][x] = c


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(4))


def make_art(n, mode):
    """mode: legacy | round | foreground"""
    g = grid(n)
    cx = (n - 1) / 2.0
    cy = (n - 1) / 2.0
    ring_r = n * (0.30 if mode == "foreground" else 0.36)
    ball_r = n * (0.20 if mode == "foreground" else 0.235)

    if mode == "legacy" or mode == "round":
        # background: vertical bands + glow behind the ball
        for y in range(n):
            t = y / max(1, n - 1)
            c = lerp(BG, BG2, t)
            for x in range(n):
                g[y][x] = c
        if mode == "round":
            for y in range(n):
                for x in range(n):
                    if (x - cx) ** 2 + (y - cy) ** 2 > (n * 0.5 - 0.4) ** 2:
                        g[y][x] = (0, 0, 0, 0)
        disk(g, cx, cy, ring_r + n * 0.14, GLOW)
        # faint diagonal beam
        beam = (18, 33, 66, 255)
        for y in range(n):
            for x in range(n):
                if (x + y) % 7 == 0 and (x - cx) ** 2 + (y - cy) ** 2 < (ring_r + 3) ** 2:
                    g[y][x] = beam

    # spotlight ring with four tick marks
    ring(g, cx, cy, ring_r, GOLDD, 1.6)
    ring(g, cx, cy, ring_r, GOLD, 1.0)
    ticks = [(0, -1), (1, 0), (0, 1), (-1, 0)]
    for dx, dy in ticks:
        tx = int(round(cx + dx * (ring_r + 1.6)))
        ty = int(round(cy + dy * (ring_r + 1.6)))
        put(g, tx, ty, GOLD2)
        put(g, tx + (1 if dx else 0), ty + (1 if dy else 0), GOLD2)

    # ball shadow
    disk(g, cx + n * 0.035, cy + n * 0.05, ball_r + 0.9, (4, 7, 16, 255))
    # ball
    disk(g, cx, cy, ball_r, WHITE)
    # soccer patches
    disk(g, cx, cy - ball_r * 0.10, max(1.0, ball_r * 0.34), PATCH)
    for i in range(5):
        ang = -1.5708 + i * (6.2832 / 5)
        px = cx + math_cos(ang) * ball_r * 0.66
        py = cy + math_sin(ang) * ball_r * 0.66
        disk(g, px, py, max(0.9, ball_r * 0.22), PATCH)
    # rim shade + highlights
    for y in range(n):
        for x in range(n):
            dx = x - cx
            dy = y - cy
            d = (dx * dx + dy * dy) ** 0.5
            if ball_r - 0.7 <= d <= ball_r and (dx + dy) > 0:
                g[y][x] = (223, 231, 248, 255)
    put(g, int(round(cx - ball_r * 0.42)), int(round(cy - ball_r * 0.52)), (255, 255, 255, 255))
    put(g, int(round(cx - ball_r * 0.22)), int(round(cy - ball_r * 0.62)), (255, 255, 255, 255))
    put(g, int(round(cx + ball_r * 0.45)), int(round(cy + ball_r * 0.30)), CYAN)
    return g


def math_cos(a):
    import math
    return math.cos(a)


def math_sin(a):
    import math
    return math.sin(a)


def upscale(g, size):
    n = len(g)
    block = size // n
    if block < 1:
        block = 1
    art = block * n
    off = (size - art) // 2
    out = [[(0, 0, 0, 0) for _ in range(size)] for _ in range(size)]
    for y in range(n):
        for x in range(n):
            c = g[y][x]
            for by in range(block):
                oy = off + y * block + by
                for bx in range(block):
                    ox = off + x * block + bx
                    if 0 <= ox < size and 0 <= oy < size:
                        out[oy][ox] = c
    return out


def write_png(path, pixels):
    size = len(pixels)
    raw = bytearray()
    for row in pixels:
        raw.append(0)
        for c in row:
            raw.extend(c)
    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data +
                struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))
    png = (b"\x89PNG\r\n\x1a\n" +
           chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)) +
           chunk(b"IDAT", zlib.compress(bytes(raw), 9)) +
           chunk(b"IEND", b""))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(png)


DENSITIES = {
    "mdpi": 48,
    "hdpi": 72,
    "xhdpi": 96,
    "xxhdpi": 144,
    "xxxhdpi": 192,
}
FG_SIZES = {
    "mdpi": 108,
    "hdpi": 162,
    "xhdpi": 216,
    "xxhdpi": 324,
    "xxxhdpi": 432,
}


def main():
    legacy = make_art(24, "legacy")
    rounded = make_art(24, "round")
    fg = make_art(36, "foreground")
    for dens, size in DENSITIES.items():
        base = os.path.join(RES, "mipmap-" + dens)
        write_png(os.path.join(base, "ic_launcher.png"), upscale(legacy, size))
        write_png(os.path.join(base, "ic_launcher_round.png"), upscale(rounded, size))
    for dens, size in FG_SIZES.items():
        base = os.path.join(RES, "drawable-" + dens)
        write_png(os.path.join(base, "ic_launcher_foreground.png"), upscale(fg, size))
    print("icons written to", RES)


def main_pwa():
    """Installable-PWA icons (192 and 512). The art is centred with padding, so it also survives maskable cropping."""
    art = make_art(24, "legacy")
    for size in (192, 512):
        write_png(os.path.join(WEB_ICONS, "icon-%d.png" % size), upscale(art, size))
    print("PWA icons written to", WEB_ICONS)


if __name__ == "__main__":
    import sys
    if "--pwa" in sys.argv:
        main_pwa()
    else:
        main()
