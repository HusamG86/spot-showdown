# Spot Showdown relay

A dependency-free WebSocket relay for online play. Players can **host a public
game** (listed in a lobby that strangers can browse), **host a private room**
(joined by a six-character code), or use **Quick Match**. The relay owns the shot
clock and decides every kick, so a frozen, backgrounded or cheating client can
never stall or decide a match, and it holds a disconnected player's seat open for
a configurable reconnect grace window (default 30 seconds). It stores nothing on
disk and has no accounts, free-text chat, database or match history (emotes are a
fixed list of six).

The game client only accepts `wss://` addresses (plus `ws://localhost` for desktop
testing), so a public relay must terminate TLS.

## Requirements

- Python 3.8 or newer. No third-party packages.
- A host with a DNS name and a TLS certificate for public play.
- TCP 443 open if the relay is behind Caddy/nginx, or the chosen port if you use
  direct TLS.

## Run it locally

```powershell
python .\multiplayer_server.py --host 127.0.0.1 --port 8765 --grace 30
```

Then, in `web/` running on a desktop browser, open **Online → Set Server URL** and
enter:

```text
ws://localhost:8765
```

The relay also answers plain HTTP so hosting health checks work:

```powershell
curl http://127.0.0.1:8765/health
# spot-showdown relay ok
```

## Options

| Flag | Default | Meaning |
| --- | --- | --- |
| `--host` | `127.0.0.1` | Bind address. Use `0.0.0.0` only when the port is firewalled or behind a proxy. |
| `--port` | `8765` | TCP port. |
| `--cert` | — | PEM certificate chain. Enables direct `wss://` without a proxy. |
| `--key` | — | PEM private key. Defaults to the key inside the `--cert` file. |
| `--grace` | `30` | Reconnect grace window in seconds before a dropped slot closes the room. |
| `--trust-proxy` | off (env `TRUST_PROXY=1`) | Behind Render, Caddy or nginx: rate-limit by the `X-Forwarded-For` entry your proxy appended instead of the proxy's own address. **Turn this on behind a proxy**, otherwise every player shares one rate-limit budget. Never enable it when clients can reach the relay directly (they could spoof the header). |
| `--max-conn-per-ip` | `12` (env `MAX_CONN_PER_IP`) | Concurrent sockets per client address; extra upgrades get `429`. |

## Deploy options

1. **Caddy (recommended):** Point DNS at your host and proxy `relay.example.com` to `127.0.0.1:8765` using [`Caddyfile.example`](Caddyfile.example).
2. **Render Blueprint:** Push the project to a Git repository and deploy via the repository-root [`render.yaml`](../render.yaml).
3. **Cloudflare Tunnel:** Run `cloudflared tunnel --url http://127.0.0.1:8765` and paste the resulting `wss://` address into the app.
4. **nginx / Direct TLS / Docker:** See [`Dockerfile`](Dockerfile) or pass `--cert` and `--key` directly.

## Limits and behaviour

- Six-character room codes from a 31-character alphabet (no `0`, `1`, `I` or `O`).
- Each player receives a secret 32-character hex `token` on `waiting` / `start` to authenticate reconnects.
- Unexpected disconnects trigger a `peer_offline` countdown on the opponent's device for `--grace` seconds (default 30s). Sending `resume { room, token }` within the window restores the match via `resumed` and notifies the opponent with `peer_online`.
- Explicit `quit` messages bypass the grace window and close the room immediately.
- Rooms expire after 30 minutes with no activity. A **public game nobody joins is delisted after 15 minutes** and its host is told.
- **Server-owned clocks.** Every kick has a deadline of the room's `shotSeconds` plus 4 seconds of network slack. A player who has not chosen gets a random pick (never a power shot) and the kick resolves with `timedOut: true`. After a result, a player who does not send `ready` within 15 seconds is auto-readied. The clients still show their own countdown, but they can no longer stall the match.
- **Dead-link detection.** Clients ping every 25 seconds. A socket that has been silent for 70 seconds is closed and handled like any disconnect (reconnect grace applies). Clients likewise drop the socket if the relay stops answering.
- **One room per connection.** Creating, joining or quick-matching again leaves the previous room.
- **Quick Match** pairs with the oldest waiting public game; if there is none it opens a public "quick" game with standard rules (5 kicks, 10-second clock) so strangers always agree on the rules.
- **Power shots.** The shooter may flag a shot as `power` twice per match. The relay rolls it: against a matching keeper it still scores 35% of the time, otherwise it is skied 20% of the time. Spent power shots are ignored if a client keeps sending the flag.
- Rate limits (per client address): 90 messages per minute and 12 create/join/quick attempts per minute (`RATE_LIMIT_ALL`, `RATE_LIMIT_ROOMS` in the source). Quiet addresses are forgotten.
- Maximum WebSocket frame: 8 KB.

## Protocol reference

- **Client → relay:**
  - `create { name, num, kit, kicksPerSide, shotSeconds, public }` (`public: true` lists the game in the lobby)
  - `quick { name, num, kit }`
  - `list` (open public games)
  - `join { room, name, num, kit }`
  - `resume { room, token }`
  - `choice { role: "shot" | "keeper", zone: 0..2, power?: true }` (`power` only on the shooter's choice)
  - `emote { id: 0..5 }` (throttled to one per second)
  - `ready`
  - `rematch`
  - `quit`
  - `ping`
- **Relay → client:**
  - `waiting { room, player, token, public, quick, kicksPerSide, shotSeconds }`
  - `rooms { rooms: [{ room, host, num, kit, kicks, shot, age, quick }] }`
  - `emote { id }`
  - `start { room, player, state, token }`
  - `resumed { room, player, status, state, pending, ready, rematch, winner, token }`
  - `peer_offline { grace }`
  - `peer_online`
  - `resolved { shot, keeper, result: "goal" | "save" | "miss", power, beat, powers, timedOut, winner, state }`
  - `kick { state }`
  - `rematch_wait`
  - `peer_left`
  - `error { message, lobby? }` (`lobby: true` means the socket stays usable, e.g. the game you tried to join is gone)
  - `pong`
