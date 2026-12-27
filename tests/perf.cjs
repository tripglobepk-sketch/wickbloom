/* Wickbloom — frame-rate measurement during a busy Night VI run (headless Chromium, software rendering) */
const { chromium } = require('playwright');
const URL = process.env.EV_URL || 'http://127.0.0.1:3001/index.html';
const BOT = function () {
  window.__bot = setInterval(() => {
    const g = EV.Game, r = g.run; if (!r || g.state !== 'playing' || r.ended) return;
    if (r.meterReady) g.activateBloom();
    const p = r.player, wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
    let target = null, bestT = 1e9;
    for (const e of r.enemies) {
      if (e.dead || e.type === 'maw') continue;
      const t = e.type === 'darter' ? (e.state === 'move' ? Math.max(0.2, (e.rad - e.stopRad) / e.vApproach) + 0.35 : (e.rad - e.coreHit) / (e.vDash || 100)) : ((e.rad - e.coreHit) / (e.speed || 50));
      const sc = t + Math.max(0, e.rad - g.orbitR) / g.u * 0.22;
      if (sc < bestT) { bestT = sc; target = e; }
    }
    if (!target) { for (const e of r.enemies) if (e.type === 'maw' && !e.dead && e.state === 'orbit') { target = e; break; } }
    if (!target) { p.holding = false; return; }
    p.holding = target.rad < g.orbitR + target.r * 0.25;
    const diff = wrap(target.ang - p.a);
    if (Math.abs(diff) > 0.1 && (diff > 0 ? 1 : -1) !== p.dir) g._debug.flip(r);
  }, 55);
};
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  const logs = []; page.on('pageerror', e => logs.push(e.message));
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(900);
  await page.evaluate(() => { EV.Save.data.unlocked = 6; EV.Save.save(); EV.Audio.unlock(); EV.Game.startNight(6); });
  await page.evaluate(BOT);
  await page.evaluate(() => {
    const g = EV.Game;
    window.__spawner = setInterval(() => {
      const r = g.run; if (!r || g.state !== 'playing' || r.ended) return;
      if (r.enemies.length < 26) g._debug.spawnEnemy(r, ['drifter', 'darter', 'weaver', 'shard'][Math.floor(Math.random() * 4)], Math.random() * 6.28, {}, g.u * (1.4 + Math.random() * 1.8));
    }, 240);
  });
  await page.waitForTimeout(2500);
  const perf = await page.evaluate(() => new Promise(resolve => {
    const times = []; let last = performance.now(); const t0 = last;
    function tick(now) {
      times.push(now - last); last = now;
      if (now - t0 < 6000) requestAnimationFrame(tick);
      else {
        times.shift();
        const sorted = times.slice().sort((a, b) => a - b);
        const avg = times.reduce((a, b) => a + b, 0) / times.length;
        const r = EV.Game.run;
        resolve({ fps: +(1000 / avg).toFixed(1), avgMs: +avg.toFixed(2), p50: +sorted[Math.floor(sorted.length * 0.5)].toFixed(2), p95: +sorted[Math.floor(sorted.length * 0.95)].toFixed(2), worstMs: +sorted[sorted.length - 1].toFixed(2), frames: times.length, enemies: r.enemies.length, particles: r.parts.length, light: r.light, score: r.score, state: EV.Game.state });
      }
    }
    requestAnimationFrame(tick);
  }));
  console.log('PERF ' + JSON.stringify(perf));
  console.log('PERF_LOGS ' + JSON.stringify(logs));
  await browser.close();
})().catch(e => { console.error('PERF CRASH', e); process.exit(2); });
