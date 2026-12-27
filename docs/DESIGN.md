# Wickbloom — Design Document

## 1. Discovery

Before writing any code, I looked at the current casual / mobile market (sources found on 26–27 December 2026):

- **Hybrid-casual is where the growth is.** AppMagic's *Casual Games Report H1 2026* reports that sort, block and screw puzzle hybrids are winning new players by combining a hyper-casual loop with deeper progression and fewer ads.
- **Hyper-casual still leads installs** (29.1% of gaming installs in 2025, up from 27%), but retention now decides success. Successful titles add progression, streaks and new mechanics every 10–15 levels (PocketGamer.biz, Adjust *Gaming App Insights Report 2026*).
- **Simple loops with one twist win.** Vexillogic's 2026–2027 trend notes and Flikk's play data both stress: the first action must be clear in seconds, the first win must come fast, the next goal must always be visible, and failure must be fair with an instant restart. 2D games get about 2.5× more play per title than 3D on Flikk.
- **Play-vs-made data**: merge/match, physics/sandbox and idle/tycoon are played far more than they are made; traditional puzzle is the most crowded genre (IndieTower, 30 days to 24 Dec 2026).
- **Retention benchmarks** (Futigo / GameAnalytics 2026): median Day-1 retention is about 22%, top quartile about 30%.

Design rules I took from this:

1. One input, understood in under 5 seconds.
2. A first win in under a minute.
3. A small twist that makes it "not just another" one-button game.
4. Visible next goals (next night, stars, best score, endless).
5. Fair failure and a restart that takes one tap.
6. A one-person scope that can be polished, tested and shipped in one session.

## 2. Concept generation

Five original concepts were written down and scored 1–5.

| # | Concept | Hook | Addictive | Commercial | Feasible | Replay | Visual | **Total** |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **1** | **Wickbloom** — a comet firefly orbits the last Bloom; tap to flip orbit, hold to tuck in; auto-fire outward; Gloams try to drain the Bloom. Nights + Endless. | "One orbit. One tap. One last light." | **5** | **4** | **5** | **4** | **5** | **23** |
| 2 | Dewdrop — physics drop-and-merge in a jar, merging droplets into weather symbols | Cozy Suika-like | 5 | 4 | 3 (physics tuning, luck) | 4 | 4 | 20 |
| 3 | Tether — hold to grab anchor stars, release to swing; momentum flight through levels | Web-swing in 2D | 4 | 4 | 2 (physics feel is risky) | 3 | 4 | 17 |
| 4 | Colorloom — conveyor colour-sort; tap pods to send colours to matching flowers | Hot hybrid-casual sort loop | 4 | 4 | 4 | 3 | 3 | 18 |
| 5 | Rift Hopper — one-tap portal jumper with roguelike upgrades | Endless vertical climber | 3 | 3 | 4 | 4 | 3 | 17 |

Why Wickbloom won:

- **Original core twist:** the orbit is your lane, and your light only shines outward. Flipping gives speed and coverage; tucking gives reach but costs speed and fire rate. That tension creates decisions every second without adding buttons.
- **Feasible to polish:** pure Canvas geometry, no physics engine, no sprite pipeline, deterministic collision in polar coordinates.
- **Replayable:** 20–80 second Nights, star ratings, combo scoring, Endless Night, high scores.
- **Strong visual identity:** warm gold versus cold indigo, symmetrical orbit composition, a flower as the thing you protect.
- **Name:** "Orbloom", "Embervigil" and "Vesperbloom" were rejected after web checks showed existing games with those names. No game named **Wickbloom** was found (a candle shop named "Wick & Bloom" exists in a different category). Do a formal trademark search before a store launch.

## 3. Game identity

- **Title:** Wickbloom
- **Tagline:** Guard the last light
- **Player:** Ember, a comet firefly (warm amber, white-hot core, long light tail).
- **The thing you protect:** the Bloom, a luminous night flower with eight outer petals and eight cool inner petals that changes colour with every Night.
- **Antagonists:** the Gloam — dark shapes with hot pink rims: Drifters, Darters, Shells, Weavers, Shards and the boss, the Maw.
- **Tone:** quiet, dreamlike, a little tense. No text-heavy story; the fantasy is told through colour, sound and motion.

## 4. Core loop and rules

1. Ember orbits at radius `0.27 × min(width, height)`. Angular speed 2.1 rad/s on the outer orbit, 1.35 rad/s tucked in.
2. **Tap** → direction flips instantly (ring pulse + chime + spark burst).
3. **Hold** (after a 0.12 s threshold so quick taps do not wobble) → tuck to 0.80 × orbit radius. Tucked Ember is dimmer, fires every 0.54 s instead of ~0.31 s, and turns slower.
4. Ember **auto-fires** light bolts (13.5 × orbit radius per second, homing turn 4.2 rad/s) at the best target **outside the current orbit**:
   - priority score = distance + 0.42 × (enemy radius − player radius) − bonuses for Darters that are pausing or dashing and for Shells inside 1.6 R; the boss gets +300 so adds come first.
   - Because candidates must be outside the current orbit, tucking is the only way to shoot Gloams that have crossed inside — that is the core skill.
5. **Gloams reach the Bloom** → one of three lights is lost, combo and multiplier reset, screen shakes, red flash, vibration.
6. Three lights lost → game over (1.25 s slow-motion exit, then the result screen).
7. **Bloom meter:** kills add 3–14 points (boss hits add 1.3 per hit); at 100 the BLOOM button lights up. Releasing it deals 5 damage to every Gloam on the field (boss included), resets the meter, and pauses the action for a 0.1 s hit-stop.
8. **Combo:** each kill adds 1 and refreshes a 4.5 s timer. Multiplier = 1 + floor(combo / 4), capped at ×10. Every kill also plays a rising pentatonic chime, so the combo is audible.
9. **Night clear:** when every scheduled spawn has happened and the field is empty. Bonus = 1,000 + 500 per light kept.

## 5. Enemies

| Type | HP | Speed | Special | Points | Meter |
| --- | --- | --- | --- | --- | --- |
| Drifter | 1 | crosses in 9.5 s | gentle weave | 100 | 7 |
| Darter | 1 | approach 1.5 s, pause 0.8 s, dash 1.05 s | telegraph line, can be cancelled by killing it | 150 | 8 |
| Shell | 4 | 13.5 s | spawns 3 Shards on death | 300 | 14 |
| Weaver | 2 | 10.5 s | drifts 1.05 rad/s around the Bloom | 200 | 10 |
| Shard | 1 | 3.0 s | very fast, small hitbox | 50 | 3 |
| The Maw | 26 (+16% per later boss) | enters, then orbits at 2.05 R | spawns a Drifter every 2.7 s (faster later), Shard volley chance; kill restores 1 light | 2,500 | 0 (+1.3 per hit) |

Enemy speeds are distance-normalised to `spawnRadius − coreHit`, so the time to reach the Bloom is the same on a small phone and a tablet.

## 6. Level design and difficulty

Waves are declarative lists in `js/data.js`: start time, type, count, gap and a spawn pattern (`scatter`, `arc`, `ring`, `opposite`, `any`).

| Night | New idea taught | Schedule | Enemies | Length (bot) |
| --- | --- | --- | --- | --- |
| I First Light | flip, auto-fire, tuck, Bloom, lights — contextual hints throughout | 6 Drifter waves, 2 → 8 | 31 | 54 s |
| II Whisperwind | Darters: pause then dash | 9 waves mixing Drifters and Darters | 41 | 57 s |
| III Shellsong | Shells split into Shards; tuck to clean up | 10 waves, up to 3 Shells at once | 60 | 60 s |
| IV Spiral Night | Weavers curve; keep turning | 11 waves, all four basic types | 50 | 57 s |
| V The Maw | boss plus adds; boss kill heals a light | 6 intro waves, Maw at 33 s, adds during boss | 46 | 61 s |
| VI Heart of Night | finale: everything, denser, Maw at 37 s with a second wave set behind it | 13 waves | 80 | 68 s |
| ∞ Endless Night | waves generated on the fly: pool grows at waves 2/3/4, speed +4.2% per wave (cap +105%), Maw every 5th wave with +16% HP per boss | endless | endless | bot runs ended at wave 5 (25 s, 12,450) and wave 8 (100,300) |

**Balance evidence (bot playtest):** a simple bot (in-page, uses the real flip/tuck/fire/bloom code) cleared all six Nights with all three lights, taking 54–68 s and scoring 6,900 → 65,700. Skilled play is rewarded but a precise player is not overwhelmed; real players are slower and will lose lights — which is what the star system and the restart loop are for. In Endless, the same bot lost all three lights at wave 5 in one run and wave 8 in another, so the mode does end for a good player.

## 7. Progression and scoring

- Unlock order: Night I → II → III → IV → V → VI; Endless unlocks after Night III.
- Stars per Night: 3 (no light lost), 2 (one lost), 1 (completed with one light). Best stars are kept.
- Saved data: settings, highest unlocked Night, per-Night stars and best total score, overall best, endless best, endless unlocked.
- Scoring: kill points × combo multiplier, plus a 1,000 clear bonus and 500 per light kept. Best score is per Night and overall.

## 8. Art direction

- **Palette:** deep indigo base; Ember and the Bloom are warm gold/amber; the inner petals add a cool teal counterpoint; the Gloam are dark with hot-pink or orange rims. Each Night swaps the whole palette (dusk, tide, rose, violet, ember, void) so progress is visible.
- **Shapes:** nothing uses textures. Everything is vector-like Canvas drawing: teardrops, arrows, hexagons, diamonds, a jagged star-eye for the boss, a symmetric 16-petal flower for the Bloom. Contrast comes from dark fills, bright rims and additive glow sprites.
- **Effects:** additive radial glow sprites (pre-rendered, cheap), a three-pass comet tail, particles with drag, expanding rings, score popups, screen shake (trauma squared), hit-stop, bloom pulse, star pop-in on the results screen.
- **Key art and icon:** AI-generated once (embedded in `assets/`); the in-game look deliberately echoes them (golden comet arcs, teal/gold flower, indigo night, stars).
- **Typography:** Cinzel (engraved, fantasy) for titles and numbers, Quicksand (rounded) for UI text. Both are embedded as data URIs so they load identically in every browser and from `file://` inside the WebView.

## 9. Sound and music

All audio is synthesised at runtime with WebAudio — no audio files.

- **Music:** a generative sequencer at 72 BPM, eighth-note steps, four-bar progression Dm7 – B♭maj7 – Gm7 – A7sus4. Layers: detuned triangle/saw pad with a slow filter and bass drone, a bell arpeggio in menu mode, a plucked arpeggio plus bass plucks in game mode, and doubled arpeggio, octave bass and a soft heartbeat thump in boss mode. A feedback delay adds space. Mode changes reset the bar so transitions feel intentional.
- **Effects (18):** UI click, back, deny, flip, tuck, shoot, hit, pop, combo chime (rising pentatonic, pitch follows the combo count), boss hit, boss roar, hurt, heal, bloom ready, bloom burst, star, win, lose.
- **Mix:** master compressor; music and effects on separate gain buses; settings persist both.
- **Not verified by ear:** the audio graph was checked to run without errors (AudioContext `running`, sequencer stepping, modes switching), but the sound was not listened to on a device.

## 10. User experience

- **Flow:** menu → Night map → play → pause / clear / game over → next or map.
- **Onboarding:** How to Play with four illustrated cards; a tip banner at the start of every Night; Night I shows contextual hints (flip, auto-fire, tuck, Bloom, protect the lights) that only appear when relevant.
- **Feedback:** every input gives an immediate visual and audio response; locked Night cards shake and show a toast; buttons have press states; the BLOOM button has a conic progress ring, then pulses when charged.
- **Pause and background:** pause freezes the simulation; leaving the app pauses automatically; the Android wrapper also pauses WebView timers.
- **Accessibility:** large touch targets (44 px+), `prefers-reduced-motion` support, switch buttons with `role="switch"`, labels on icon buttons, readable contrast, text hints in addition to colour cues.
- **Offline:** no network permission; everything is local.

## 11. Performance

- Canvas is rendered at up to 2× device pixel ratio; the backdrop is cached at device resolution and blitted 1:1.
- Glow is done with pre-rendered radial sprites and `globalCompositeOperation = 'lighter'`; no per-frame `shadowBlur`.
- Fixed simulation sub-steps (max 12.5 ms) keep collisions stable at low frame rates.
- Particle cap 480; ring cap 36; popup cap 24; only one backdrop cache (~5 MB) is kept.
- **Adaptive resolution:** if measured frame rate stays under 45 fps for 2.5 s during play, the internal resolution drops by 0.25× steps down to 1×.
- **Measured:** 55–57.5 fps average, 16.7 ms median, 16.8–33.3 ms p95 while a bot played a busy Night VI in headless Chromium with software rendering on a 2-core VM. A real phone with hardware canvas acceleration was not available to measure.

## 12. Monetization strategy (recommended, not implemented)

No ads, purchases, analytics or third-party SDKs are in this build. If the game is published, the least intrusive hybrid-casual model would be:

1. **Rewarded ads only, opt-in:** "Relight" (continue a run with one light once per Night), "Double the lights bonus" on the clear screen, and a bonus Bloom charge at the start of a Night. Never show an interstitial in the middle of a Night.
2. **Cosmetic in-app purchase:** a "Dawn" pack of extra Bloom palettes and trail colours (e.g. sakura, aurora, emberfall). No pay-to-win; scores stay comparable.
3. **One-time "Supporter" purchase** to remove ads and unlock all palettes.
4. Retention features before monetization: a daily Night (fixed seed), a weekly endless leaderboard, and a "one more Night" streak bonus. Remote config for wave tuning would come after launch data.

## 13. Known limitations of the design

- Night difficulty was tuned with a bot, not with a large group of human players.
- Endless waves use a simple scaling formula; there are no unique modifiers or events yet.
- One boss type (the Maw) with scaling stats rather than distinct boss patterns.
- Portrait lock on Android (the web build also handles landscape).
- English only; all strings are inline in HTML/JS.
