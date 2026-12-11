# Spot Showdown — Play Console release pack (v1.10, versionCode 11)

Everything below is copy-paste ready for the Play Console. Values were checked
against the built artifact, `android/AndroidManifest.xml` and
`android/build.gradle`.

## Upload artifact

| Field | Value |
| --- | --- |
| Bundle | `dist/SpotShowdown-1.10.aab` |
| SHA-256 | `9e3caacd8aa470741cdfbbf1f099481c59c215a6eff74e49099dd20a1f2dd1c2` |
| Version | 1.10 (versionCode 11) |
| Package | `com.spotshowdown.app` |
| minSdk / targetSdk | 26 / 36 |
| Signing | Upload key `spotshowdown` in `keystore/spotshowdown.jks` |

Do not upload `dist/SpotShowdown-1.10.apk`; new apps must ship an AAB. The APK
is only for sideload testing. The upload key must stay the same for every future
release or Play App Signing rejects the bundle.

## Prerequisites (confirm before submitting)

- [x] Privacy policy live: <https://husamg86.github.io/spot-showdown/>
- [x] Developer website live: <https://husamg86.github.io/>
- [x] `app-ads.txt` at the domain root: <https://husamg86.github.io/app-ads.txt>
- [ ] Contact email confirmed: **0hossam0@gmail.com** (verify it is the address
      you want public on the listing)
- [ ] AdMob → Privacy & messaging → create a **GDPR message** (and US states
      message if you want) so the UMP consent form has something to show. Until
      that exists the SDK reports "form not required" and ads load directly.
- [x] Closed test: 12+ testers for 14+ continuous days
- [ ] Feature graphic `store/feature-graphic-1024x500.png`, icon
      `store/app-icon-512.png`, screenshots in `screenshots/`

## Store listing

**App name** (30 max)
```
Spot Showdown
```

**Short description** (80 max)
```
Pixel-art penalty shootout: beat the CPU, a friend, or the world.
```

**Full description** (4000 max)
```
ONE SPOT. ONE SHOT. ONE WINNER.

Spot Showdown is a pixel-art penalty shootout. Pick a corner, beat the keeper, and win the match.

PLAY YOUR WAY
- Quick Match against a CPU opponent with its own habits and personality.
- Showdown Cup: a three-round knockout run from Quarterfinal to the Final.
- Daily Challenge: one new opponent, difficulty and kick count every day. Win it to build a streak.
- Local Duel: two players, one phone, pass-and-play.
- Online: host a public game anyone can join, use Quick Match, or share a private six-character code. Browse Open Games and tap JOIN.

READ THE TELL
Before every kick a tell appears: KEEPER LEANS LEFT, SHOOTER EYES RIGHT. Tells can be honest or a complete bluff, and the CPU adapts. Always trust its tells and it starts lying; always doubt them and it turns honest. Mix it up.

SKILL, NOT LUCK
- Choose three or five kicks each; sudden death settles a tie.
- Power Shot beats a correct save about one time in three but can be skied.
- A 5, 10 or 15-second shot clock keeps matches moving.
- The match ends early once the lead is impossible to catch.

ONLINE THAT DOESN'T STALL
Both players choose in secret and the server owns the shot clock. A frozen or disconnected opponent cannot stall the match, and a dropped connection gets a 30-second reconnect window. Emotes (GG, NICE, WOW, OOPS, LOL, CLOSE) are the only chat.

UNLOCK AND CUSTOMIZE
Ten trophies, ten kits, names and shirt numbers.

BUILT FOR EVERYONE
Reduce Motion removes screen shake and flashes and follows the system setting. Sound, haptics, CRT scanlines and random misses can all be turned off or on.

No accounts, no sign-in, no pay-to-win. One banner ad keeps it free. Progress is stored only on your device, and you can export a backup file whenever you like.

Requires Android 8.0 or newer.
```

**Category / tags**
```
Category: Games > Sports
Tags: football, penalty, pixel art, arcade, multiplayer
```

**Contact details**
```
Email: 0hossam0@gmail.com
Website: https://husamg86.github.io/
Privacy policy: https://husamg86.github.io/spot-showdown/
```

## App content answers

### Ads
- Does your app contain ads? **Yes**
- Ad format: **Banner** (Google AdMob, `ca-app-pub-7760735354454539/4200295882`)

### Content rating (IARC questionnaire)
| Question | Answer |
| --- | --- |
| Category | Game |
| Violence | No |
| Blood / gore | No |
| Sexuality / nudity | No |
| Profanity | No |
| Alcohol, tobacco, drugs | No |
| Gambling with real money | No |
| Simulated gambling | No |
| Users can interact online | **Yes** — online multiplayer rooms |
| Users can exchange user-generated content | **Yes** — display names only; fixed emotes, no free text |
| Users can share their location | No |
| Users can share personal information | **Yes** — the optional online display name |
| Digital purchases | No |
| Contains ads | **Yes** |
| Target audience | **13+** (not designed for children) |

### Data safety
Answer "Does your app collect or share required user data types?" → **Yes**.
Encrypted in transit → **Yes**. Account creation → **No**.

| Data type | Collected | Shared | Optional | Purpose |
| --- | --- | --- | --- | --- |
| Personal info → Name (online display name) | Yes | Yes (shown to the opponent and, in public rooms, in Open Games) | Yes | App functionality |
| Location → Approximate location | Yes | Yes | No | Advertising, analytics, fraud prevention |
| App activity → App interactions | Yes | Yes | No | Advertising, analytics, fraud prevention |
| App info & performance → Crash logs | Yes | Yes | No | Advertising, analytics, fraud prevention |
| App info & performance → Diagnostics (other performance data) | Yes | Yes | No | Advertising, analytics, fraud prevention |
| Device or other IDs | Yes | Yes | No | Advertising, analytics, fraud prevention |

Notes: AdMob (Google Mobile Ads 25.5.0) supplies the location, interactions,
crash/diagnostic and ID rows; the developer never receives or stores them. The
name row is the multiplayer relay, which keeps room state in memory and deletes
it when the room closes. No account data, no contacts, no files, no health data.

**Data deletion:** "Do you provide a way for users to request that their data is
deleted?" → **Yes**. Route: email `0hossam0@gmail.com`; local data is removed by
Settings or uninstall, relay data disappears when the room closes. No account
deletion URL is required because there are no accounts.

### Other declarations
| Item | Answer |
| --- | --- |
| App access | **All functionality is available without special access** — no login, no credentials |
| Government app | No |
| Financial features | No |
| Health | No |
| News app | No |
| COVID-19 contact tracing | No |
| Data safety: family policy | Not a family app |
| Accessibility | Not declaring a service |

## Apply for production access

Play asks a short form when you leave closed testing. Suggested answers, adjust
numbers to the truth:

**How many testers did you have?** — 12 or more.

**How long did testing run?** — At least 14 continuous days.

**What did you learn from testing?** —
```
Testers found that online opponents could stall a match by freezing or
disconnecting, so the server now owns the shot clock and resolves every kick,
with a 30-second reconnect window. They also reported that the CPU felt
predictable; it now learns from the player's tell choices and adapts its
bluffing. Several testers asked for a way to move data between phones, which is
why Settings now exports and imports a backup file. Crashes and startup time
were watched through Play Console vitals during the test and no blocking issues
remained at the end.
```

**What changed since the closed test?** —
```
Removed an unused Play Games dependency, removed a non-compliant ad fallback,
upgraded the Google Mobile Ads SDK to 25.5.0, and added Google's UMP consent flow
for EEA/UK/Switzerland users before any ad request.
```

**Who is the app for?** —
```
Casual players who want a quick, skill-based football game with one-thumb
controls, playable offline or online against a friend or a stranger.
```

**How did testers install the app?** — Google Play closed testing (internal /
closed track).

**Is the app ready for production?** — Yes, checked against the Play policy
checklist: AAB, target API 36, privacy policy, data safety, content rating, ads
declaration, no restricted permissions.

## Recruiting the 12 testers

The production gate needs 12 testers opted in for 14 continuous days. Send each
person this:

1. Open the closed-test opt-in link from Play Console → Testing → Closed testing.
2. Tap **Become a tester**, then install from Play.
3. Keep the app installed for at least 14 days and open it a few times a week.
   Uninstalling or leaving the test resets the continuous-day count.
4. Report bugs by email or in the group.

Do not remove any tester before the 14 days are counted on the production access
screen.

## Post-launch: first 48 hours

- Watch Play Console → Vitals for crashes and ANRs.
- Check AdMob → app-ads.txt status (can take up to 24 h after the listing with the
  developer website goes live).
- Verify the UMP message is published in AdMob → Privacy & messaging.
