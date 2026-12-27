# Wickbloom

**Guard the last light.**

Repository: <https://github.com/tripglobepk-sketch/wickbloom>

![Wickbloom main menu](docs/screenshots/01-menu.png)

Wickbloom is a one-touch arcade defence game for Android and any modern browser. You are **Ember**, a comet firefly who circles the last living Bloom in the night. Gloams pour out of the dark to drain its light.

- **Tap** anywhere to flip your orbit.
- **Hold** to tuck Ember to the inner orbit. Ember's light only shines outward, so tuck in to hit Gloams that slip past.
- Ember fires at the nearest Gloam automatically. Chain kills to raise your combo (up to ×10).
- Each Gloam that reaches the Bloom takes one of its three lights. Lose all three and the night wins.
- Every kill charges the **Bloom** meter. When it is full, tap **BLOOM** to burn every Gloam in reach.

Six hand-built Nights (about one minute each) and an Endless Night with escalating waves and repeating bosses.

## Play now

| Where | How |
| --- | --- |
| **Android APK** | [dist/Wickbloom-v1.0.0.apk](dist/Wickbloom-v1.0.0.apk) — 1.7 MB, Android 7.0+ (API 24), SHA-256 `aaaef4a6…e7879`. Developer-signed for sideloading. Copy it to a phone and open it, or run `adb install -r dist/Wickbloom-v1.0.0.apk`. |
| **Browser (local)** | Run `python3 -m http.server 3001` in this folder, then open <http://localhost:3001/>. Or simply open `index.html` — it also works from `file://`. |
| **Freebuff preview** | The workspace server runs on port 3001 and is shown in the Browser panel. |

### Controls

| Input | Action |
| --- | --- |
| Tap / click anywhere on the playfield, or `Space` / arrows / `Enter` | Flip orbit direction |
| Hold on the playfield, or hold `ArrowDown` / `Shift` | Tuck in to the inner orbit (slower, dimmer, shorter range, hits close Gloams) |
| BLOOM button, or `B` | Release the charged Bloom burst |
| Pause button, or `Esc` / `P` | Pause and resume |
| Android back button | Pause → resume → leave screen → exit |

### The Gloam

| Gloam | Look | Behaviour | Points |
| --- | --- | --- | --- |
| Drifter | Dark teardrop, pink rim | Flies straight to the Bloom, gentle weave | 100 |
| Darter | Arrowhead | Flies in, pauses with a telegraphed aim line, then dashes | 150 |
| Shell | Armoured hexagon with an HP ring | Slow and tough (4 hits); breaks into 3 fast Shards | 300 |
| Weaver | Diamond with a ribbon tail | Curves around the Bloom while closing in (2 hits) | 200 |
| Shard | Small triangle | Very fast, very fragile | 50 |
| The Maw (boss) | Burning eye with rotating spikes | Circles at mid range, spawns Drifters and Shard volleys; killing it restores one light | 2,500 |

### The Nights

| Night | Name | Palette | Focus | Bot clear time | Bot score |
| --- | --- | --- | --- | --- | --- |
| I | First Light | Dusk indigo / amber | Drifters, full tutorial | 54 s | 6,900 |
| II | Whisperwind | Tide teal | Darters | 57 s | 8,700 |
| III | Shellsong | Rose | Shells and Shards | 60 s | 20,600 |
| IV | Spiral Night | Violet | Weavers and mixed waves | 57 s | 21,550 |
| V | The Maw | Ember red | Boss fight | 61 s | 30,150 |
| VI | Heart of Night | Void | Everything, ends with the Maw | 68 s | 65,700 |
| ∞ | Endless Night | Void | Unlocked after Night III; endless waves, a Maw every 5th wave | — | bot runs ended at wave 5 (12,450) and wave 8 (100,300) |

Bot clear times and scores are from `tests/bot.cjs` (see [docs/TESTING.md](docs/TESTING.md)).

Stars: 3 stars when all three lights survive, 2 stars with one light lost, 1 star when the Bloom barely holds. 18 stars total. Clearing Night III unlocks Endless Night.

## Features

| # | Requested feature | Status | Where |
| --- | --- | --- | --- |
| 1 | Beautiful main menu | Done — key art, animated embers, logo, best score, endless entry | `#screen-menu`, `drawMenuScene()` |
| 2 | Fully playable core gameplay | Done — 6 Nights + Endless, 5 enemy types + boss | `js/game.js`, `js/data.js` |
| 3 | Responsive touchscreen controls | Done — tap to flip, hold to tuck, BLOOM button; pointer events track each finger | `setupInput()` in `js/game.js` |
| 4 | 3+ progressively challenging levels | Done — 6 Nights with new enemy types and denser waves, plus Endless | `EV.NIGHTS` in `js/data.js` |
| 5 | Scoring and high scores | Done — combo multiplier ×10, bonuses, per-night best, overall best, endless best | `js/save.js`, HUD |
| 6 | Sound effects and background music | Done — 18 synthesized effects, generative ambient soundtrack with menu / game / boss modes (WebAudio, no audio files) | `js/audio.js` |
| 7 | Smooth animations and visual effects | Done — comet tail, additive glow sprites, particles, shockwaves, screen shake, hit-stop, score popups, star pops | `js/game.js`, `css/style.css` |
| 8 | Pause and resume | Done — also pauses automatically when the app goes to the background | `G.pause()`, `visibilitychange` |
| 9 | Game-over and restart screens | Done — retry, next night, night map | `#screen-over`, `#screen-clear` |
| 10 | Save system | Done — progress, stars, bests, settings; `localStorage` plus a native SharedPreferences bridge on Android | `js/save.js`, `MainActivity.java` |
| 11 | Tutorial / onboarding | Done — Night I contextual hints, per-night tip banner, illustrated How to Play | `updateHints()`, `#screen-howto` |
| 12 | Responsive mobile UI | Done — tested from 320×568 to 768×1024 and 844×390 landscape | `css/style.css` |
| + | Android APK | Built: `dist/Wickbloom-v1.0.0.apk` | `android/`, `tools/build-apk.sh` |
| + | GitHub Actions | Workflow builds the APK and runs the browser tests | `.github/workflows/android-build.yml` |

## Technology

- **Engine:** a small custom HTML5 Canvas 2D engine (plain JavaScript, no frameworks, no runtime dependencies, no build step).
- **Android:** a native `WebView` wrapper written in Java. The APK is assembled directly with `aapt2`, `javac`, `d8`, `zipalign` and `apksigner` — no Gradle and no AndroidX, so the APK is only 1.7 MB.
- **Audio:** 100% procedural WebAudio (oscillators, filtered noise, a generative pad/arp sequencer). Nothing to download.
- **Art:** AI-generated key art and app icon, plus procedural Canvas sprites (Bloom, Ember, Gloams, starfield, particles). Bundled fonts: Cinzel and Quicksand (SIL Open Font License), embedded as data URIs.
- **No ads, no analytics, no network permission, no paid services.** The game works fully offline.

## Project layout

```
index.html                  single page: canvas, HUD, screens
css/style.css               interface styles and responsive rules
css/fonts.css               embedded fonts as data URIs (generated)
js/data.js                  palettes, enemy types, the six Nights
js/save.js                  save data, stars, bests, unlock rules
js/audio.js                 sound effects + generative music
js/game.js                  world simulation, rendering, input, flow
js/ui.js                    DOM screens, HUD sync, settings
js/main.js                  boot
assets/                     menu key art, icon, fonts
android/                    WebView wrapper (manifest, Java, icons, styles)
tools/build-apk.sh          APK build pipeline (aapt2 + javac + d8 + apksigner)
tools/make_icons.py         builds launcher icons from assets/icon-src.jpg
tools/embed_fonts.py        builds css/fonts.css
tests/                      Playwright tests (see docs/TESTING.md)
dist/                       built APK + sha256
docs/                       design, testing, credits, screenshots, morning report
```

## Test it yourself

```bash
npm install                                  # installs Playwright 1.49.1
npx playwright install --with-deps chromium  # once
python3 -m http.server 3001 &                # serve the game
node tests/full.cjs                          # 38 feature checks
node tests/responsive.cjs                    # 50 layout checks on 5 screen sizes
node tests/perf.cjs                          # frame-rate measurement
node tests/fileurl.cjs                       # file:// load test (WebView-like)
node tests/bot.cjs 1 2 3 4 5 6               # a bot plays every Night for real
```

Results from this build are in [docs/TESTING.md](docs/TESTING.md).

## Build the APK

Requirements: JDK 17, Android SDK with `platforms;android-34` and `build-tools;34.0.0`, and `zip`.

```bash
export JAVA_HOME=/path/to/jdk-17
export ANDROID_HOME=/path/to/android-sdk
bash tools/build-apk.sh
# -> dist/Wickbloom-v1.0.0.apk
```

The script generates a **development keystore** if you do not provide one. That APK is fine for sideloading and testing. For a store release, create your own upload key and pass it in (never commit it):

```bash
export KEYSTORE_FILE=/secure/path/upload.jks KEY_ALIAS=upload KEYSTORE_PASSWORD=... KEY_PASSWORD=...
bash tools/build-apk.sh
```

## Continuous integration

`.github/workflows/android-build.yml` has two jobs on push and manual trigger:

1. **web-tests** — installs Playwright, serves the game and runs `tests/full.cjs`.
2. **build-apk** — installs JDK 17 and Android SDK packages, runs `tools/build-apk.sh` and uploads `dist/*.apk` as the `wickbloom-apk` artifact.

## Documentation

- [docs/DESIGN.md](docs/DESIGN.md) — concept research, the five concepts considered, game design, balance, art and audio direction, monetization options.
- [docs/TESTING.md](docs/TESTING.md) — what was tested, how, and the results.
- [MORNING_REPORT.md](MORNING_REPORT.md) — the delivery report.
- [docs/CREDITS.md](docs/CREDITS.md) — assets, licences and name checks.
