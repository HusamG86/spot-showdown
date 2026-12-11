# SPOT SHOWDOWN

**ONE SPOT. ONE SHOT. ONE WINNER.**

A pixel-art penalty shootout game for Android and the web. Play offline against CPU opponents with their own habits, battle through a 3-round knockout Cup, take the Daily Challenge, pass-and-play on one phone, or go online: **host a public game anyone can join, hit Quick Match, or share a private code**. Trophies unlock new kits. No accounts; one AdMob banner keeps it free.

![title](screenshots/title.jpg)

## Install the APK

The signed release target is `dist/SpotShowdown-1.10.apk`:

```
dist/SpotShowdown-1.10.apk
```

1. Copy the APK to your Android phone (USB, cloud drive, messaging app to yourself — anything).
2. Tap the file. Android will ask to allow installs from that app the first time:
   **Settings → Install unknown apps → allow** for your file manager or browser.
3. Install and open **Spot Showdown**.

Or with a USB cable and developer tools:

```powershell
adb install -r "dist/SpotShowdown-1.10.apk"
```

**Requirements:** Android 8.0 (API 26) or newer. Portrait phone.

**Permissions:** `VIBRATE` and `INTERNET`. Network access is used by the AdMob banner and, only when you choose Online, the configured multiplayer relay. The app does not collect analytics or keep room data after the room closes.
Progress is stored locally (SharedPreferences, with localStorage as a fallback).
Use Settings → Export Data to save a `.json` backup file via the Android system file picker, or Import Backup File to restore it on another device.

## How to play

- **Three or five kicks each.** Choose in Settings; sudden death resolves a tie.
- **Pick LEFT, CENTER or RIGHT** — the keeper dives at the same time.
- A **TELL** appears before your pick: `KEEPER LEANS LEFT`, `SHOOTER EYES RIGHT`, etc. Tells can be honest or a complete bluff, and **the CPU adapts**: always trust its tells and it starts lying, always doubt them and it turns honest. Mix it up. The full-time screen shows how often you trusted tells and how often you were fooled.
- **Power Shot** (tap the button or press `P`, 2 per match): it beats a correct save about 1 time in 3, but is skied 1 time in 5 when the keeper guessed wrong. Against a random keeper it is worth the same as a normal shot, so it only pays when you can read the keeper.
- **CPU personalities.** Every CPU opponent has habits (`LEFTY`, `WALL`, `SNIPER`, `GAMBLER`, ...). A SCOUT note shows before kickoff.
- **5, 10 or 15-second shot clock.** Synthesized ticks count down the final 3 seconds; let it run out and the game picks for you.
- If a lead becomes impossible to catch, the match ends early.
- **Showdown Cup** pits you against `ROOKIE XI` (Quarterfinal), `PRO UNITED` (Semifinal), and `LEGEND FC` (Final) in a 3-round knockout run.
- **Local Duel** is pass-and-play: the shooter picks in secret, a cover screen hands the phone to the keeper, then the ball is struck.
- **Online** is host-based. *Host a game* (public: listed in Open Games for strangers; or private: share the six-character code), *Quick Match* (pairs you with whoever else is searching, or opens a standard game and waits), or *Find a game* to browse open public games and tap JOIN. Both players choose in secret; the server owns the shot clock and resolves every kick, so a frozen or disconnected opponent can never stall your match. Dropped connections get a 30-second reconnect window. Emotes (GG, NICE, WOW, OOPS, LOL, CLOSE) are the only chat.

## Modes

| Mode | What it is |
| --- | --- |
| Quick Match | Solo vs CPU on Rookie, Pro or Legend, each with a random personality. The AI reads your habits and adapts its bluffing. |
| Cup Mode | 3-round single-elimination tournament (Quarterfinal → Semifinal → Cup Final) against fixed personalities. |
| Daily Challenge | One new opponent, difficulty and kick count every day (same for everyone). Win it to build a daily streak. |
| Trophies | Ten trophies. Four unlock new kits (NEON, MAGMA, GLACIER, SHADOW). |
| Local Duel | Two players, one phone, pass-and-play. No tells — no peeking. |
| Online | Host a public or private game, Quick Match, or browse Open Games. Server-side shot clock, 30s reconnect grace, emotes. |
| Customize | Names, shirt numbers and ten kits (four unlock with trophies). |
| How to Play | Five illustrated rule pages. |
| Settings | Sound, haptics, CRT scanlines, optional random misses, **reduce motion** (no screen shake or flashes; follows the system setting by default), 3/5 kicks, 5/10/15-second clocks, career stats, and backup import/export. |

## Project layout

```
spot-showdown/
├── build-apk.ps1             full manual build pipeline
├── run-tests.ps1             local Node + Python unit and relay integration runner
├── CHANGELOG.md              release history (1.0 – 1.4)
├── dist/SpotShowdown-1.4.apk signed Android build (created by build-apk.ps1)
├── android/
│   ├── AndroidManifest.xml   package com.spotshowdown.app, version 1.4 (code 5), min 26 / target 34
│   ├── src/com/spotshowdown/app/MainActivity.java
│   └── res/                  strings, colors, theme, adaptive launcher icons
├── web/                      the game itself (HTML5 canvas, no frameworks)
│   ├── index.html
│   ├── manifest.webmanifest  PWA install manifest (with icons)
│   ├── icons/                192 and 512 px PWA icons
│   ├── sw.js                 network-first service worker (offline fallback)
│   ├── pixel.js              palette, bitmap font, sprites, ball drawing
│   ├── audio.js              synthesized retro SFX (Web Audio)
│   ├── version.js            desktop fallback version (overwritten in staged APK build)
│   ├── core.js               prefs, scene system, UI widgets, cached stadium art
│   ├── menu.js               title, main menu, difficulty select, Cup Mode bracket
│   ├── extra.js              customize, how to play, settings & 3x3 career stats
│   ├── rules.js              pure match math, power shots, adaptive tells, personalities, stats (shared with Node tests)
│   ├── progress.js           trophies, kit unlocks and the daily challenge (pure, shared with Node tests)
│   ├── match.js              AI, personalities, adaptive tells, power shots, Cup/Daily, kick state machine, online resume
│   ├── matchdraw.js          cached match pitch/goal, players, ball flight, HUD, results
│   ├── multiplayer.js        online hub + Open Games lobby, WebSocket client, reconnect backoff, dead-link detection
│   ├── multiplayer-config.js default relay URL (or bake it in with SPOT_RELAY_URL at build time)
│   └── main.js               boot, scaling, input, hidden-tab skip, Android bridge, debug hooks
├── server/
│   ├── multiplayer_server.py dependency-free relay: public lobby, quick match, server-side clocks, power shots, emotes
│   ├── README.md             deployment guide (TLS, Caddy, Tunnel, Docker, protocol)
│   ├── Dockerfile
│   └── Caddyfile.example
├── tests/
│   ├── rules.test.js         Node unit tests for match math and career stats
│   ├── progress.test.js      Node tests: power shots, adaptive tells, trophies, daily streaks, release hygiene
│   ├── test_relay_rules.py   Python unit tests for relay rules and sanitizers
│   ├── relay_integration.py  end-to-end two-client WebSocket + reconnect test suite
│   └── relay_lobby_integration.py  lobby, quick match, server clocks, power, emotes, idle reaping, limits
├── docs/
│   └── design-1.3-polish-robustness.md
├── tools/
│   ├── make_icons.py         stdlib-only pixel-art icon generator
│   └── strip_method_parameters.py
├── screenshots/
└── keystore/                 your signing key (git-ignored: NEVER commit it, keep a private backup)
```

## Running Automated Tests

Run the full syntax, unit, and live WebSocket relay integration suite with:

```powershell
powershell -ExecutionPolicy Bypass -File .\run-tests.ps1
```

Or run individual checks directly:

```bash
node --test tests/rules.test.js tests/progress.test.js
python3 -m unittest discover -s tests -p "test_*.py"
python3 tests/relay_integration.py
python3 tests/relay_lobby_integration.py
```

## Rebuilding the APK

Prerequisites:
- JDK 21 — `C:\Program Files\Java\jdk-21`
- Android SDK at `%LOCALAPPDATA%\Android\Sdk` with `platforms;android-34` and `build-tools;34.0.0`
- Python 3 (used only for zip/icon helpers and tests)

Set `SPOTSHOWDOWN_KEYSTORE_PASSWORD` in your environment, or enter it at the prompt, and run:

```powershell
cd spot-showdown
powershell -ExecutionPolicy Bypass -File .\build-apk.ps1
```

On Linux, `build-apk.sh` runs the same pipeline (aapt2 → javac → d8 → zipalign → apksigner) with the Android SDK command line tools only:

```bash
cd spot-showdown
./build-apk.sh             # signed release -> dist/SpotShowdown-<version>.apk
./build-apk.sh --unsigned  # unsigned package
```

It looks for the SDK at `$ANDROID_SDK_ROOT` / `$ANDROID_HOME` / `~/Android/Sdk` (needs `platforms;android-34` and `build-tools;34.0.0`) and JDK 21 at `$JAVA_HOME` or `~/.jdks/jbr-21.0.11`. On the first run it generates `keystore/spotshowdown.jks` and stores the generated password in `keystore/KEYSTORE_PASSWORD.txt` (both git-ignored). Keep a private backup of that directory — the same key must sign every future update.

### Playing in a desktop browser (or installing as a PWA)

```powershell
cd spot-showdown\web
python -m http.server 8123 --bind 127.0.0.1
```

Open <http://127.0.0.1:8123/index.html>. Mouse clicks and the keyboard (arrow keys / 1-2-3 / Space / Esc) work; the game scales to the window and registers an offline-capable service worker (`sw.js`).

### Enabling online play

Online play needs a reachable `wss://` relay (`server/multiplayer_server.py`). **v1.4 changes the relay protocol** (public lobby, quick match, server-side clocks, power shots, emotes), so redeploy it before shipping the 1.4 app. An old relay will not understand the new messages.

To ship the app with your relay already filled in (so players never type an address), set it at build time:

```powershell
$env:SPOT_RELAY_URL = "wss://your-relay.example.com"
powershell -ExecutionPolicy Bypass -File .\build-apk.ps1
```

Or edit `web/multiplayer-config.js` for the browser/PWA build. Players can still override it under **Online → Relay**.

When the relay runs behind Render, Caddy or nginx, start it with `--trust-proxy` (or `TRUST_PROXY=1`; the included `render.yaml` already does) so rate limits are per player instead of shared across the proxy.

For local browser work, start the relay in another terminal:

```powershell
cd spot-showdown
python .\server\multiplayer_server.py --host 127.0.0.1 --port 8765 --grace 30
```

Then enter `ws://localhost:8765` in **Online → Set Server URL** (open the game in two browser tabs to host in one and join from the other). See [`server/README.md`](server/README.md) for Render Blueprint, Caddy, Cloudflare Tunnel, nginx, direct TLS, and Docker deployment options.

## Release checklist

1. Run all the tests above and `build-apk.ps1`.
2. Bump `android:versionName` / `versionCode` in `AndroidManifest.xml` **and** `CACHE_NAME` in `web/sw.js` (a test fails if they disagree).
3. Redeploy the relay if `server/` changed.
4. Keep `keystore/` and its password out of Git. If a keystore was ever pushed to a public repository, treat it as compromised.
5. **Google Play:** Play requires an Android App Bundle (`.aab`, not an APK) and a recent `targetSdkVersion`. This project currently targets 34, which may be behind Play's current requirement, so check the current policy before publishing. Raising the target to 35+ enforces edge-to-edge layout in the WebView shell and needs a device test. The build script produces APKs only, so publishing on Play needs an extra bundle step (and Play App Signing).
