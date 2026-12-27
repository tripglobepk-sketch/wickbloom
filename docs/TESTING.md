# Wickbloom — Testing Report

All results below are from the final Wickbloom build (renamed, final CSS, APK rebuilt).

**Environment:** headless Chromium from Playwright 1.49.1 on Ubuntu 24.04, 2 vCPU, 4 GB RAM, no GPU. Browser viewport 390×844, 2× device pixel ratio, mobile and touch emulation, unless stated otherwise. Game served from `python3 -m http.server 3001`.

## 1. Summary

| Suite | Command | Result |
| --- | --- | --- |
| Feature test | `node tests/full.cjs` | **38 / 38 passed**, 0 console errors or warnings |
| Responsive layout | `node tests/responsive.cjs` | **50 / 50 passed** across 5 screen sizes |
| Bot playtest — six Nights | `node tests/bot.cjs 1 2 3` and `node tests/bot.cjs 4 5 6` | **6 / 6 Nights cleared** with 3 lights, no console errors |
| Bot playtest — Endless | `node tests/bot.cjs 0` | Bot reached wave 5 and lost at 25.4 s (12,450 points); an earlier run reached wave 8 (100,300 points) |
| Performance | `node tests/perf.cjs` | 55 fps average, 16.7 ms median, 33.3 ms p95 (headless software rendering) |
| `file://` load (WebView-like) | `node tests/fileurl.cjs` | Fonts, key art, localStorage and gameplay work, 0 errors |
| APK static checks | `apksigner verify`, `aapt2 dump badging`, `unzip -l` | Signed (v2 + v3), correct package/version/label, all assets inside |

Not tested: **running the APK on an Android phone or emulator** (none available in the sandbox), human playtesting, listening to audio on a device, iOS/Safari.

## 2. Feature test — `tests/full.cjs` (38 checks, 38 passed)

The test drives the real UI (clicks, holds, reloads) and reads game state through the `EV` namespace. Each check is `PASS <group>: <check> :: <evidence>`.

| Group | What is checked | Result |
| --- | --- | --- |
| Boot & menu | state is `menu`; both bundled fonts loaded (`document.fonts.check`); no horizontal overflow at 390 px; primary button says "Begin the Vigil" | 4 / 4 |
| How to Play | opens; 4 cards and no sideways scroll; back returns to menu | 3 / 3 |
| Settings | music toggle off persists in save and in audio; toggling on resumes `AudioContext` (`running`); sfx toggle round trip | 3 / 3 |
| Night map | 7 cards, 6 locked on a fresh save; locked card refused with a toast; Night I starts on card tap | 3 / 3 |
| Gameplay start | schedule spawns enemies and Ember auto-fires; tutorial hint "Tap anywhere to flip your orbit" is shown | 2 / 2 |
| Input | pointer tap flips orbit (`dir 1 → −1`); hold tucks to the inner orbit (`r 84.24` vs orbit `105.3`); release returns to the outer orbit | 3 / 3 |
| Pause | pause screen opens and simulation time freezes; resume continues time | 2 / 2 |
| Enemies | all five non-boss types spawn and enter their states (drifter, shell, weaver, darter pause, shard) | 1 / 1 |
| Bloom | button lights up at meter 100; burst damages and clears nearby enemies and resets the meter | 2 / 2 |
| Damage | a Gloam reaching the Bloom removes one light and resets the combo | 1 / 1 |
| Clear | clear screen shows title, 2 stars for 2 lights, score 3,800 and saves it; "Next Night" starts Night II | 2 / 2 |
| Game over | appears after three lost lights, gives no stars or unlock; "Try Again" restarts Night II with 3 lights and score 0; "Leave the Night" returns to the map | 3 / 3 |
| Progression | Nights II–V clear, each unlocks the next, 3 stars each, Endless unlocks after Night III; "Next Night" after V starts Night VI; Night VI shows the finale "The Vigil Is Kept"; map shows 7 unlocked cards and 17/18 stars | 4 / 4 |
| Endless | starts with wave counter "Wave 1"; player kills score and waves keep coming; game over records the endless best | 3 / 3 |
| Save | after a page reload progress is kept: "Continue the Vigil", "Best score 3,800", endless best and 18 stars | 1 / 1 |
| Console | no errors or warnings during the whole run | 1 / 1 |

**Honest note:** to test unlock and save logic quickly, the progression block clears Nights II–VI through a debug helper (`EV.Game.finishDebug()`) instead of real play. Real playability of every Night is covered by the bot test in section 3, and the real clear path (Night I, real spawns, real damage, real clear) is tested without the helper.

## 3. Bot playtest — `tests/bot.cjs`

An in-page bot plays with the real input API: it calls the game's own `flip()`, sets the hold state for tucking, lets auto-fire run and presses Bloom through `activateBloom()`. No debug finish and no invulnerability. It only picks where to be.

| Night | Result | Game time | Lights | Kills | Best combo | Score | Bloom bursts | Flips |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| I First Light | cleared | 54.0 s | 3 / 3 | 31 | ×4 | 6,900 | 1 | 196 |
| II Whisperwind | cleared | 56.7 s | 3 / 3 | 41 | ×3 | 8,700 | 2 | 164 |
| III Shellsong | cleared | 59.7 s | 3 / 3 | 60 | ×7 | 20,600 | 3 | 176 |
| IV Spiral Night | cleared | 56.7 s | 3 / 3 | 50 | ×6 | 21,550 | 3 | 172 |
| V The Maw | cleared | 60.9 s | 3 / 3 | 46 | ×7 | 30,150 | 3 | 184 |
| VI Heart of Night | cleared | 67.8 s | 3 / 3 | 80 | ×10 | 65,700 | 4 | 224 |
| Endless Night | game over | 25.4 s | 0 / 3 | 32 | ×6 | 12,450 | 1 | 78 |

Endless results vary with the bot's timing: an earlier run of the same bot went to wave 8 with 85 kills and 100,300 points before losing. Both runs ended with the game-over state. `BOT_LOGS []` — no console errors during bot runs.

A bot that clears every Night with 3 lights means the levels are fair and finishable. It does not prove the difficulty is right for people: the bot reacts in about 50 ms and knows every target's position. Expect human players to lose lights and replay; that is what stars and the one-tap restart are for.

## 4. Responsive layout — `tests/responsive.cjs` (50 checks, 50 passed)

Five viewports were tested: **320×568** (small phone), **360×640**, **412×915**, **768×1024** (tablet), **844×390** (landscape phone). Ten checks per viewport:

| Check | 320×568 | 360×640 | 412×915 | 768×1024 | 844×390 |
| --- | --- | --- | --- | --- | --- |
| Menu: no horizontal overflow | PASS | PASS | PASS | PASS | PASS |
| Menu: logo fits the width | PASS | PASS | PASS | PASS | PASS |
| Menu: primary button inside the viewport and large enough to tap | PASS | PASS | PASS | PASS | PASS |
| Menu: footer inside the viewport | PASS | PASS | PASS | PASS | PASS |
| How to Play: no overflow | PASS | PASS | PASS | PASS | PASS |
| Night map: no overflow | PASS | PASS | PASS | PASS | PASS |
| Gameplay: HUD, pause and Bloom button inside the viewport | PASS | PASS | PASS | PASS | PASS |
| Gameplay: Bloom button does not overlap the outer orbit ring | PASS | PASS | PASS | PASS | PASS |
| Pause overlay usable; game-over screen buttons inside the viewport | PASS | PASS | PASS | PASS | PASS |
| No console errors | PASS | PASS | PASS | PASS | PASS |

Screenshots for each size are in `docs/screenshots/size-<W>x<H>-*.png`. They were looked at during development; fixes from that review included: HUD title wrapping to two lines on ≤380 px, readable landscape menu (darkening overlay behind the logo), and a slightly smaller logo after the rename to Wickbloom.

## 5. `file://` load — `tests/fileurl.cjs`

The Android WebView loads the game from `file:///android_asset/www/index.html`, not from a web server. This test opens `index.html` directly with `file://` in Chromium to approximate that.

| Check | Result |
| --- | --- |
| State is menu, page loads | PASS |
| Cinzel and Quicksand loaded (embedded as data URIs) | `[true, true]` |
| Menu key art loaded | `true` |
| `localStorage` available | `true` |
| Native bridge absent (expected in a browser) | `false` |
| Gameplay runs: after 6.1 s — 13 shots, 1 kill, 100 points, light 3 | PASS |
| No console errors | `[]` |

## 6. Performance — `tests/perf.cjs`

Method: start Night VI (dense waves), add 8 extra enemies by debug spawner, run a bot for several seconds and sample frame deltas after 1.5 s of warm-up.

| Run | Average fps | Average frame | Median | p95 | Worst frame | Frames sampled | Enemies | Particles |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Final build | 55.0 | 18.18 ms | 16.7 ms | 33.3 ms | 66.8 ms | 331 | 7 | 69 |
| Previous identical build | 57.5 | — | 16.7 ms | 16.8 ms | 50 ms | — | 8 | — |

This is headless Chromium with software rendering on a shared 2-core VM, so the numbers are a floor, not a phone measurement. The game also has adaptive resolution: if fps stays under 45 for 2.5 s during play, the internal canvas resolution steps down (2× → 1.75× → … → 1×).

## 7. APK checks

Built with `bash tools/build-apk.sh` (JDK 17, Android SDK platform 34, build-tools 34.0.0).

| Check | Result |
| --- | --- |
| Build script exit code | 0 |
| File | `dist/Wickbloom-v1.0.0.apk`, 1,677,487 bytes (1.6 MiB) |
| SHA-256 | `aaaef4a676c277ed230e5a2058db88cb3844dd8c6d6e27dbd1e061d18c59e7879` (also in `dist/Wickbloom-v1.0.0.apk.sha256`) |
| Signature | `apksigner verify`: v2 scheme true, v3 scheme true (development keystore) |
| Package | `com.wickbloom.game` |
| Version | versionCode 1, versionName 1.0.0 |
| SDK | minSdk 24 (Android 7.0), targetSdk 34 (Android 14) |
| Label / launcher | "Wickbloom", activity `com.wickbloom.game.MainActivity`, adaptive + legacy icons |
| Contents | `assets/www/index.html`, `css/*`, `js/*`, `assets/*`, `classes.dex` (6,876 bytes), `resources.arsc`, manifest, icons, `res/values` |
| Permissions | `VIBRATE` only (no INTERNET permission, so the game cannot send data anywhere) |

**Not done:** install and run this APK on a real Android device or emulator. The sandbox has no KVM, no Android system images and 4 GB RAM, so an emulator could not run. The Java code is small (one activity, one JavaScript bridge class), compiles without warnings, and was checked by reading it line by line, but its runtime behaviour on Android — WebView load, vibration, hardware back button, splash/theme, audio start after the first tap — is unverified. The first thing to do on a phone is in the morning-report checklist.

## 8. Looks at the screenshots

The screenshot set in `docs/screenshots/` was produced by the tests and reviewed visually during the build. They are real captures at 390×844, 2× (780×1688 px), plus the five responsive sizes.

## 9. Gaps in coverage

- No human play session — difficulty, control comfort, and audio mix need a person.
- No Android device or emulator run.
- No iOS or Safari test.
- The game-over "Endless" best score path is covered; a full endless session to high waves by a human is not.
- No long soak test (for example one hour of Endless) for memory or leaks.
