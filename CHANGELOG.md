# Changelog

## 1.4 (2026-11-12)

### Gameplay
- **Adaptive tells.** The CPU now watches how you treat its tells. Always trust them and it lies more; always doubt them and it turns honest. Measured over 120 simulated matches per cell: a fixed tell-reading rule that won 84% against Pro and 64% against Legend in 1.3 now wins 43% and 6%, while a player who switches approach every other kick still beats both (64% / 60%). Rookie stays beginner-friendly.
- **Power Shot.** Two per match (button or `P`). It scores 35% of the time against a correct save, but is skied 20% of the time when the keeper guessed wrong. Neutral against a random keeper, so it rewards reads.
- **CPU personalities** (`LEFTY`, `RIGHTY`, `WALL`, `SNIPER`, `GAMBLER`, `STEADY`) with habits and strengths. Cup opponents have fixed personalities; Quick Match rolls one; a SCOUT note shows before kickoff.
- **Daily Challenge** with a seeded opponent, difficulty and kick count that are the same for every player each day, plus a daily streak.
- **Trophies and unlockable kits.** Ten trophies; four new kits (NEON, MAGMA, GLACIER, SHADOW) unlock with them. New career stats: power goals and clean sheets.
- **Fixed the full-time stat.** `TELLS READ` counted goals and saves, not tells. It now reads `TRUST a/b · FOOLED c`: how often you acted on a tell and how often a bluff cost you the duel.

### Online (host-based)
- **Host a game** (public or private), **Quick Match**, **Find a game** (Open Games lobby with live list, paging and one-tap JOIN) and **Join with a code**. Hosts choose visibility, kicks and clock; the lobby shows them before you join.
- **Server-owned shot clock.** A frozen, backgrounded or silent opponent can no longer stall your match; the relay auto-picks and moves on.
- **Dead-link detection** on both ends (relay reaps connections silent for 70 s; client drops a relay that stops answering), feeding the existing 30 s reconnect grace.
- **Emotes** (GG, NICE, WOW, OOPS, LOL, CLOSE), relayed and throttled.
- **Rate limits are per player behind a proxy** (`--trust-proxy` / `TRUST_PROXY=1`; set in `render.yaml`), a per-address connection cap, configurable limits, and pruning of old rate-limit entries.
- Public games nobody joins are delisted after 15 minutes. One room per connection.
- **Protocol change:** redeploy the relay before shipping the 1.4 app.

### Polish, accessibility and housekeeping
- **Reduce Motion** setting (defaults to the system preference): disables screen shake and flashes.
- Fixed the overlapping `START CUP RUN` button text, and moved the referee so the TELL panel no longer covers him.
- Menu reorganised (Daily, Trophies); Settings re-laid out; How to Play now has five pages.
- **PWA is now installable:** manifest icons (192/512), network-first service worker so installed copies never go stale, cache name checked against the Android version by a test.
- `SS.fastForward` debug hook now advances the real game clock, so scripted playthroughs no longer silently turn into timeouts.
- `.gitignore` now excludes `keystore/`, `*.jks` and build output. `build-apk.ps1` can bake in your relay URL (`SPOT_RELAY_URL`).
- Tests: 32 Node tests, 8 Python unit tests, plus relay and lobby integration suites; CI runs all of them.

## 1.3 (2026-11-10)

### Added
- **Cup Mode (3-Round Knockout)**: Battle through Quarterfinal (`ROOKIE XI`), Semifinal (`PRO UNITED`), and Cup Final (`LEGEND FC`) to win the Showdown Cup trophy and increment your career `CUPS` counter.
- **30-Second Online Reconnect & Grace Window**: Private online rooms now issue per-player 32-hex resume tokens and hold disconnected slots open for 30 seconds (`--grace`), with automatic exponential-backoff reconnect (`RECONNECTING...` / `OPPONENT RECONNECTING — Ns`) and full mid-match state restoration.
- **Online Shot-Clock Sync**: Online rooms now sync the host's `shotSeconds` setting (5s, 10s, or 15s) across both devices alongside `kicksPerSide`.
- **Shot-Clock Tick SFX**: Wired the synthesized `"tick"` sound in `web/audio.js` to trigger on each whole second during the final 3 seconds of the shot/dive clock.
- **Post-Match Mind-Game & Shot Breakdown**: Full-time screen now displays each player's kick-by-kick shot direction sequence (`<`, `^`, `>`) and tracks `TELLS READ` against CPU opponents.
- **All-Mode Career Stats (3×3 Grid)**: Career stats now record AI, Cup, Online, and Local matches via `SS.rules.creditMatch`, expanding the Settings panel to show `GAMES`, `WINS`, `LOSSES`, `GOALS`, `SAVES`, `STREAK`, `BEST`, `ONLINE` (W-L), `LOCAL`, and `CUPS`.
- **PWA Offline Installability**: Added `web/manifest.webmanifest` and `web/sw.js` so desktop and mobile browsers can install Spot Showdown to the home screen for offline play.
- **Automated Test Suite & CI**: Added `web/rules.js`, `tests/rules.test.js`, `tests/test_relay_rules.py`, `tests/relay_integration.py`, `run-tests.ps1`, and `.github/workflows/verify.yml`.

### Changed & Fixed
- **Cached Stadium & Match Pitch Layers**: Baked both the menu stadium (`SS.bg` in `web/core.js`) and the in-match pitch, markings, and goal mesh (`drawField` in `web/matchdraw.js`) into offscreen `240×426` canvases, cutting per-frame draw operations by ~80%.
- **Hidden-Tab Frame Skip**: `web/main.js` now skips `SS.update` and `SS.draw` while `document.hidden` is true and resets `lastFrame` on visibility restore.
- **Keyboard-Safe Name & URL Editor**: `SS.openTextInput` dynamically repositions the DOM input on `window.resize`, `visualViewport.resize`, and `visualViewport.scroll`.
- **Android Shell Resilience & Real File Export**: `MainActivity.java` now recovers from renderer crashes (`onRenderProcessGone`), retries main-frame load errors once, toggles `FLAG_KEEP_SCREEN_ON` only during active matches, and exports JSON backups as real `.json` files via `Intent.ACTION_CREATE_DOCUMENT`.
- **Single-Source Versioning**: `build-apk.ps1` generates `version.js` directly from `android/AndroidManifest.xml` (`1.3` / `versionCode 4`).

## 1.2 (2026-11-08)
- Added private 6-character online rooms (`web/multiplayer.js` and `server/multiplayer_server.py`) with Render Blueprint, Caddy, nginx, Cloudflare Tunnel, and Docker deployment configs.
- Added JSON backup export/import in Settings.

## 1.1 (2026-11-07)
- Added Local Duel pass-and-play mode, player customization (names, shirt numbers, 6 kits), and How to Play illustrated guide.

## 1.0 (2026-11-06)
- Initial Android WebView and HTML5 canvas release with Quick Match vs Rookie, Pro, and Legend CPU opponents, synthesized Web Audio SFX, and procedural pixel art.
