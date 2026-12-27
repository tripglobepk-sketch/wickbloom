/* Wickbloom — bot playtest: a simple in-page bot plays real nights (real game logic) to check that every night is winnable.
   Usage: node tests/bot.cjs 1 2 3      (night ids; 0 = endless) */
const { chromium } = require('playwright');
const URL = process.env.EV_URL || 'http://127.0.0.1:3001/index.html';
const ids = process.argv.slice(2).map(Number).filter(n => !isNaN(n));
const TIMEOUT = Number(process.env.EV_BOT_TIMEOUT || 200) * 1000;

const BOT = function () {
  if (window.__bot) clearInterval(window.__bot);
  const g = EV.Game;
  const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  window.__botStats = { flips: 0, blooms: 0, ticks: 0 };
  window.__bot = setInterval(() => {
    const r = g.run;
    if (!r || g.state !== 'playing' || r.ended) return;
    window.__botStats.ticks++;
    if (r.meterReady) { if (g.activateBloom()) window.__botStats.blooms++; }
    const p = r.player;
    let target = null, bestT = 1e9;
    for (const e of r.enemies) {
      if (e.dead || e.type === 'maw') continue;
      let t;
      if (e.type === 'darter') {
        if (e.state === 'move') t = Math.max(0.2, (e.rad - e.stopRad) / e.vApproach) + 0.35;
        else if (e.state === 'pause') t = Math.max(0.02, e.pauseUntil - e.t) + (e.rad - e.coreHit) / e.vDash;
        else t = (e.rad - e.coreHit) / e.vDash;
      } else if (e.speed) t = (e.rad - e.coreHit) / e.speed;
      else t = 5;
      const score = t + Math.max(0, e.rad - g.orbitR) / g.u * 0.22;
      if (score < bestT) { bestT = score; target = e; }
    }
    if (!target) {
      for (const e of r.enemies) if (e.type === 'maw' && !e.dead && e.state === 'orbit') { target = e; break; }
    }
    if (!target) { p.holding = false; return; }
    const wantTuck = target.rad < g.orbitR + target.r * 0.25;
    p.holding = wantTuck;
    const diff = wrap(target.ang - p.a);
    if (Math.abs(diff) > 0.1) {
      const wantDir = diff > 0 ? 1 : -1;
      if (wantDir !== p.dir) { g._debug.flip(r); window.__botStats.flips++; }
    }
  }, 55);
};

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const logs = [];
  page.on('pageerror', e => logs.push('PAGEERROR: ' + e.message));
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(1000);
  await page.evaluate(() => { EV.Save.data.unlocked = 6; EV.Save.data.endless = true; EV.Save.save(); EV.Audio.unlock(); });
  const out = [];
  for (const id of ids) {
    await page.evaluate((id) => {
      if (id === 0) EV.Game.startEndless(); else EV.Game.startNight(id);
    }, id);
    await page.evaluate(BOT);
    const t0 = Date.now();
    let endState = '';
    while (Date.now() - t0 < (id === 0 ? 45000 : TIMEOUT)) {
      await page.waitForTimeout(500);
      const st = await page.evaluate(() => EV.Game.state);
      if (st === 'clear' || st === 'over') { endState = st; break; }
    }
    const info = await page.evaluate(() => {
      const r = EV.Game.run;
      return { state: EV.Game.state, night: r.night.name, endless: r.endless, time: +r.time.toFixed(1), light: r.light, score: r.score, kills: r.kills, maxMult: r.maxMult, wave: r.wave, burst: r.burstCount, bot: window.__botStats };
    });
    if (!endState) { info.state = 'timeout'; await page.screenshot({ path: '/tmp/bot-timeout-' + id + '.png' }); }
    await page.evaluate(() => { if (window.__bot) clearInterval(window.__bot); window.__bot = null; EV.Game.showHub('nights'); });
    await page.waitForTimeout(400);
    info.secs = +((Date.now() - t0) / 1000).toFixed(1);
    out.push(info);
    console.log('BOT ' + JSON.stringify(info));
  }
  console.log('BOT_LOGS ' + JSON.stringify(logs));
  await browser.close();
})().catch(e => { console.error('BOT CRASH', e); process.exit(2); });
