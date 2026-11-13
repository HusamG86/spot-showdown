#!/usr/bin/env python3
"""Integration tests for the hosted-game lobby, quick match, server clocks, power shots, emotes and idle reaping."""
import asyncio
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from relay_integration import RawWSClient, relay  # noqa: E402

HOST = "127.0.0.1"


async def connect(port):
    return await RawWSClient.connect(HOST, port)


async def expect_silence(client, seconds=0.35):
    try:
        await client.recv_json(timeout=seconds)
    except asyncio.TimeoutError:
        return
    raise AssertionError("expected no message")


async def start_pair(port, **create):
    a, b = await connect(port), await connect(port)
    await a.send_json(dict({"type": "create", "name": "HOST", "kicksPerSide": 5, "shotSeconds": 10}, **create))
    w = await a.recv_json()
    await b.send_json({"type": "join", "room": w["room"], "name": "GUEST"})
    sa, sb = await a.recv_json(), await b.recv_json()
    assert sa["type"] == "start" and sb["type"] == "start"
    return a, b, w["room"]


async def run():
    relay.set_grace(1)
    server = await asyncio.start_server(relay.websocket, HOST, 0, limit=16384)
    port = server.sockets[0].getsockname()[1]
    try:
        await asyncio.wait_for(body(port), timeout=60)
    finally:
        # Do not wait for stragglers: a failed assertion must surface as a failure,
        # not as a hang in Server.wait_closed().
        server.close()
    print("ALL LOBBY/CLOCK/POWER TESTS PASSED")


async def body(port):
    relay.RATE_LIMIT_ROOMS, relay.RATE_LIMIT_ALL = 1000, 5000   # the rate limit itself is tested in L
    if True:
        # --- A. public hosted game appears in the lobby and can be joined from it
        host = await connect(port)
        await host.send_json({"type": "create", "name": "ALEX", "num": 7, "kit": 3, "kicksPerSide": 3, "shotSeconds": 5, "public": True})
        w = await host.recv_json()
        assert w["type"] == "waiting" and w["public"] is True and w["kicksPerSide"] == 3 and w["shotSeconds"] == 5, w
        room = w["room"]

        seeker = await connect(port)
        await seeker.send_json({"type": "list"})
        rooms = (await seeker.recv_json())["rooms"]
        row = [r for r in rooms if r["room"] == room]
        assert len(row) == 1 and row[0]["host"] == "ALEX" and row[0]["kicks"] == 3 and row[0]["shot"] == 5 and row[0]["kit"] == 3, rooms

        await host.send_json({"type": "list"})
        assert room not in [r["room"] for r in (await host.recv_json())["rooms"]], "host must not see its own game"

        await seeker.send_json({"type": "join", "room": room, "name": "BOB", "num": 4, "kit": 1})
        s0, s1 = await host.recv_json(), await seeker.recv_json()
        assert s0["type"] == "start" and s1["type"] == "start" and s1["player"] == 1
        assert s1["state"]["kicksPerSide"] == 3 and s1["state"]["powers"] == [2, 2]

        third = await connect(port)
        await third.send_json({"type": "list"})
        assert room not in [r["room"] for r in (await third.recv_json())["rooms"]], "started games leave the lobby"

        # joining a game that is full reports a lobby error but keeps the socket usable
        await third.send_json({"type": "join", "room": room, "name": "LATE"})
        err = await third.recv_json()
        assert err["type"] == "error" and err.get("lobby") is True, err
        await third.send_json({"type": "list"})
        assert (await third.recv_json())["type"] == "rooms"

        # --- B. private rooms are never listed
        priv = await connect(port)
        await priv.send_json({"type": "create", "name": "HIDDEN"})
        pw = await priv.recv_json()
        assert pw["public"] is False
        await third.send_json({"type": "list"})
        assert pw["room"] not in [r["room"] for r in (await third.recv_json())["rooms"]]
        await priv.close()

        # --- C. quick match pairs strangers, otherwise opens a standard public game
        qa, qb, qc = await connect(port), await connect(port), await connect(port)
        await qa.send_json({"type": "quick", "name": "QA", "kicksPerSide": 3, "shotSeconds": 5})
        wa = await qa.recv_json()
        assert wa["type"] == "waiting" and wa["quick"] is True and wa["kicksPerSide"] == 5 and wa["shotSeconds"] == 10, wa
        await qb.send_json({"type": "quick", "name": "QB"})
        ma, mb = await qa.recv_json(), await qb.recv_json()
        assert ma["type"] == "start" and mb["type"] == "start" and ma["room"] == mb["room"]
        await qc.send_json({"type": "quick", "name": "QC"})
        assert (await qc.recv_json())["type"] == "waiting"

        # --- D. one connection can only be in one room: creating again closes the first
        before = len(relay.ROOMS)
        await qc.send_json({"type": "create", "name": "QC"})
        await qc.recv_json()
        assert len(relay.ROOMS) == before, "old room should have been replaced"
        for c in (qa, qb, qc, third, host, seeker):
            await c.close()

        # --- E. server-owned shot clock: nobody picks, the server resolves and moves on
        old_clean, old_slack, old_ready = relay.clean_shot_seconds, relay.CHOICE_SLACK, relay.READY_SECONDS
        relay.clean_shot_seconds = lambda v, fb=10: 1
        relay.CHOICE_SLACK, relay.READY_SECONDS = 0, 1
        try:
            a, b, code = await start_pair(port)
            ra, rb = await a.recv_json(timeout=3), await b.recv_json(timeout=3)
            assert ra["type"] == "resolved" and ra["timedOut"] is True and ra["power"] is False, ra
            assert ra["state"]["kicks"] in ([1, 0], [0, 1]), ra
            ka, kb = await a.recv_json(timeout=3), await b.recv_json(timeout=3)
            assert ka["type"] == "kick" and kb["type"] == "kick", "ready deadline should advance the match"
            # one player picks, the other stalls: the stalled pick is filled in
            await a.send_json({"type": "choice", "role": "shot", "zone": 1})
            r2 = await b.recv_json(timeout=3)
            assert r2["type"] == "resolved" and r2["timedOut"] is True, r2
            await a.close(); await b.close()
        finally:
            relay.clean_shot_seconds, relay.CHOICE_SLACK, relay.READY_SECONDS = old_clean, old_slack, old_ready

        # --- F. power shots: server rolls, counts and caps them
        a, b, code = await start_pair(port)
        relay.rand = lambda: 0.0
        await a.send_json({"type": "choice", "role": "shot", "zone": 1, "power": True})
        await b.send_json({"type": "choice", "role": "keeper", "zone": 1})
        ra, rb = await a.recv_json(), await b.recv_json()
        assert ra["result"] == "goal" and ra["beat"] is True and ra["power"] is True, ra
        assert ra["powers"] == [1, 2] and ra["state"]["powers"] == [1, 2] and ra["state"]["score"] == [1, 0], ra
        await a.send_json({"type": "ready"}); await b.send_json({"type": "ready"})
        await a.recv_json(); await b.recv_json()
        # player 1 shoots with power, keeper guesses wrong, roll 0.0 -> skied
        await b.send_json({"type": "choice", "role": "shot", "zone": 0, "power": True})
        await a.send_json({"type": "choice", "role": "keeper", "zone": 2})
        ra, rb = await a.recv_json(), await b.recv_json()
        assert ra["result"] == "miss" and ra["power"] is True and ra["powers"] == [1, 1], ra
        assert ra["state"]["score"] == [1, 0]
        # exhausted power shots are ignored (no cheating by resending the flag)
        relay.rand = lambda: 0.99
        relay.ROOMS[code]["powerUsed"] = [2, 2]
        await a.send_json({"type": "ready"}); await b.send_json({"type": "ready"})
        await a.recv_json(); await b.recv_json()
        await a.send_json({"type": "choice", "role": "shot", "zone": 1, "power": True})
        await b.send_json({"type": "choice", "role": "keeper", "zone": 1})
        ra, rb = await a.recv_json(), await b.recv_json()
        assert ra["power"] is False and ra["result"] == "save", ra
        relay.rand = old_rand = relay._RNG.random
        await a.close(); await b.close()

        # --- G. emotes: relayed, validated and throttled
        a, b, code = await start_pair(port)
        await a.send_json({"type": "emote", "id": 3})
        assert (await b.recv_json()) == {"type": "emote", "id": 3}
        await a.send_json({"type": "emote", "id": 2})      # inside the 1s throttle
        await expect_silence(b)
        await b.send_json({"type": "emote", "id": 99})     # unknown emote
        await expect_silence(a)
        await b.send_json({"type": "emote", "id": True})   # bool is not an int id
        await expect_silence(a)

        # --- H. a silent connection is reaped and the opponent sees it go offline
        relay.ROOMS[code]["players"][0].last_seen -= relay.IDLE_SECONDS + 5
        await relay.sweep_once()
        gone = await b.recv_json(timeout=3)
        assert gone["type"] == "peer_offline", gone
        await a.close(); await b.close()

        # --- I. public games nobody joins are delisted
        h = await connect(port)
        await h.send_json({"type": "create", "name": "LONELY", "public": True})
        wl = await h.recv_json()
        relay.ROOMS[wl["room"]]["createdAt"] -= relay.PUBLIC_WAIT_SECONDS + 5
        await relay.sweep_once()
        closed = await h.recv_json()
        assert closed["type"] == "error" and wl["room"] not in relay.ROOMS, closed
        await h.close()

        # --- J. per-address connection cap answers 429
        relay.MAX_CONN_PER_IP = 2
        try:
            keep = [await connect(port), await connect(port)]
            r, w_ = await asyncio.open_connection(HOST, port)
            w_.write(b"GET / HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n")
            await w_.drain()
            resp = await r.read(200)
            assert b"429" in resp, resp
            w_.close()
            for c in keep:
                await c.close()
        finally:
            relay.MAX_CONN_PER_IP = 12

        # --- L. the rate limit still bites when configured low
        relay.RATE_LIMIT_ROOMS = 2
        relay.RATE_WINDOWS.clear()
        spam = await connect(port)
        for _ in range(3):
            await spam.send_json({"type": "create", "name": "SPAM", "public": True})
        replies = [await spam.recv_json(), await spam.recv_json(), await spam.recv_json()]
        assert replies[2]["type"] == "error" and "TOO MANY" in replies[2]["message"], replies
        await spam.close()
        relay.RATE_LIMIT_ROOMS = 1000

        # --- K. rate-limit history is pruned
        relay.RATE_WINDOWS["9.9.9.9"] = {"all": __import__("collections").deque(), "rooms": __import__("collections").deque()}
        await relay.sweep_once()
        assert "9.9.9.9" not in relay.RATE_WINDOWS



if __name__ == "__main__":
    asyncio.run(run())
