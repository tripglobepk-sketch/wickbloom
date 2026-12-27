/* Wickbloom — responsive layout test across phone, small phone, tall phone, tablet and landscape sizes */
const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.join(__dirname, '..', 'docs', 'screenshots');
const URL = process.env.EV_URL || 'http://127.0.0.1:3001/index.html';
const sizes = [
  { name: '360x640', w: 360, h: 640, dpr: 2 },
  { name: '320x568', w: 320, h: 568, dpr: 2 },
  { name: '412x915', w: 412, h: 915, dpr: 2.6 },
  { name: '768x1024', w: 768, h: 1024, dpr: 2 },
  { name: '844x390', w: 844, h: 390, dpr: 2 }
];
const results = [];
function check(name, cond, info) {
  results.push({ name, pass: !!cond });
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' :: ' + JSON.stringify(info) : ''));
}

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  for (const s of sizes) {
    const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.dpr, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const logs = [];
    page.on('console', m => { if (m.type() === 'error') logs.push('console: ' + m.text()); });
    page.on('pageerror', e => logs.push('pageerror: ' + e.message));
    await page.goto(URL, { waitUntil: 'load' });
    await page.waitForTimeout(1100);

    // ---- menu ----
    const menu = await page.evaluate(() => {
      const scr = document.getElementById('screen-menu');
      const logo = document.querySelector('.logo').getBoundingClientRect();
      const tag = document.querySelector('.tagline').getBoundingClientRect();
      const b = document.getElementById('btn-play').getBoundingClientRect();
      const foot = document.querySelector('.menu-foot').getBoundingClientRect();
      return {
        state: EV.Game.state, overflowX: Math.max(0, document.documentElement.scrollWidth - innerWidth, scr.scrollWidth - scr.clientWidth), vScroll: scr.scrollHeight - scr.clientHeight,
        logoFits: logo.left >= 0 && logo.right <= innerWidth + 1, logoTop: Math.round(logo.top), logoBottom: Math.round(logo.bottom),
        tagBottom: Math.round(tag.bottom), play: { t: Math.round(b.top), b: Math.round(b.bottom) }, footBottom: Math.round(foot.bottom), winH: innerHeight, winW: innerWidth,
        font: getComputedStyle(document.querySelector('.logo')).fontFamily
      };
    });
    check(s.name + ' menu: no horizontal overflow', menu.overflowX <= 1, menu.overflowX);
    check(s.name + ' menu: logo fits, primary button + footer fully visible', menu.logoFits && menu.play.t >= 0 && menu.play.b <= menu.winH && menu.footBottom <= menu.winH + 1, menu);
    if (s.name === '360x640' || s.name === '320x568' || s.name === '844x390' || s.name === '768x1024') await page.screenshot({ path: path.join(SHOTS, 'size-' + s.name + '-menu.png') });

    // ---- how to play ----
    await page.click('#btn-howto');
    await page.waitForTimeout(400);
    const how = await page.evaluate(() => { const scr = document.getElementById('screen-howto'); return { overflowX: Math.max(0, scr.scrollWidth - scr.clientWidth), cards: document.querySelectorAll('#screen-howto .howto-card').length, scrollable: scr.scrollHeight - scr.clientHeight }; });
    check(s.name + ' how-to: fits width, 4 cards, scrolls vertically if needed', how.overflowX <= 1 && how.cards === 4, how);
    if (s.name === '844x390') await page.screenshot({ path: path.join(SHOTS, 'size-844x390-howto.png') });
    await page.click('#screen-howto [data-back]');
    await page.waitForTimeout(300);

    // ---- night map ----
    await page.click('#btn-play');
    await page.waitForTimeout(450);
    const nights = await page.evaluate(() => {
      const scr = document.getElementById('screen-nights');
      const c = document.querySelector('.night-card[data-night="1"]').getBoundingClientRect();
      return { overflowX: Math.max(0, scr.scrollWidth - scr.clientWidth), cols: getComputedStyle(document.getElementById('nights-grid')).gridTemplateColumns.split(' ').length, firstCard: { t: Math.round(c.top), b: Math.round(c.bottom), l: Math.round(c.left), r: Math.round(c.right) }, winW: innerWidth, winH: innerHeight, scrollable: scr.scrollHeight - scr.clientHeight };
    });
    check(s.name + ' night map: cards fit width, first card visible', nights.overflowX <= 1 && nights.firstCard.l >= 0 && nights.firstCard.r <= nights.winW && nights.firstCard.t >= 0 && nights.firstCard.t < nights.winH, { overflowX: nights.overflowX, cols: nights.cols, first: nights.firstCard, scrollable: nights.scrollable });
    if (s.name === '768x1024') await page.screenshot({ path: path.join(SHOTS, 'size-768x1024-nights.png') });

    // ---- gameplay with an enemy showcase (Night IV) ----
    await page.evaluate(() => { EV.Save.data.unlocked = 6; EV.Save.save(); EV.Game.showHub('nights'); EV.UI.refreshHub(); });
    await page.waitForTimeout(250);
    await page.locator('.night-card[data-night="4"]').click();
    await page.waitForTimeout(1400);
    await page.evaluate(() => {
      const g = EV.Game, r = g.run, d = g._debug, u = g.u, a = r.player.a;
      r.enemies.length = 0; r.bolts.length = 0;
      d.spawnEnemy(r, 'drifter', a + 0.8, {}, u * 2.2); d.spawnEnemy(r, 'shell', a + 1.8, {}, u * 2.5);
      d.spawnEnemy(r, 'weaver', a + 2.7, {}, u * 2.3); d.spawnEnemy(r, 'darter', a + 3.6, {}, u * 2.25);
      r.score = 12345; r.combo = 9; r.comboT = 3.5; r.mult = 3; r.meter = 100; r.meterReady = true;
      EV.UI.banner('', '', 1);
    });
    await page.waitForTimeout(330);
    const game = await page.evaluate(() => {
      const g = EV.Game, R = id => { const r = document.getElementById(id).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
      const pause = R('btn-pause'), lights = R('hud-lights'), bloom = R('btn-bloom');
      const scoreEl = document.getElementById('hud-score'); const rng = document.createRange(); rng.selectNodeContents(scoreEl); const srect = rng.getBoundingClientRect(); const score = { l: srect.left, t: srect.top, r: srect.right, b: srect.bottom };
      const cx = g.cx, cy = g.cy, orbit = g.orbitR;
      const nx = Math.max(bloom.l, Math.min(cx, bloom.r)), ny = Math.max(bloom.t, Math.min(cy, bloom.b));
      const bloomToCenter = Math.hypot(nx - cx, ny - cy);
      return {
        state: g.state, winW: innerWidth, winH: innerHeight, orbit: Math.round(orbit), center: [Math.round(cx), Math.round(cy)],
        pauseInside: pause.l >= 0 && pause.t >= 0, lightsInside: lights.r <= innerWidth + 1, scoreInside: score.l >= 0 && score.r <= innerWidth + 1,
        bloomInside: bloom.l >= 0 && bloom.t >= 0 && bloom.r <= innerWidth + 1 && bloom.b <= innerHeight + 1,
        bloomClearOfOrbit: bloomToCenter >= orbit + 4, bloomToCenter: Math.round(bloomToCenter),
        overflowX: Math.max(0, document.documentElement.scrollWidth - innerWidth), canvas: [g.canvas.width, g.canvas.height], dpr: g.dpr, enemies: g.run.enemies.length
      };
    });
    check(s.name + ' gameplay: HUD and Bloom button inside viewport, no sideways overflow', game.state === 'playing' && game.pauseInside && game.lightsInside && game.scoreInside && game.bloomInside && game.overflowX <= 1, game);
    check(s.name + ' gameplay: Bloom button clear of the orbit ring', game.bloomClearOfOrbit, { bloomToCenter: game.bloomToCenter, orbit: game.orbit });
    await page.screenshot({ path: path.join(SHOTS, 'size-' + s.name + '-game.png') });

    // ---- pause ----
    await page.click('#btn-pause');
    await page.waitForTimeout(420);
    const pause = await page.evaluate(() => {
      const scr = document.getElementById('screen-pause'); const b = document.getElementById('btn-resume').getBoundingClientRect();
      return { state: EV.Game.state, overflowX: Math.max(0, scr.scrollWidth - scr.clientWidth), resumeVisible: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth, scrollable: scr.scrollHeight - scr.clientHeight };
    });
    check(s.name + ' pause: Resume visible, panel fits width', pause.state === 'paused' && pause.resumeVisible && pause.overflowX <= 1, { resumeVisible: pause.resumeVisible, overflowX: pause.overflowX, scrollable: pause.scrollable });
    // pause -> restart button actually restarts
    await page.click('#btn-restart');
    await page.waitForTimeout(600);
    const restarted = await page.evaluate(() => ({ state: EV.Game.state, t: EV.Game.run.time, score: EV.Game.run.score, id: EV.Game.run.night.id }));
    check(s.name + ' pause: Restart Night restarts the same night', restarted.state === 'playing' && restarted.id === 4 && restarted.t < 2 && restarted.score === 0, restarted);

    // ---- clear overlay ----
    await page.evaluate(() => EV.Game.finishDebug());
    await page.waitForTimeout(1600);
    const clear = await page.evaluate(() => {
      const scr = document.getElementById('screen-clear'); const n = document.getElementById('btn-next').getBoundingClientRect(); const p = document.querySelector('#screen-clear .panel').getBoundingClientRect();
      return { state: EV.Game.state, overflowX: Math.max(0, scr.scrollWidth - scr.clientWidth), nextVisible: n.top >= 0 && n.bottom <= innerHeight, nextTop: Math.round(n.top), nextBottom: Math.round(n.bottom), panelTop: Math.round(p.top), panelBottom: Math.round(p.bottom), scrollable: scr.scrollHeight - scr.clientHeight, winH: innerHeight };
    });
    check(s.name + ' clear: panel fits width, primary button reachable', clear.state === 'clear' && clear.overflowX <= 1 && (clear.nextVisible || clear.scrollable > 0), clear);
    if (s.name === '320x568' || s.name === '844x390') await page.screenshot({ path: path.join(SHOTS, 'size-' + s.name + '-clear.png') });

    check(s.name + ' console: no errors', logs.length === 0, logs.slice(0, 3));
    await ctx.close();
  }
  const failed = results.filter(r => !r.pass);
  console.log('\nSUMMARY ' + (results.length - failed.length) + '/' + results.length + ' passed' + (failed.length ? ', FAILED: ' + failed.map(f => f.name).join(' | ') : ''));
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error('RESPONSIVE CRASH', e); process.exit(2); });
