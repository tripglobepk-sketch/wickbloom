# MORNING REPORT — Wickbloom

**Date:** 27 December 2026
**Studio task:** build a real, playable, original 2D Android mobile game overnight.

---

## 1. Name and concept

**Wickbloom — Guard the last light.**

You play **Ember**, a comet firefly who orbits the last living **Bloom** (a luminous night flower with three lights). **Gloams** come out of the dark to drain it.

- **Tap** anywhere → flip orbit direction.
- **Hold** → tuck Ember to the inner orbit. Ember's light only shines outward, so tucking is the only way to hit Gloams that slip inside your orbit — but you turn slower and shoot slower while tucked.
- Ember fires at the best outside target **automatically**. Chain kills to build a combo (up to ×10).
- Every kill charges the **Bloom** meter. Tap **BLOOM** to burst every Gloam in reach.
- Each Gloam that reaches the Bloom takes one light. Three lost lights → game over.
- **6 handcrafted Nights** (about one minute each) plus an **Endless Night** unlocked after Night III. Five enemy types and a boss, the Maw.
- One input, learnable in seconds, with a tactical twist (flip vs tuck) that makes it more than a one-button game.

**Name:** "Orbloom", "Embervigil" and "Vesperbloom" were each rejected after web checks found existing games with those names. **Wickbloom** has no known game or app; the only near-match is a candle shop, "Wick & Bloom".

## 2. Gameplay screenshots

All screenshots are real captures from the final build (headless Chromium, 390×844, 2×). Full set: `docs/screenshots/` (37 files).

| Main menu | Night I — First Light |
| --- | --- |
| ![Main menu](docs/screenshots/01-menu.png) | ![Night I gameplay](docs/screenshots/04-gameplay.png) |

| Tucked inside the orbit | Enemy variety: a Darter aims, a Shell splits |
| --- | --- |
| ![Tucked orbit](docs/screenshots/08-tuck.png) | ![Enemy variety](docs/screenshots/07-enemies.png) |

| Bloom ready | Bloom burst |
| --- | --- |
| ![Bloom meter full](docs/screenshots/09-bloom-ready.png) | ![Bloom burst](docs/screenshots/10-bloom-burst.png) |

| Night clear with stars | Night map with progress |
| --- | --- |
| ![Night clear](docs/screenshots/12-clear.png) | ![Night map progress](docs/screenshots/15-nights-progress.png) |

| Endless Night (wave counter and combo) | Night VI — Heart of Night, start of the final Night |
| --- | --- |
| ![Endless Night](docs/screenshots/18-endless.png) | ![Night VI start](docs/screenshots/14-night6-start.png) |

Note: the screenshot set has no close-up of the boss, the Maw. It appears in Night V from 33 s, in Night VI from 37 s, and every fifth Endless wave.

More: [pause](docs/screenshots/06-pause.png) · [game over](docs/screenshots/13-over.png) · [How to Play](docs/screenshots/16-howto.png) · [settings](docs/screenshots/17-settings.png) · [finale clear](docs/screenshots/12c-clear-final.png) · [endless over](docs/screenshots/19-endless-over.png) · [landscape menu](docs/screenshots/size-844x390-menu.png) · [small phone 320×568](docs/screenshots/size-320x568-game.png) · [tablet 768×1024](docs/screenshots/size-768x1024-game.png)

## 3. Implemented features

| Requested | Status | Notes |
| --- | --- | --- |
| Beautiful main menu | Done | AI key art, animated embers, logo, best score, Endless entry, How to Play, Settings |
| Fully playable core gameplay | Done | 6 Nights + Endless, 5 enemy types + boss, combo, Bloom burst, 3 lights |
| Responsive touchscreen controls | Done | Tap = flip, hold = tuck, BLOOM button; pointer events; keyboard for desktop |
| ≥3 progressively challenging levels | Done | 6 Nights that each add a mechanic, plus Endless with scaling waves and repeated bosses |
| Scoring + high scores | Done | Points × combo up to ×10, clear bonus, per-Night best, overall best, Endless best |
| SFX + music | Done | 18 synthesized sound effects, generative soundtrack with menu / game / boss modes (WebAudio; no audio files) |
| Smooth animation / VFX | Done | Comet tail, additive glows, particles, shockwaves, score popups, screen shake, hit-stop, flash, star pop-in |
| Pause / resume | Done | Button, `Esc`/`P`, auto-pause on background, Android hardware back |
| Game over / restart | Done | Game-over and clear screens with Retry, Next Night, Leave |
| Save system | Done | Stars, unlocks, bests, settings; `localStorage` in browsers, native `SharedPreferences` bridge on Android |
| Tutorial / onboarding | Done | Night I contextual hints, per-Night tip banner, illustrated How to Play (4 cards) |
| Responsive mobile UI | Done | Checked on 320×568, 360×640, 412×915, 768×1024 and 844×390 landscape |
| Adaptive resolution | Extra | Drops internal resolution in steps if fps stays under 45 |
| Reduced motion | Extra | Follows `prefers-reduced-motion` |
| Android app | Done | Native WebView wrapper, signed APK, 1.6 MiB, no INTERNET permission |
| CI workflow | Done | GitHub Actions: browser tests + APK build with artifact upload |

Not implemented (on purpose, not requested): ads, in-app purchases, analytics, online leaderboards, accounts, iOS build. A monetization plan is written in [docs/DESIGN.md](docs/DESIGN.md) §12.

## 4. Tech and tools

- **Game:** custom HTML5 Canvas 2D engine in plain JavaScript — no framework, no dependencies, no build step. About 2,200 lines of JS plus HTML/CSS.
- **Audio:** WebAudio synthesis only. Music is a generative sequencer (72 BPM, Dm7–B♭maj7–Gm7–A7sus4, pad + bass + arp + bells, different layers per mode).
- **Art:** key art and icon generated once with the Freebuff AI image generator; all in-game graphics are drawn in code; fonts Cinzel and Quicksand (SIL OFL) embedded as data URIs; a few inline SVG icons.
- **Android wrapper:** one Java activity with a WebView and a small `EVStore` JavaScript bridge for SharedPreferences and vibration. Packaged **without Gradle** using `aapt2`, `javac`, `d8`, `zipalign`, `apksigner` (JDK 17, Android SDK 34) — this keeps the APK at 1.6 MiB and the build to seconds.
- **Tests:** Playwright 1.49.1 driving headless Chromium with mobile emulation; an in-page bot; a performance probe.
- **Tools used:** Node.js, Python 3 with Pillow (icon and font embedding scripts), Git.

## 5. Tests and results

Full details and evidence: [docs/TESTING.md](docs/TESTING.md).

| Test | Result |
| --- | --- |
| Feature test (`tests/full.cjs`) — 38 checks over menu, How to Play, settings, map, input, pause, all enemy types, Bloom, damage, clear, game over, progression, Endless, save across reload, console | **38 / 38 passed**; 0 console errors |
| Responsive layout (`tests/responsive.cjs`) — 10 checks on each of 5 screen sizes | **50 / 50 passed** |
| Bot playtest (`tests/bot.cjs`) — bot plays with the real input API, no cheats | **All 6 Nights cleared** with 3 lights: 54.0 s / 6,900 · 56.7 s / 8,700 · 59.7 s / 20,600 · 56.7 s / 21,550 · 60.9 s / 30,150 · 67.8 s / 65,700 |
| Bot in Endless Night | Lost all 3 lights at wave 5, 25.4 s, 12,450 pts in the final run; an earlier run reached wave 8, 100,300 pts |
| Performance (`tests/perf.cjs`) — busy Night VI, 7–9 enemies on screen, headless software rendering | 55 fps average, 16.7 ms median, 33.3 ms p95, 66.8 ms worst frame |
| `file://` load (`tests/fileurl.cjs`) — approximates the Android WebView's load mode | Fonts, key art, localStorage, gameplay all work; 0 errors |
| APK static checks | Build exit 0; `apksigner verify` v2 + v3 true; `aapt2 dump badging`: `com.wickbloom.game`, versionCode 1, versionName 1.0.0, minSdk 24, targetSdk 34, label "Wickbloom" |
| Visual review | Screenshots reviewed during development; issues found were fixed (HUD title wrap on small phones, landscape menu readability, logo width after rename) |

**What these tests do not prove:**

- The **APK was not installed or run on an Android phone or emulator.** The sandbox has no KVM, no Android system image and 4 GB RAM. The Java code was checked by reading it, and the WebView's `file://` loading was approximated in Chromium, but Android runtime behaviour (WebView load, vibration, hardware back button, audio start, launcher icon, theme) is **unverified**.
- **No human has played it yet.** Difficulty feel and control comfort are tuned by a bot and design judgement only.
- **The audio has not been listened to.** The WebAudio graph was verified to run (context `running`, modes switch, no errors), but nobody heard the mix.
- The progression part of `full.cjs` uses a debug "finish" helper for Nights II–VI to test unlock/save quickly; real play is covered by the bot test.

## 6. APK

| Item | Value |
| --- | --- |
| File | [`dist/Wickbloom-v1.0.0.apk`](dist/Wickbloom-v1.0.0.apk) |
| Size | 1,677,487 bytes (1.6 MiB) |
| SHA-256 | `aaaef4a676c277ed230e5a2058db88cb3844dd8c6d6e27dbd1e061d18c59e7879` (also in [`dist/Wickbloom-v1.0.0.apk.sha256`](dist/Wickbloom-v1.0.0.apk.sha256)) |
| Package | `com.wickbloom.game` · version 1.0.0 (1) |
| Runs on | Android 7.0+ (minSdk 24), target Android 14 (targetSdk 34) |
| Signing | Developer keystore generated by the build script (v2 + v3). **Not a Play upload key.** |
| Permissions | `VIBRATE` only |

Install: copy the APK to the phone and open it (allow "install unknown apps" for the file manager), or `adb install -r dist/Wickbloom-v1.0.0.apk`.

There is no download link other than this file in the workspace. To rebuild: `bash tools/build-apk.sh` (see [README.md](README.md#build-the-apk)).

## 7. GitHub repository

**Repository:** <https://github.com/tripglobepk-sketch/wickbloom> (public, account `tripglobepk-sketch`).

All project files are in that repository: game source (`index.html`, `css/`, `js/`, `assets/`), Android wrapper (`android/`), build tools (`tools/`), tests (`tests/`), docs, all 37 screenshots, and the built APK, `dist/Wickbloom-v1.0.0.apk`.

The sandbox has no git token, so the code was uploaded through the connected GitHub account, not with `git push` from the local repo. The local git history stays in the workspace. To keep working from a clone:

```bash
git clone https://github.com/tripglobepk-sketch/wickbloom.git
```

`.github/workflows/android-build.yml` is included: on push, job `web-tests` runs `tests/full.cjs` in Playwright, and job `build-apk` builds the APK with JDK 17 + Android SDK 34 and uploads it as the `wickbloom-apk` artifact.

## 8. Known bugs and limits

1. **APK runtime unverified** (see section 5). This is the biggest open risk.
2. **Dev-signed APK.** A new development keystore is generated on first build and kept in `build/dev.keystore`. If that folder is deleted, the next APK has a new key and will not install over the old one. For Play, use your own upload key.
3. **Tuned by bot, not people.** The bot clears every Night with 3 lights. A person will find some Nights much harder; Night V and VI in particular may need easier waves or longer timers after real playtests.
4. **One boss**, scaling in HP only — later Maw fights have no new attack patterns.
5. **Endless Night** is a simple scaling formula; no special modifiers or events.
6. **English only**, with all text inside HTML/JS.
7. **Portrait only on Android** (`screenOrientation="portrait"`). Landscape works in the browser.
8. **Frame-rate numbers come from software rendering** in a headless browser, not a phone. The adaptive resolution fallback has not been seen working on a real device.
9. **Audio unverified by ear.** The headless test can start and switch the audio engine, but cannot judge how it sounds.
10. **No iOS build.** The web version works in Safari in principle but was not tested there.
11. **Score is not saved mid-Night**; leaving during a Night loses its progress (stars and bests from cleared Nights are kept).
12. **No anti-cheat**: web scores are local only.

No open crash or failing test is known on the web build: all three test suites end with 0 console errors.

## 9. Remaining work

1. **Install and run the APK on an Android phone.** Checklist: app opens to the menu with the key art and both fonts; first tap starts audio; tap/hold control feels right; vibration works on damage; hardware back pauses and leaves screens; rotate and background/foreground do not break the game; save survives an app restart; launcher icon and label look right.
2. **Human playtest with 3–5 people.** Watch where they get confused in Night I, and record lights lost per Night. Adjust wave density/timers in `js/data.js` if Night V–VI are walls.
3. **Listen to the audio** on a phone speaker and with headphones; adjust mixer levels in `js/audio.js` if music hides the effects or the effects are harsh.
4. **Check real frame rate** on a low-end phone; if under 45 fps, lower the default pixel-ratio cap in `js/game.js`.
5. **Polish items** if time allows: distinct later Maw patterns, daily Night, a short "nights cleared" streak, store screenshots and a feature graphic.
6. **Store assets:** privacy policy page (the game collects nothing, but Play requires a policy for a data-safety form), 1080×1920 or larger screenshots, 512×512 icon (the 1 MP source is 1024×1024, usable), feature graphic 1024×500 (not made yet), short description and full description.

## 10. Next steps toward Google Play

1. **Trademark and name check** for "Wickbloom" in your target countries, and a Play Store search (the sandbox web search found no game, but this is not legal advice).
2. **Make a release key and keep it safe** (Play App Signing):
   ```bash
   keytool -genkeypair -keystore upload.jks -storetype PKCS12 -alias upload -keyalg RSA -keysize 2048 -validity 10000
   export KEYSTORE_FILE=/secure/upload.jks KEY_ALIAS=upload KEYSTORE_PASSWORD=... KEY_PASSWORD=...
   bash tools/build-apk.sh
   ```
   Never commit the keystore or passwords. Play rejects debug-signed APKs.
3. **New app in Google Play Console** ($25 one-time fee): name Wickbloom, default language English, game, free.
4. **App content forms:** Data safety (no data collected — the app has no INTERNET permission), ads = no, content rating questionnaire (fantasy, mild cartoon danger, no user content), target audience, privacy policy URL.
5. **Store listing:** icon 512×512, feature graphic 1024×500, at least 4 phone screenshots (take from `docs/screenshots/`; 01-menu, 07-enemies, 09-bloom-ready, 10-bloom-burst, 12-clear, 15-nights-progress are good candidates), short description (about "Guard the last light. One tap. Six nights. Endless dark."), full description from the README.
6. **Upload `Wickbloom-v1.0.0.apk`** (or an `.aab` — see below) to **Internal testing** first and install it from Play on your own phone. This also proves the release signature works.
7. **AAB note:** Google Play requires Android App Bundles for new apps. The current build script produces a signed APK directly. Ways forward: use `.aab` support in `bundletool` (wrap the built APK set), or move the small `android/` folder into a standard Gradle project (Android Gradle Plugin 8, JDK 17) which builds an `.aab`; the Java source and manifest carry over unchanged.
8. **Complete the testing tracks:** internal → closed (a few friends, gather lights-lost data) → open → production with a staged rollout (10% → 50% → 100%).
9. **After launch, measure** Day-1 retention and clear rate per Night; tune `js/data.js` wave tables with real data. Only then consider the opt-in rewarded-ad features and cosmetic palettes described in [docs/DESIGN.md](docs/DESIGN.md) §12.

---

### Files to open first

- [README.md](README.md) — how to play, build, test
- [dist/Wickbloom-v1.0.0.apk](dist/Wickbloom-v1.0.0.apk) — the built game
- [docs/TESTING.md](docs/TESTING.md) — full test evidence
- [docs/DESIGN.md](docs/DESIGN.md) — concept research, design, balance, monetization plan
- [docs/CREDITS.md](docs/CREDITS.md) — assets, licences, name checks, sources
- [docs/screenshots/](docs/screenshots/) — all screenshots
