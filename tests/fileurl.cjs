/* Wickbloom — file:// load test (closest approximation to the Android WebView asset loader) */
const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.join(__dirname, '..', 'docs', 'screenshots');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 393, height: 851 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', e => logs.push('PAGEERROR: ' + e.message));
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(1400);
  const info = await page.evaluate(async () => {
    await document.fonts.ready;
    return {
      state: EV.Game.state,
      fonts: [document.fonts.check('700 40px Cinzel'), document.fonts.check('700 16px Quicksand')],
      bgLoaded: !!(EV.Game.img.menuBg.complete && EV.Game.img.menuBg.naturalWidth > 0),
      storage: (() => { try { localStorage.setItem('__t', '1'); return localStorage.getItem('__t') === '1'; } catch (e) { return 'blocked'; } })(),
      bridge: !!window.EVStore
    };
  });
  console.log('FILE_URL ' + JSON.stringify(info));
  await page.screenshot({ path: path.join(SHOTS, '20-file-url-menu.png') });
  await page.click('#btn-play');
  await page.waitForTimeout(450);
  await page.click('.night-card[data-night="1"]');
  await page.waitForTimeout(6000);
  const g = await page.evaluate(() => {
    const r = EV.Game.run;
    return { state: EV.Game.state, time: +r.time.toFixed(1), shots: r.shots, kills: r.kills, score: r.score, light: r.light, enemies: r.enemies.length };
  });
  console.log('FILE_URL_GAME ' + JSON.stringify(g));
  await page.screenshot({ path: path.join(SHOTS, '21-file-url-game.png') });
  // pause, reload, ensure save written under file://
  await page.click('#btn-pause');
  await page.waitForTimeout(300);
  await page.click('#btn-quit');
  await page.waitForTimeout(300);
  const saved = await page.evaluate(() => { try { return !!localStorage.getItem('wickbloom.save.v1'); } catch (e) { return 'blocked'; } });
  console.log('FILE_URL_SAVED ' + JSON.stringify({ saved, logs }));
  await browser.close();
})().catch(e => { console.error('FILE TEST CRASH', e); process.exit(2); });
