/* Wickbloom — browser smoke test + first screenshots */
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SHOTS = path.join(ROOT, 'docs', 'screenshots');
const URL = process.env.EV_URL || 'http://127.0.0.1:3001/index.html';

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', e => logs.push('PAGEERROR: ' + e.message));

  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: path.join(SHOTS, '01-menu.png') });
  const s0 = await page.evaluate(() => ({
    state: EV.Game.state, audio: EV.Audio.status(),
    fonts: [document.fonts.check('700 40px Cinzel'), document.fonts.check('600 14px Quicksand')],
    canvas: [EV.Game.canvas.width, EV.Game.canvas.height], u: EV.Game.u
  }));
  console.log('MENU', JSON.stringify(s0));

  await page.click('#btn-play');
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SHOTS, '02-nights.png') });
  console.log('NIGHTS', JSON.stringify(await page.evaluate(() => ({ state: EV.Game.state, cards: document.querySelectorAll('.night-card').length, locked: document.querySelectorAll('.night-card.locked').length }))));

  await page.click('.night-card[data-night="1"]');
  await page.waitForTimeout(1400);
  await page.screenshot({ path: path.join(SHOTS, '03-game-start.png') });
  console.log('RUN0', JSON.stringify(await page.evaluate(() => ({ state: EV.Game.state, time: EV.Game.run.time, total: EV.Game.run.total, light: EV.Game.run.light }))));

  await page.waitForTimeout(4200);
  await page.screenshot({ path: path.join(SHOTS, '04-gameplay.png') });
  console.log('RUN1', JSON.stringify(await page.evaluate(() => {
    const r = EV.Game.run;
    return { state: EV.Game.state, time: +r.time.toFixed(2), enemies: r.enemies.length, kills: r.kills, score: r.score, light: r.light, meter: Math.round(r.meter), shots: r.shots, dir: r.player.dir, audio: EV.Audio.status() };
  })));

  // test flip input
  const before = await page.evaluate(() => EV.Game.run.player.dir);
  await page.touchscreen.tap(100, 600);
  await page.waitForTimeout(120);
  const after = await page.evaluate(() => EV.Game.run.player.dir);
  console.log('FLIP', JSON.stringify({ before, after }));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(SHOTS, '05-gameplay2.png') });
  console.log('RUN2', JSON.stringify(await page.evaluate(() => {
    const r = EV.Game.run;
    return { time: +r.time.toFixed(2), enemies: r.enemies.length, kills: r.kills, score: r.score, light: r.light, meter: Math.round(r.meter), combo: r.combo, hint: r.hint };
  })));

  console.log('LOGS', JSON.stringify(logs));
  await browser.close();
})().catch(e => { console.error('TEST FAILED', e); process.exit(1); });
