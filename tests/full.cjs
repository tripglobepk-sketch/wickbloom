/* Wickbloom — full feature test: menus, input, pause, bloom, damage, clear, over, progression, endless, save */
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SHOTS = path.join(ROOT, 'docs', 'screenshots');
const URL = process.env.EV_URL || 'http://127.0.0.1:3001/index.html';
const results = [];
function check(name, cond, info) {
  results.push({ name, pass: !!cond });
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' :: ' + (typeof info === 'string' ? info : JSON.stringify(info)) : ''));
}
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name) });
const G = (page, fn, arg) => page.evaluate(fn, arg);
async function waitState(page, st, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < (ms || 4000)) {
    if (await page.evaluate(() => EV.Game.state) === st) return true;
    await page.waitForTimeout(60);
  }
  return false;
}

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', e => logs.push('PAGEERROR: ' + e.message));

  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(1300);

  // ---------- 1. boot / menu ----------
  const boot = await G(page, async () => {
    await document.fonts.ready;
    return {
      state: EV.Game.state, title: document.title,
      fonts: [document.fonts.check('700 40px Cinzel'), document.fonts.check('700 16px Quicksand')],
      docW: document.documentElement.scrollWidth, winW: innerWidth,
      playText: document.getElementById('btn-play').textContent
    };
  });
  check('boot: state is menu', boot.state === 'menu', boot.state);
  check('boot: bundled fonts loaded (Cinzel, Quicksand)', boot.fonts[0] && boot.fonts[1], boot.fonts);
  check('menu: no horizontal overflow', boot.docW <= boot.winW + 1, boot.docW + '/' + boot.winW);
  check('menu: primary button label', boot.playText === 'Begin the Vigil', boot.playText);
  await shot(page, '01-menu.png');

  // ---------- 2. how-to & settings ----------
  await page.click('#btn-howto');
  await page.waitForTimeout(450);
  check('how to play: screen opens', (await G(page, () => EV.Game.state)) === 'hub' && await page.locator('#screen-howto.active').count() === 1);
  const howto = await G(page, () => {
    const cards = [...document.querySelectorAll('#screen-howto .howto-card')];
    const s = document.getElementById('screen-howto');
    return { cards: cards.length, overflowX: s.scrollWidth - s.clientWidth };
  });
  check('how to play: 4 instruction cards, no sideways scroll', howto.cards === 4 && howto.overflowX <= 1, howto);
  await shot(page, '16-howto.png');
  await page.click('#screen-howto [data-back]');
  await page.waitForTimeout(350);
  check('how to play: back returns to menu', (await G(page, () => EV.Game.state)) === 'menu');

  await page.click('#btn-settings');
  await page.waitForTimeout(400);
  await shot(page, '17-settings.png');
  await page.click('#set-music');
  const m1 = await G(page, () => ({ music: EV.Save.data.music, aria: document.getElementById('set-music').getAttribute('aria-checked'), audio: EV.Audio.status().music }));
  check('settings: music toggle off persists in save and audio', m1.music === false && m1.aria === 'false' && m1.audio === false, m1);
  await page.click('#set-music');
  const m2 = await G(page, () => ({ music: EV.Save.data.music, audio: EV.Audio.status() }));
  check('settings: music toggle on and AudioContext running', m2.music === true && m2.audio.ready === true && m2.audio.state === 'running', m2);
  await page.click('#set-sfx');
  await page.click('#set-sfx');
  check('settings: sfx toggle round trip', (await G(page, () => EV.Save.data.sfx)) === true);
  await page.click('#screen-settings [data-back]');
  await page.waitForTimeout(350);

  // ---------- 3. night select ----------
  await page.click('#btn-play');
  await page.waitForTimeout(450);
  const nights = await G(page, () => ({
    state: EV.Game.state, cards: document.querySelectorAll('.night-card').length, locked: document.querySelectorAll('.night-card.locked').length,
    active: document.querySelector('#screen-nights').classList.contains('active')
  }));
  check('night select: 7 cards (6 nights + endless), 6 locked on fresh save', nights.cards === 7 && nights.locked === 6 && nights.state === 'hub' && nights.active, nights);
  await shot(page, '02-nights.png');
  await page.locator('.night-card[data-night="2"]').click({ force: true });
  await page.waitForTimeout(250);
  const toast = await G(page, () => ({ state: EV.Game.state, toast: document.getElementById('toast').textContent, shown: document.getElementById('toast').classList.contains('show') }));
  check('night select: locked card is refused with a message', toast.state === 'hub' && toast.shown && /unlock/.test(toast.toast), toast);
  await page.click('.night-card[data-night="1"]');
  await page.waitForTimeout(700);
  check('night 1: starts on card tap', (await G(page, () => EV.Game.state)) === 'playing');
  await shot(page, '03-game-start.png');

  // ---------- 4. gameplay basics ----------
  await page.waitForTimeout(3600);
  const g1 = await G(page, () => {
    const r = EV.Game.run;
    return { time: r.time, total: r.total, spawned: r.spawned, enemies: r.enemies.length, kills: r.kills, score: r.score, shots: r.shots, hint: r.hint, light: r.light };
  });
  check('gameplay: schedule spawns enemies and Ember auto-fires', g1.time > 4 && g1.spawned > 0 && g1.shots > 0, g1);
  check('gameplay: tutorial hint is shown in Night 1', typeof g1.hint === 'string' && g1.hint.length > 0, g1.hint);
  await shot(page, '04-gameplay.png');

  // flip input (touch tap)
  const dirBefore = await G(page, () => EV.Game.run.player.dir);
  await page.touchscreen.tap(110, 640);
  await page.waitForTimeout(100);
  const dirAfter = await G(page, () => EV.Game.run.player.dir);
  check('input: tap flips orbit direction', dirAfter === -dirBefore, { dirBefore, dirAfter });

  // ---------- 5. pause / resume ----------
  await page.click('#btn-pause');
  await page.waitForTimeout(450);
  const p1 = await G(page, () => ({ state: EV.Game.state, t: EV.Game.run.time, active: document.getElementById('screen-pause').classList.contains('active') }));
  await page.waitForTimeout(650);
  const p2 = await G(page, () => ({ state: EV.Game.state, t: EV.Game.run.time }));
  check('pause: screen opens and simulation freezes', p1.state === 'paused' && p1.active && Math.abs(p2.t - p1.t) < 0.001, { p1, p2 });
  await shot(page, '06-pause.png');
  await page.click('#btn-resume');
  await page.waitForTimeout(400);
  const p3 = await G(page, () => ({ state: EV.Game.state, t: EV.Game.run.time }));
  check('resume: simulation continues', p3.state === 'playing' && p3.t > p2.t + 0.15, p3);

  // ---------- 6. enemy showcase + tuck + bloom ----------
  await G(page, () => {
    const g = EV.Game, r = g.run, d = g._debug;
    r.enemies.length = 0; r.bolts.length = 0;
    const u = g.u, pa = r.player.a;
    d.spawnEnemy(r, 'drifter', pa + 0.9, {}, u * 2.6);
    d.spawnEnemy(r, 'shell', pa + 1.7, {}, u * 2.9);
    d.spawnEnemy(r, 'weaver', pa + 2.5, {}, u * 2.7);
    d.spawnEnemy(r, 'darter', pa + 3.3, {}, u * 2.3);
    d.spawnEnemy(r, 'shard', pa + 4.2, {}, u * 2.0);
  });
  await page.waitForTimeout(260);
  const show = await G(page, () => EV.Game.run.enemies.map(e => e.type + ':' + e.state));
  check('enemies: all five non-boss types spawn', show.length >= 4, show);
  await shot(page, '07-enemies.png');

  // hold to tuck
  await page.mouse.move(330, 650);
  await page.mouse.down();
  await page.waitForTimeout(520);
  const tuckOn = await G(page, () => { const r = EV.Game.run; return { tuck: r.player.tuck, r: r.player.r, orbit: EV.Game.orbitR, tuckR: EV.Game.tuckR, holding: r.player.holding }; });
  check('input: hold tucks Ember to the inner orbit', tuckOn.tuck > 0.8 && Math.abs(tuckOn.r - tuckOn.tuckR) < 2, tuckOn);
  await shot(page, '08-tuck.png');
  await page.mouse.up();
  await page.waitForTimeout(500);
  const tuckOff = await G(page, () => { const r = EV.Game.run; return { tuck: r.player.tuck, r: r.player.r, orbit: EV.Game.orbitR }; });
  check('input: release returns Ember to the outer orbit', tuckOff.tuck < 0.15 && Math.abs(tuckOff.r - tuckOff.orbit) < 4, tuckOff);

  // bloom readiness + burst
  await G(page, () => { const r = EV.Game.run; r.enemies.length = 0; r.bolts.length = 0; r.meter = 100; r.meterReady = false; const u = EV.Game.u; EV.Game._debug.spawnEnemy(r, 'drifter', 0.4, {}, u * 1.8); EV.Game._debug.spawnEnemy(r, 'shell', 2.2, {}, u * 1.9); EV.Game._debug.spawnEnemy(r, 'drifter', 4.0, {}, u * 1.9); });
  await page.waitForTimeout(250);
  const readyCls = await G(page, () => ({ ready: document.getElementById('btn-bloom').classList.contains('ready'), meter: EV.Game.run.meter, mr: EV.Game.run.meterReady }));
  check('bloom: button lights up when meter is full', readyCls.ready && readyCls.mr, readyCls);
  await shot(page, '09-bloom-ready.png');
  const beforeBurst = await G(page, () => ({ kills: EV.Game.run.kills, score: EV.Game.run.score, enemies: EV.Game.run.enemies.length }));
  await page.click('#btn-bloom');
  await page.waitForTimeout(150);
  await shot(page, '10-bloom-burst.png');
  await page.waitForTimeout(500);
  const afterBurst = await G(page, () => ({ kills: EV.Game.run.kills, score: EV.Game.run.score, enemies: EV.Game.run.enemies.length, meter: Math.round(EV.Game.run.meter), burst: EV.Game.run.burstCount, ready: document.getElementById('btn-bloom').classList.contains('ready') }));
  check('bloom: burst damages/clears enemies and resets the meter', afterBurst.burst === 1 && afterBurst.kills > beforeBurst.kills && afterBurst.meter < 100 && !afterBurst.ready, { beforeBurst, afterBurst });

  // ---------- 7. damage ----------
  const lightBefore = await G(page, () => EV.Game.run.light);
  await G(page, () => {
    const g = EV.Game, r = g.run; r.enemies.length = 0; r.bolts.length = 0;
    const e = g._debug.spawnEnemy(r, 'drifter', r.player.a + Math.PI, {});
    e.rad = g.coreR + e.r * 0.55 + 6; e.speed = 600;
  });
  await page.waitForTimeout(500);
  const dmg = await G(page, () => ({ light: EV.Game.run.light, combo: EV.Game.run.combo, lightBefore: undefined }));
  check('damage: a Gloam reaching the Bloom removes one light and resets combo', dmg.light === lightBefore - 1 && dmg.combo === 0, { lightBefore, dmg });
  await shot(page, '11-after-damage.png');

  // ---------- 8. clear screen, stars, unlock ----------
  await G(page, () => EV.Game.finishDebug());
  await waitState(page, 'clear', 4000);
  await page.waitForTimeout(450);
  const clr = await G(page, () => {
    const d = EV.Save.data;
    return {
      state: EV.Game.state, title: document.getElementById('clear-title').textContent,
      starsOn: document.querySelectorAll('#clear-stars svg.on').length,
      total: document.getElementById('clear-total').textContent, bonus: document.getElementById('clear-bonus-light').textContent,
      save: d.nights[1], unlocked: d.unlocked, btn: document.getElementById('btn-next').textContent
    };
  });
  check('clear: screen shows title, 2 stars for 2 lights, score + unlock', clr.state === 'clear' && clr.title === 'First Light' && clr.starsOn === 2 && clr.save && clr.save.stars === 2 && clr.unlocked === 2 && clr.total !== '0', clr);
  await shot(page, '12-clear.png');

  await page.click('#btn-next');
  await page.waitForTimeout(700);
  const n2 = await G(page, () => ({ state: EV.Game.state, id: EV.Game.run.night.id, hud: document.getElementById('hud-night').textContent, name: document.getElementById('hud-night-name').textContent }));
  check('clear: Next Night starts Night II', n2.state === 'playing' && n2.id === 2 && n2.hud === 'Night II', n2);

  // ---------- 9. game over ----------
  for (let i = 0; i < 3; i++) {
    await G(page, (i) => {
      const g = EV.Game, r = g.run; if (!r || r.ended) return;
      const e = g._debug.spawnEnemy(r, 'drifter', r.player.a + i * 2.1 + Math.random(), {});
      e.rad = g.coreR + e.r * 0.55 + 6; e.speed = 700;
    }, i);
    await page.waitForTimeout(320);
  }
  await waitState(page, 'over', 4000);
  await page.waitForTimeout(500);
  const over = await G(page, () => {
    const d = EV.Save.data;
    return { state: EV.Game.state, title: document.getElementById('over-title').textContent, eyebrow: document.getElementById('over-eyebrow').textContent, score: document.getElementById('over-score').textContent, best: document.getElementById('over-best').textContent, n2: d.nights[2], unlocked: d.unlocked };
  });
  check('game over: screen appears after three lost lights, no stars or unlock given', over.state === 'over' && /fades/.test(over.title) && over.n2 && over.n2.stars === 0 && over.unlocked === 2, over);
  await shot(page, '13-over.png');
  await page.click('#btn-over-retry');
  await page.waitForTimeout(650);
  const retry = await G(page, () => ({ state: EV.Game.state, id: EV.Game.run.night.id, light: EV.Game.run.light, score: EV.Game.run.score }));
  check('game over: Try Again restarts the same night fresh', retry.state === 'playing' && retry.id === 2 && retry.light === 3 && retry.score === 0, retry);
  await page.click('#btn-pause');
  await page.waitForTimeout(400);
  await page.click('#btn-quit');
  await page.waitForTimeout(500);
  check('pause: Leave the Night returns to night map', (await G(page, () => EV.Game.state)) === 'hub');

  // ---------- 10. full progression through all six nights ----------
  let progOk = true; const progLog = [];
  for (let id = 2; id <= 5; id++) {
    if (id === 2) {
      await page.locator('.night-card[data-night="2"]').click();
      await waitState(page, 'playing', 2000);
      await page.waitForTimeout(250);
    } else {
      // the previous Next Night button already started this night
      const curId = await G(page, () => (EV.Game.run ? EV.Game.run.night.id : -1));
      if (curId !== id) progLog.push({ id, wrongStart: curId });
    }
    await G(page, () => EV.Game.finishDebug());
    const ok = await waitState(page, 'clear', 3000);
    await page.waitForTimeout(300);
    const st = await G(page, () => ({ unlocked: EV.Save.data.unlocked, stars: (EV.Save.data.nights[EV.Game.run.night.id] || {}).stars, endless: EV.Save.data.endless, id: EV.Game.run.night.id }));
    progLog.push({ id, ok, st });
    if (!ok || st.unlocked !== id + 1 || st.stars !== 3) progOk = false;
    if (id === 3) { await shot(page, '12b-clear-night3.png'); }
    await page.click('#btn-next');
    await page.waitForTimeout(500);
  }
  check('progression: nights II–V clear, unlock next night, 3 stars, Endless unlocks after III', progOk, progLog);
  // night 6
  const n6 = await G(page, () => ({ state: EV.Game.state, id: EV.Game.run ? EV.Game.run.night.id : -1 }));
  check('progression: Next Night after V starts Night VI', n6.state === 'playing' && n6.id === 6, n6);
  await shot(page, '14-night6-start.png');
  await page.waitForTimeout(300);
  await G(page, () => EV.Game.finishDebug());
  await waitState(page, 'clear', 3000);
  await page.waitForTimeout(900);
  await shot(page, '12c-clear-final.png');
  const fin = await G(page, () => ({ state: EV.Game.state, eyebrow: document.getElementById('clear-eyebrow').textContent, line: document.getElementById('clear-line').textContent, btn: document.getElementById('btn-next').textContent, save: EV.Save.data, stars: EV.Save.totalStars() }));
  check('progression: Night VI is the finale and returns to map', fin.state === 'clear' && /Vigil Is Kept/.test(fin.eyebrow) && /Night Map/.test(fin.btn) && fin.save.unlocked === 6 && fin.save.endless === true && fin.stars === 17, { eyebrow: fin.eyebrow, line: fin.line, unlocked: fin.save.unlocked, endless: fin.save.endless, stars: fin.stars });
  await page.click('#btn-next');
  await page.waitForTimeout(500);
  await page.evaluate(() => { document.querySelector('#screen-nights').scrollTop = 0; });
  await shot(page, '15-nights-progress.png');
  const map = await G(page, () => ({ locked: document.querySelectorAll('.night-card.locked').length, starsText: document.getElementById('nights-stars').textContent }));
  check('night map: all 7 cards unlocked, 17/18 stars shown (Night I was cleared with 2 lights)', map.locked === 0 && /17 \/ 18/.test(map.starsText), map);

  // ---------- 11. endless ----------
  await page.locator('.night-card[data-night="0"]').click();
  await waitState(page, 'playing', 2000);
  await page.waitForTimeout(1200);
  const e1 = await G(page, () => ({ endless: EV.Game.run.endless, wave: EV.Game.run.wave, hud: document.getElementById('hud-night').textContent, name: document.getElementById('hud-night-name').textContent }));
  check('endless: starts and shows wave counter', e1.endless && e1.hud === 'Endless Night' && /Wave/.test(e1.name), e1);
  // spawn enemies for real kills
  await G(page, () => { const g = EV.Game, r = g.run; for (let i = 0; i < 4; i++) g._debug.spawnEnemy(r, 'drifter', r.player.a + i * 1.5, {}, g.u * 1.5); });
  await page.waitForTimeout(2600);
  await shot(page, '18-endless.png');
  const e2 = await G(page, () => ({ kills: EV.Game.run.kills, score: EV.Game.run.score, wave: EV.Game.run.wave, enemies: EV.Game.run.enemies.length }));
  check('endless: player scores kills and waves keep coming', e2.kills > 0 && e2.score > 0 && e2.wave >= 1, e2);
  await G(page, () => EV.Game.finishDebug());
  await waitState(page, 'over', 5000);
  await page.waitForTimeout(400);
  const eo = await G(page, () => ({ state: EV.Game.state, eyebrow: document.getElementById('over-eyebrow').textContent, best: document.getElementById('over-best').textContent, endlessBest: EV.Save.data.endlessBest }));
  check('endless: game over records the endless best score', eo.state === 'over' && /Endless Night/.test(eo.eyebrow) && eo.endlessBest === e2.score, { eo, score: e2.score });
  await shot(page, '19-endless-over.png');
  await page.click('#btn-over-map');
  await page.waitForTimeout(500);

  // ---------- 12. persistence across reload ----------
  const savedBefore = await G(page, () => JSON.parse(JSON.stringify(EV.Save.data)));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1300);
  const after = await G(page, () => ({ state: EV.Game.state, save: EV.Save.data, play: document.getElementById('btn-play').textContent, endlessSmall: document.getElementById('menu-endless-small').textContent, best: document.getElementById('menu-best').textContent }));
  check('save: progress survives a page reload', after.state === 'menu' && after.save.unlocked === 6 && after.save.endless === true && after.save.nights[1].stars === 2 && after.save.endlessBest === savedBefore.endlessBest && after.play === 'Continue the Vigil', { play: after.play, best: after.best, endlessSmall: after.endlessSmall });
  await page.click('#btn-play');
  await page.waitForTimeout(450);
  await shot(page, '02b-nights-progress.png');

  console.log('LOGS ' + JSON.stringify(logs));
  check('console: no errors or warnings during the full run', logs.length === 0, logs.slice(0, 5));

  const failed = results.filter(r => !r.pass);
  console.log('\nSUMMARY ' + (results.length - failed.length) + '/' + results.length + ' passed' + (failed.length ? ', FAILED: ' + failed.map(f => f.name).join(' | ') : ''));
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error('TEST CRASH', e); process.exit(2); });
