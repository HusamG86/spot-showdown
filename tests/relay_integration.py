#!/usr/bin/env python3
"""End-to-end integration test for Spot Showdown WebSocket relay (including reconnect & grace)."""
import asyncio
import base64
import importlib.util
import json
import os
import secrets

HERE = os.path.dirname(os.path.abspath(__file__))
SERVER_PATH = os.path.normpath(os.path.join(HERE, "..", "server", "multiplayer_server.py"))

spec = importlib.util.spec_from_file_location("multiplayer_server", SERVER_PATH)
relay = importlib.util.module_from_spec(spec)
spec.loader.exec_module(relay)


class RawWSClient:
    def __init__(self, reader, writer):
        self.reader = reader
        self.writer = writer

    @classmethod
    async def connect(cls, host, port):
        reader, writer = await asyncio.open_connection(host, port)
        key = base64.b64encode(secrets.token_bytes(16)).decode("ascii")
        req = (
            f"GET / HTTP/1.1\r\n"
            f"Host: {host}:{port}\r\n"
            f"Upgrade: websocket\r\n"
            f"Connection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\n"
            f"Sec-WebSocket-Version: 13\r\n\r\n"
        )
        writer.write(req.encode("ascii"))
        await writer.drain()
        resp = await reader.readuntil(b"\r\n\r\n")
        assert b"101 Switching Protocols" in resp, f"Handshake failed: {resp!r}"
        return cls(reader, writer)

    async def send_json(self, obj):
        data = json.dumps(obj, separators=(",", ":")).encode("utf-8")
        mask = secrets.token_bytes(4)
        masked = bytes(b ^ mask[i % 4] for i, b in enumerate(data))
        size = len(data)
        if size < 126:
            head = bytes([0x81, 0x80 | size])
        else:
            head = bytes([0x81, 0x80 | 126]) + size.to_bytes(2, "big")
        self.writer.write(head + mask + masked)
        await self.writer.drain()

    async def recv_json(self, timeout=5.0):
        opcode, payload = await asyncio.wait_for(relay.read_frame(self.reader), timeout=timeout)
        assert opcode == 1, f"Unexpected opcode {opcode}"
        return json.loads(payload.decode("utf-8"))

    async def close(self):
        try:
            self.writer.close()
            await self.writer.wait_closed()
        except Exception:
            pass


async def run_suite():
    relay.set_grace(1)
    server = await asyncio.start_server(relay.websocket, "127.0.0.1", 0, limit=16384)
    port = server.sockets[0].getsockname()[1]

    async with server:
        # 1. HTTP health check
        r, w = await asyncio.open_connection("127.0.0.1", port)
        w.write(b"GET /health HTTP/1.1\r\nHost: localhost\r\n\r\n")
        await w.drain()
        http_resp = await r.read(1024)
        w.close()
        assert b"spot-showdown relay ok" in http_resp, f"Health check failed: {http_resp!r}"

        # 2. Create, join, tokens, mid-kick disconnect + resume, and regulation win
        c0 = await RawWSClient.connect("127.0.0.1", port)
        c1 = await RawWSClient.connect("127.0.0.1", port)

        await c0.send_json({"type": "create", "name": "HOST", "num": 10, "kit": 0, "kicksPerSide": 3, "shotSeconds": 15})
        w_msg = await c0.recv_json()
        assert w_msg["type"] == "waiting" and len(w_msg.get("token", "")) == 32
        room = w_msg["room"]
        tok0 = w_msg["token"]

        await c1.send_json({"type": "join", "room": room, "name": "GUEST", "num": 9, "kit": 2})
        s0 = await c0.recv_json()
        s1 = await c1.recv_json()
        assert s0["type"] == "start" and s1["type"] == "start"
        assert len(s0["token"]) == 32 and len(s1["token"]) == 32 and s0["token"] != s1["token"]
        assert s0["state"]["shotSeconds"] == 15
        tok1 = s1["token"]

        # Shooter (c0) submits choice, then drops connection abruptly
        await c0.send_json({"type": "choice", "role": "shot", "zone": 0})
        await c0.close()

        offline_msg = await c1.recv_json()
        assert offline_msg["type"] == "peer_offline", f"Expected peer_offline, got {offline_msg}"

        # Bad token resume check
        c_bad = await RawWSClient.connect("127.0.0.1", port)
        await c_bad.send_json({"type": "resume", "room": room, "token": "f" * 32})
        err_msg = await c_bad.recv_json()
        assert err_msg["type"] == "error", f"Expected error for bad token, got {err_msg}"
        await c_bad.close()

        # Legitimate resume by c0
        c0 = await RawWSClient.connect("127.0.0.1", port)
        await c0.send_json({"type": "resume", "room": room, "token": tok0})
        resumed = await c0.recv_json()
        assert resumed["type"] == "resumed" and resumed["status"] == "play"
        assert "shot" in resumed["pending"], f"Expected pending shot in {resumed}"

        online_msg = await c1.recv_json()
        assert online_msg["type"] == "peer_online", f"Expected peer_online, got {online_msg}"

        # Keeper (c1) dives right (zone 2) -> c0 scores (1-0)
        await c1.send_json({"type": "choice", "role": "keeper", "zone": 2})
        r0 = await c0.recv_json()
        r1 = await c1.recv_json()
        assert r0["type"] == "resolved" and r0["result"] == "goal" and r0["state"]["score"] == [1, 0]
        assert r1["type"] == "resolved" and r1["winner"] is None

        # Advance and finish 2-0 early clinch in 3-kick match:
        # Turn 2: c1 shoots (zone 1), c0 saves (zone 1) -> score [1, 0], kicks [1, 1]
        await c0.send_json({"type": "ready"})
        await c1.send_json({"type": "ready"})
        await c0.recv_json()
        await c1.recv_json()
        await c1.send_json({"type": "choice", "role": "shot", "zone": 1})
        await c0.send_json({"type": "choice", "role": "keeper", "zone": 1})
        await c0.recv_json()
        await c1.recv_json()

        # Turn 3: c0 shoots (zone 2), c1 dives left (zone 0) -> score [2, 0], kicks [2, 1]
        await c0.send_json({"type": "ready"})
        await c1.send_json({"type": "ready"})
        await c0.recv_json()
        await c1.recv_json()
        await c0.send_json({"type": "choice", "role": "shot", "zone": 2})
        await c1.send_json({"type": "choice", "role": "keeper", "zone": 0})
        await c0.recv_json()
        await c1.recv_json()

        # Turn 4: c1 shoots (zone 0), c0 saves (zone 0) -> score [2, 0], kicks [2, 2] -> early clinch winner=0!
        await c0.send_json({"type": "ready"})
        await c1.send_json({"type": "ready"})
        await c0.recv_json()
        await c1.recv_json()
        await c1.send_json({"type": "choice", "role": "shot", "zone": 0})
        await c0.send_json({"type": "choice", "role": "keeper", "zone": 0})
        fin0 = await c0.recv_json()
        fin1 = await c1.recv_json()
        assert fin0["winner"] == 0 and fin1["winner"] == 0, f"Expected winner=0, got {fin0}"

        # 3. Grace expiry scenario (grace = 1s)
        await c1.close()
        off0 = await c0.recv_json()
        assert off0["type"] == "peer_offline"
        left0 = await c0.recv_json(timeout=3.0)
        assert left0["type"] == "peer_left", f"Expected peer_left after grace expiry, got {left0}"

        # Confirm expired token cannot resume
        c1_late = await RawWSClient.connect("127.0.0.1", port)
        await c1_late.send_json({"type": "resume", "room": room, "token": tok1})
        late_resp = await c1_late.recv_json()
        assert late_resp["type"] == "error", f"Expected error after room expiry, got {late_resp}"
        await c1_late.close()
        await c0.close()

    print("ALL RELAY TESTS PASSED")


if __name__ == "__main__":
    asyncio.run(run_suite())
