#!/usr/bin/env python3
"""Small, dependency-free WebSocket relay for Spot Showdown online play.

Players can host a public game (listed in the lobby), host a private room that
is joined by a 6-letter code, or hit Quick Match. The server owns the shot clock
and resolves every kick, so a frozen or cheating client can never stall or
decide a match. Run it behind a TLS WebSocket proxy for public play. No match or
player data is written to disk; room state exists only while the process runs.
"""
import argparse
import asyncio
import base64
from collections import deque
import hashlib
import json
import os
import secrets
import ssl
import time

ROOMS = {}
CLIENTS = set()
CONNECTIONS = {}
ROOM_CHARS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
MAX_FRAME = 8192
RATE_WINDOWS = {}
GRACE_SECONDS = 30
TRUST_PROXY = False
MAX_CONN_PER_IP = 12
IDLE_SECONDS = 70           # clients ping every 25s; silence this long means a dead link
CHOICE_SLACK = 4            # network slack added to the shot clock
READY_SECONDS = 15          # how long a player may sit on the "next kick" handshake
PUBLIC_WAIT_SECONDS = 900   # a public game that nobody joins is delisted after this
LOBBY_MAX = 20
RATE_LIMIT_ALL = 90         # messages per address per minute
RATE_LIMIT_ROOMS = 12       # create/join/quick requests per address per minute
EMOTE_COUNT = 6
POWER_LIMIT = 2
POWER_BEAT = 0.35
POWER_MISS = 0.20
_RNG = secrets.SystemRandom()


def rand():
    """Server-side randomness (monkeypatched by tests)."""
    return _RNG.random()


def set_grace(seconds):
    global GRACE_SECONDS
    GRACE_SECONDS = max(0, int(seconds))


def set_trust_proxy(value):
    global TRUST_PROXY
    TRUST_PROXY = bool(value)


def client_address(peer_ip, headers):
    """The address used for rate limits. Behind a trusted proxy every socket
    comes from the proxy, so use the entry the proxy itself appended to
    X-Forwarded-For (the right-most one; anything left of it is client-supplied)."""
    if TRUST_PROXY:
        forwarded = headers.get("x-forwarded-for", "")
        parts = [p.strip() for p in forwarded.split(",") if p.strip()]
        if parts:
            return parts[-1][:64]
    return peer_ip


class Client:
    def __init__(self, writer, address):
        self.writer = writer
        self.address = address
        self.room = None
        self.index = None
        self.last_seen = time.monotonic()
        self.last_emote = 0.0


async def send_frame(client, payload, opcode=1):
    data = payload if isinstance(payload, bytes) else payload.encode("utf-8")
    size = len(data)
    if size < 126:
        head = bytes([0x80 | opcode, size])
    elif size < 65536:
        head = bytes([0x80 | opcode, 126]) + size.to_bytes(2, "big")
    else:
        head = bytes([0x80 | opcode, 127]) + size.to_bytes(8, "big")
    client.writer.write(head + data)
    await client.writer.drain()


async def send(client, message):
    await send_frame(client, json.dumps(message, separators=(",", ":")))


async def broadcast(room, message):
    await asyncio.gather(*(send(c, message) for c in room["players"] if c), return_exceptions=True)


def match_state(room):
    return {
        "names": room["names"],
        "nums": room["nums"],
        "kits": room["kits"],
        "kicksPerSide": room["kicksPerSide"],
        "shotSeconds": room.get("shotSeconds", 10),
        "score": room["score"],
        "kicks": room["kicks"],
        "turn": 0 if room["kicks"][0] <= room["kicks"][1] else 1,
        "powers": [max(0, POWER_LIMIT - n) for n in room.get("powerUsed", [0, 0])],
    }


def new_match(room):
    room.update(
        status="play",
        score=[0, 0],
        kicks=[0, 0],
        choices={},
        shotPower=False,
        powerUsed=[0, 0],
        ready=set(),
        rematches=set(),
        winner=None,
    )


def resolve_shot(shot, keeper, power):
    """Mirror of SS.rules.resolveShot (online has no ordinary random misses)."""
    if power:
        if shot == keeper:
            return ("goal", True) if rand() < POWER_BEAT else ("save", False)
        return ("miss", False) if rand() < POWER_MISS else ("goal", False)
    return ("save" if shot == keeper else "goal", False)


def winner(room):
    a, b = room["score"]
    ka, kb = room["kicks"]
    total = room["kicksPerSide"]
    # After regulation every round must be completed before it decides anything.
    # (Early clinch maths must not run once sudden death has started.)
    if ka >= total and kb >= total:
        if ka == kb and a != b:
            return 0 if a > b else 1
        return None
    # Regulation: the match is decided when the trailing player cannot catch up.
    if a > b + (total - kb):
        return 0
    if b > a + (total - ka):
        return 1
    return None


def cancel_room_tasks(room):
    tasks = room.get("tasks") or {}
    for t in list(tasks.values()):
        if t:
            t.cancel()
    tasks.clear()


async def expire_offline(code, idx):
    try:
        await asyncio.sleep(GRACE_SECONDS)
    except asyncio.CancelledError:
        return
    room = ROOMS.get(code)
    if not room:
        return
    room.get("tasks", {}).pop(idx, None)
    if room["players"][idx] is not None:
        return
    other = room["players"][1 - idx]
    cancel_room_tasks(room)
    ROOMS.pop(code, None)
    if other is not None:
        try:
            await send(other, {"type": "peer_left"})
        except Exception:
            pass


def schedule_deadline(code, kind, seconds):
    """(Re)arm the room's single server-side deadline."""
    room = ROOMS.get(code)
    if not room:
        return
    old = room["tasks"].pop("deadline", None)
    if old:
        old.cancel()
    room["deadlineToken"] = room.get("deadlineToken", 0) + 1
    room["tasks"]["deadline"] = asyncio.create_task(
        deadline_task(code, kind, seconds, room["deadlineToken"])
    )


def clear_deadline(room):
    old = room["tasks"].pop("deadline", None)
    if old:
        old.cancel()
    room["deadlineToken"] = room.get("deadlineToken", 0) + 1


async def deadline_task(code, kind, seconds, token):
    try:
        await asyncio.sleep(seconds)
    except asyncio.CancelledError:
        return
    room = ROOMS.get(code)
    if not room or room.get("deadlineToken") != token:
        return
    room["tasks"].pop("deadline", None)
    if kind == "choice" and room["status"] == "play":
        # Whoever has not picked in time gets a random pick (never a power shot).
        for role in ("shot", "keeper"):
            if role not in room["choices"]:
                room["choices"][role] = secrets.randbelow(3)
                if role == "shot":
                    room["shotPower"] = False
        await resolve_kick(code, room, timed_out=True)
    elif kind == "ready" and room["status"] == "after_result":
        room["ready"].update((0, 1))
        await start_next_kick(code, room)


async def resolve_kick(code, room, timed_out=False):
    turn = 0 if room["kicks"][0] <= room["kicks"][1] else 1
    shot, keeper = room["choices"]["shot"], room["choices"]["keeper"]
    power = bool(room.get("shotPower")) and room["powerUsed"][turn] < POWER_LIMIT
    if power:
        room["powerUsed"][turn] += 1
    result, beat = resolve_shot(shot, keeper, power)
    if result == "goal":
        room["score"][turn] += 1
    room["kicks"][turn] += 1
    who_won = winner(room)
    room["winner"] = who_won
    room["status"] = "done" if who_won is not None else "after_result"
    room["choices"] = {}
    room["shotPower"] = False
    if who_won is None:
        schedule_deadline(code, "ready", READY_SECONDS)
    else:
        clear_deadline(room)
    await broadcast(room, {
        "type": "resolved",
        "shot": shot,
        "keeper": keeper,
        "result": result,
        "power": power,
        "beat": beat,
        "powers": [max(0, POWER_LIMIT - n) for n in room["powerUsed"]],
        "timedOut": timed_out,
        "winner": who_won,
        "state": match_state(room),
    })


async def start_next_kick(code, room):
    room["status"] = "play"
    room["choices"] = {}
    room["shotPower"] = False
    room["ready"] = set()
    schedule_deadline(code, "choice", room.get("shotSeconds", 10) + CHOICE_SLACK)
    await broadcast(room, {"type": "kick", "state": match_state(room)})


def public_rooms_for(client):
    now = time.time()
    rows = []
    for code, room in ROOMS.items():
        if not room.get("public") or room["status"] != "waiting":
            continue
        if room["players"][0] is None or room["players"][1] is not None or room["players"][0] is client:
            continue
        rows.append({
            "room": code,
            "host": room["names"][0],
            "num": room["nums"][0],
            "kit": room["kits"][0],
            "kicks": room["kicksPerSide"],
            "shot": room.get("shotSeconds", 10),
            "age": int(now - room["createdAt"]),
            "quick": bool(room.get("quick")),
        })
    rows.sort(key=lambda r: r["age"])
    return rows[:LOBBY_MAX]


async def leave_current(client):
    """A connection can only be in one room at a time."""
    if client.room:
        await disconnect(client, allow_resume=False)


async def start_match(code, room):
    new_match(room)
    state = match_state(room)
    for idx, player in enumerate(room["players"]):
        if player is not None:
            await send(player, {
                "type": "start",
                "room": code,
                "player": idx,
                "state": state,
                "token": room["tokens"][idx],
            })
    schedule_deadline(code, "choice", room.get("shotSeconds", 10) + CHOICE_SLACK)


async def create_room(client, msg, public=False, quick=False):
    await leave_current(client)
    code = "".join(secrets.choice(ROOM_CHARS) for _ in range(6))
    while code in ROOMS:
        code = "".join(secrets.choice(ROOM_CHARS) for _ in range(6))
    name = clean_name(msg.get("name"), "PLAYER 1")
    token0 = secrets.token_hex(16)
    # Quick-match rooms always use the standard rules so strangers agree.
    shot_sec = 10 if quick else clean_shot_seconds(msg.get("shotSeconds"), 10)
    kicks = 5 if quick else (3 if msg.get("kicksPerSide") == 3 else 5)
    room = {
        "players": [client, None],
        "names": [name, "PLAYER 2"],
        "nums": [clean_num(msg.get("num"), 10), 9],
        "kits": [clean_kit(msg.get("kit")), 2],
        "kicksPerSide": kicks,
        "shotSeconds": shot_sec,
        "status": "waiting",
        "public": bool(public or quick),
        "quick": bool(quick),
        "createdAt": time.time(),
        "lastActive": time.time(),
        "score": [0, 0],
        "kicks": [0, 0],
        "choices": {},
        "shotPower": False,
        "powerUsed": [0, 0],
        "ready": set(),
        "rematches": set(),
        "tokens": [token0, None],
        "offlineUntil": [0, 0],
        "tasks": {},
        "winner": None,
    }
    ROOMS[code] = room
    client.room, client.index = code, 0
    await send(client, {
        "type": "waiting", "room": code, "player": 0, "token": token0,
        "public": room["public"], "quick": room["quick"],
        "kicksPerSide": kicks, "shotSeconds": shot_sec,
    })


async def join_room(client, code, msg):
    room = ROOMS.get(code)
    if (
        not room
        or room["status"] != "waiting"
        or room["players"][0] is None
        or room["players"][1] is not None
        or room["tokens"][1] is not None
        or room["players"][0] is client
    ):
        await send(client, {"type": "error", "message": "ROOM NOT AVAILABLE", "lobby": True})
        return False
    await leave_current(client)
    token1 = secrets.token_hex(16)
    room["players"][1] = client
    room["tokens"][1] = token1
    room["names"][1] = clean_name(msg.get("name"), "PLAYER 2")
    room["nums"][1] = clean_num(msg.get("num"), 9)
    room["kits"][1] = clean_kit(msg.get("kit"))
    room["lastActive"] = time.time()
    client.room, client.index = code, 1
    await start_match(code, room)
    return True


async def handle_message(client, msg):
    kind = msg.get("type")
    if kind == "ping":
        await send(client, {"type": "pong"})
        return

    if kind == "list":
        await send(client, {"type": "rooms", "rooms": public_rooms_for(client)})
        return

    if kind == "quick":
        rows = public_rooms_for(client)
        # Oldest waiting host first, so nobody is left waiting longest.
        for row in sorted(rows, key=lambda r: -r["age"]):
            if await join_room(client, row["room"], msg):
                return
        await create_room(client, msg, public=True, quick=True)
        return

    if kind == "resume":
        code = clean_room(msg.get("room"))
        token = clean_token(msg.get("token"))
        room = ROOMS.get(code)
        if not room or not token:
            await send(client, {"type": "error", "message": "ROOM CLOSED"})
            return
        idx = None
        for i in (0, 1):
            tok = room["tokens"][i]
            if tok and secrets.compare_digest(tok, token):
                idx = i
                break
        if idx is None:
            await send(client, {"type": "error", "message": "RESUME FAILED"})
            return
        old = room["players"][idx]
        if old is not None and old is not client:
            old.room = None
            try:
                old.writer.close()
            except Exception:
                pass
        room["players"][idx] = client
        client.room, client.index = code, idx
        room["lastActive"] = time.time()
        room["offlineUntil"][idx] = 0
        task = room["tasks"].pop(idx, None)
        if task:
            task.cancel()
        await send(client, {
            "type": "resumed",
            "room": code,
            "player": idx,
            "status": room["status"],
            "state": match_state(room),
            "pending": list(room["choices"].keys()),
            "ready": sorted(room["ready"]),
            "rematch": sorted(room["rematches"]),
            "winner": room.get("winner"),
            "token": room["tokens"][idx],
        })
        other = room["players"][1 - idx]
        if other is not None and other is not client:
            await send(other, {"type": "peer_online"})
        return

    if kind == "create":
        await create_room(client, msg, public=bool(msg.get("public")))
        return

    if kind == "join":
        await join_room(client, clean_room(msg.get("room")), msg)
        return

    code = client.room
    room = ROOMS.get(code) if code else None
    if not room:
        await send(client, {"type": "error", "message": "ROOM CLOSED"})
        return
    room["lastActive"] = time.time()

    if kind == "emote":
        eid = msg.get("id")
        if not isinstance(eid, int) or isinstance(eid, bool) or not 0 <= eid < EMOTE_COUNT:
            return
        now = time.monotonic()
        other = room["players"][1 - client.index] if client.index in (0, 1) else None
        if room["status"] == "waiting" or other is None or now - client.last_emote < 1.0:
            return
        client.last_emote = now
        await send(other, {"type": "emote", "id": eid})
        return

    if kind == "choice":
        if room["status"] != "play":
            return
        zone = msg.get("zone")
        if not isinstance(zone, int) or isinstance(zone, bool) or zone < 0 or zone > 2:
            return
        turn = 0 if room["kicks"][0] <= room["kicks"][1] else 1
        role = "shot" if client.index == turn else "keeper"
        if msg.get("role") != role or role in room["choices"]:
            return
        room["choices"][role] = zone
        if role == "shot":
            room["shotPower"] = msg.get("power") is True and room["powerUsed"][turn] < POWER_LIMIT
        if len(room["choices"]) == 2:
            clear_deadline(room)
            await resolve_kick(code, room)
        return

    if kind == "ready":
        if room["status"] != "after_result":
            return
        room["ready"].add(client.index)
        if len(room["ready"]) == 2:
            await start_next_kick(code, room)
        return

    if kind == "rematch":
        if room["status"] != "done":
            return
        room["rematches"].add(client.index)
        if len(room["rematches"]) == 2:
            await start_match(code, room)
        else:
            # Only tell the opponent. The player who asked stays on the full-time
            # screen and sees "waiting for opponent" until the second request lands.
            other = room["players"][1 - client.index] if client.index in (0, 1) else None
            if other is None:
                await send(client, {"type": "error", "message": "OPPONENT LEFT THE ROOM"})
            else:
                await send(other, {"type": "rematch_wait"})
        return

    if kind == "quit":
        await disconnect(client, allow_resume=False)
        raise ConnectionError("player left the room")


def clean_name(value, fallback):
    value = "".join(c for c in str(value or "").upper() if c.isalnum() or c in " .-")[:10].strip()
    return value or fallback


def clean_num(value, fallback):
    try:
        return min(99, max(1, int(value)))
    except (TypeError, ValueError):
        return fallback


def clean_kit(value):
    try:
        return min(9, max(0, int(value)))
    except (TypeError, ValueError):
        return 0


def clean_shot_seconds(value, fallback=10):
    try:
        v = int(value)
        return v if v in (5, 10, 15) else fallback
    except (TypeError, ValueError):
        return fallback


def clean_room(value):
    return "".join(c for c in str(value or "").upper() if c in ROOM_CHARS)[:6]


def clean_token(value):
    s = str(value or "").strip().lower()
    if len(s) == 32 and all(c in "0123456789abcdef" for c in s):
        return s
    return ""


async def read_exact(reader, size):
    return await reader.readexactly(size)


async def read_frame(reader):
    head = await read_exact(reader, 2)
    opcode = head[0] & 0x0F
    length = head[1] & 0x7F
    masked = bool(head[1] & 0x80)
    if length == 126:
        length = int.from_bytes(await read_exact(reader, 2), "big")
    elif length == 127:
        length = int.from_bytes(await read_exact(reader, 8), "big")
    if length > MAX_FRAME:
        raise ValueError("frame too large")
    mask = await read_exact(reader, 4) if masked else None
    payload = await read_exact(reader, length)
    if mask:
        payload = bytes(byte ^ mask[i % 4] for i, byte in enumerate(payload))
    return opcode, payload


async def disconnect(client, allow_resume=True):
    code = client.room
    room = ROOMS.get(code) if code else None
    if not room:
        return
    idx = client.index
    if 0 <= idx < 2 and room["players"][idx] is client:
        room["players"][idx] = None
    client.room = None

    if not allow_resume or GRACE_SECONDS <= 0:
        cancel_room_tasks(room)
        if any(room["players"]):
            await broadcast(room, {"type": "peer_left"})
        ROOMS.pop(code, None)
        return

    room["offlineUntil"][idx] = time.time() + GRACE_SECONDS
    old_task = room["tasks"].pop(idx, None)
    if old_task:
        old_task.cancel()
    other = room["players"][1 - idx]
    if other is not None:
        try:
            await send(other, {"type": "peer_offline", "grace": GRACE_SECONDS})
        except Exception:
            pass
    room["tasks"][idx] = asyncio.create_task(expire_offline(code, idx))


async def websocket(reader, writer):
    peer = writer.get_extra_info("peername")
    address = str(peer[0]) if peer else "unknown"
    client = Client(writer, address)
    counted = False
    try:
        request = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), timeout=10)
        if len(request) > 8192:
            return
        text = request.decode("latin1")
        request_line = text.split("\r\n", 1)[0]
        headers = {}
        for line in text.split("\r\n")[1:]:
            if ":" in line:
                key, value = line.split(":", 1)
                headers[key.strip().lower()] = value.strip()
        key = headers.get("sec-websocket-key")
        if headers.get("upgrade", "").lower() != "websocket" or not key:
            # Plain HTTP requests are answered so hosting health checks pass.
            method = request_line.split(" ", 1)[0].upper()
            if method in ("GET", "HEAD"):
                body = b"spot-showdown relay ok\n"
                writer.write(
                    b"HTTP/1.1 200 OK\r\nContent-Type: text/plain; charset=utf-8\r\n"
                    + b"Content-Length: " + str(len(body)).encode() + b"\r\n"
                    + b"Connection: close\r\n\r\n"
                )
                if method != "HEAD":
                    writer.write(body)
            else:
                writer.write(b"HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n")
            await writer.drain()
            return
        client.address = address = client_address(address, headers)
        if CONNECTIONS.get(address, 0) >= MAX_CONN_PER_IP:
            writer.write(b"HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n")
            await writer.drain()
            return
        CONNECTIONS[address] = CONNECTIONS.get(address, 0) + 1
        counted = True
        CLIENTS.add(client)
        accept = base64.b64encode(hashlib.sha1((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode()).digest())
        writer.write(b"HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + b"\r\n\r\n")
        await writer.drain()
        while True:
            opcode, payload = await read_frame(reader)
            client.last_seen = time.monotonic()
            if opcode == 8:
                break
            if opcode == 9:
                await send_frame(client, payload, opcode=10)
                continue
            if opcode != 1:
                continue
            try:
                msg = json.loads(payload.decode("utf-8"))
                if isinstance(msg, dict):
                    now = time.monotonic()
                    windows = RATE_WINDOWS.setdefault(client.address, {"all": deque(), "rooms": deque()})
                    for key_name in ("all", "rooms"):
                        while windows[key_name] and now - windows[key_name][0] > 60:
                            windows[key_name].popleft()
                    windows["all"].append(now)
                    if msg.get("type") in ("create", "join", "quick"):
                        windows["rooms"].append(now)
                    if len(windows["all"]) > RATE_LIMIT_ALL or len(windows["rooms"]) > RATE_LIMIT_ROOMS:
                        await send(client, {"type": "error", "message": "TOO MANY REQUESTS — TRY AGAIN IN A MINUTE"})
                        continue
                    await handle_message(client, msg)
            except (ValueError, UnicodeDecodeError, json.JSONDecodeError):
                await send(client, {"type": "error", "message": "INVALID MESSAGE"})
    except (asyncio.IncompleteReadError, asyncio.TimeoutError, ConnectionError, ValueError):
        pass
    finally:
        CLIENTS.discard(client)
        if counted:
            left = CONNECTIONS.get(client.address, 1) - 1
            if left > 0:
                CONNECTIONS[client.address] = left
            else:
                CONNECTIONS.pop(client.address, None)
        await disconnect(client)
        writer.close()
        try:
            await writer.wait_closed()
        except ConnectionError:
            pass


async def sweep_once():
    """One pass of housekeeping (also called directly by tests)."""
    now = time.time()
    mono = time.monotonic()
    # Links that went silent (dead mobile network, killed app) never send a FIN.
    # Closing the socket routes them through the normal reconnect-grace path.
    for c in list(CLIENTS):
        if mono - c.last_seen > IDLE_SECONDS:
            try:
                c.writer.close()
            except Exception:
                pass
    for code, room in list(ROOMS.items()):
        if room.get("public") and room["status"] == "waiting" and now - room["createdAt"] > PUBLIC_WAIT_SECONDS:
            host = room["players"][0]
            cancel_room_tasks(room)
            ROOMS.pop(code, None)
            if host is not None:
                host.room = None
                try:
                    await send(host, {"type": "error", "message": "NOBODY JOINED - GAME CLOSED"})
                except Exception:
                    pass
        elif now - room["lastActive"] > 1800:
            cancel_room_tasks(room)
            ROOMS.pop(code, None)
    # Forget rate-limit history for addresses that have gone quiet.
    for address, windows in list(RATE_WINDOWS.items()):
        for name in ("all", "rooms"):
            while windows[name] and mono - windows[name][0] > 60:
                windows[name].popleft()
        if not windows["all"] and not windows["rooms"]:
            RATE_WINDOWS.pop(address, None)


async def cleanup_rooms():
    while True:
        await asyncio.sleep(15)
        await sweep_once()


async def main(host, port, cert=None, key=None, grace=None):
    if grace is not None:
        set_grace(grace)
    context = None
    if cert:
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.minimum_version = ssl.TLSVersion.TLSv1_2
        context.load_cert_chain(cert, key or None)
    server = await asyncio.start_server(websocket, host, port, limit=16384, ssl=context)
    scheme = "wss" if context else "ws"
    print("Spot Showdown multiplayer relay listening on %s://%s:%d (grace=%ds, trust_proxy=%s)" % (scheme, host, port, GRACE_SECONDS, TRUST_PROXY))
    asyncio.create_task(cleanup_rooms())
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Spot Showdown private-room relay. Use --cert/--key for direct TLS, "
        "or put it behind a TLS reverse proxy (Caddy, nginx, Cloudflare Tunnel)."
    )
    # Managed hosts such as Render provide PORT and require a public interface.
    # Keep the safer loopback default for a local development run.
    default_host = os.environ.get("HOST", "0.0.0.0" if os.environ.get("PORT") else "127.0.0.1")
    default_port = int(os.environ.get("PORT", "8765"))
    parser.add_argument("--host", default=default_host)
    parser.add_argument("--port", type=int, default=default_port)
    parser.add_argument("--cert", help="PEM certificate chain for direct wss:// (full chain)")
    parser.add_argument("--key", help="PEM private key; defaults to the --cert file")
    parser.add_argument("--grace", type=int, default=30, help="Reconnect grace window in seconds (default: 30)")
    parser.add_argument(
        "--trust-proxy", action="store_true",
        default=os.environ.get("TRUST_PROXY", "").lower() in ("1", "true", "yes"),
        help="Behind Render/Caddy/nginx: rate-limit by X-Forwarded-For instead of the proxy address (env TRUST_PROXY=1)",
    )
    parser.add_argument("--max-conn-per-ip", type=int, default=int(os.environ.get("MAX_CONN_PER_IP", "12")),
                        help="Concurrent sockets allowed per client address (default: 12)")
    args = parser.parse_args()
    if args.key and not args.cert:
        parser.error("--key requires --cert")
    set_grace(args.grace)
    set_trust_proxy(args.trust_proxy)
    MAX_CONN_PER_IP = max(1, args.max_conn_per_ip)
    try:
        asyncio.run(main(args.host, args.port, args.cert, args.key, args.grace))
    except KeyboardInterrupt:
        pass
