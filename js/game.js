/* Wickbloom — core game: world simulation, rendering, input, flow */
(function () {
  'use strict';
  const EV = window.EV = window.EV || {};
  const TAU = Math.PI * 2;
  const clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  const lerp = function (a, b, t) { return a + (b - a) * t; };
  const rand = function (a, b) { return a + Math.random() * (b - a); };
  const easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  const dist = function (x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); };
  const wrap = function (a) { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

  function rgba(hex, a) {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  const G = EV.Game = {
    canvas: null, ctx: null, w: 0, h: 0, dpr: 1, cx: 0, cy: 0,
    u: 0, orbitR: 0, tuckR: 0, coreR: 0, coreVis: 0, spawnR: 0,
    state: 'boot', hubScreen: 'menu', run: null, t: 0,
    img: {}, sprites: {}, themeSprites: {}, blooms: {}, bgs: {}, bg: null, motes: [],
    last: 0, acc: 0, fps: 60, maxDpr: 2, perfT: 0, perfN: 0
  };

  /* ------------------------------------------------------------ assets */
  function makeGlow(inner, outer, size) {
    size = size || 96;
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, rgba(inner, 1));
    g.addColorStop(0.22, rgba(inner, 0.62));
    g.addColorStop(0.55, rgba(outer, 0.24));
    g.addColorStop(1, rgba(outer, 0));
    x.fillStyle = g; x.fillRect(0, 0, size, size);
    return c;
  }

  function makeBloom(pal) {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d');
    const cx = S / 2, cy = S / 2, R = 196;
    let g = x.createRadialGradient(cx, cy, 10, cx, cy, R * 1.3);
    g.addColorStop(0, rgba(pal.aura, 0.5)); g.addColorStop(0.45, rgba(pal.aura, 0.14)); g.addColorStop(1, rgba(pal.aura, 0));
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    function petal(len, wid, colA, colB, alpha, rot) {
      x.save(); x.translate(cx, cy); x.rotate(rot);
      const grd = x.createLinearGradient(0, 0, 0, -len);
      grd.addColorStop(0, rgba(colB, alpha)); grd.addColorStop(0.5, rgba(colB, alpha)); grd.addColorStop(1, rgba(colA, alpha));
      x.fillStyle = grd;
      x.beginPath(); x.moveTo(0, 0);
      x.bezierCurveTo(wid, -len * 0.22, wid * 0.72, -len * 0.8, 0, -len);
      x.bezierCurveTo(-wid * 0.72, -len * 0.8, -wid, -len * 0.22, 0, 0);
      x.closePath(); x.fill();
      x.strokeStyle = rgba('#ffffff', 0.16); x.lineWidth = 2; x.stroke();
      x.strokeStyle = rgba('#ffffff', 0.2); x.lineWidth = 2.2;
      x.beginPath(); x.moveTo(0, -len * 0.08); x.lineTo(0, -len * 0.86); x.stroke();
      x.restore();
    }
    for (let i = 0; i < 8; i++) petal(R, R * 0.37, pal.petalA, pal.petalB, 0.96, i * TAU / 8 + TAU / 16);
    for (let i = 0; i < 8; i++) petal(R * 0.66, R * 0.31, pal.petalC, '#ffffff', 0.9, i * TAU / 8);
    g = x.createRadialGradient(cx, cy, 0, cx, cy, R * 0.36);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, rgba(pal.petalA, 0.95)); g.addColorStop(1, rgba(pal.aura, 0));
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R * 0.36, 0, TAU); x.fill();
    return c;
  }

  function themeSprites(name) {
    if (G.themeSprites[name]) return G.themeSprites[name];
    const pal = EV.PALETTES[name] || EV.PALETTES.dusk;
    const ts = {
      aura: makeGlow(pal.petalA, pal.aura, 128),
      enemyGlow: makeGlow(pal.enemyGlow, pal.enemyGlow, 96),
      core: makeGlow('#ffffff', pal.accent, 96)
    };
    G.themeSprites[name] = ts;
    return ts;
  }

  function initSprites() {
    G.sprites.white = makeGlow('#ffffff', '#bcd0ff', 64);
    G.sprites.ember = makeGlow('#ffffff', '#ffb347', 96);
  }

  function initMotes() {
    G.motes = [];
    for (let i = 0; i < 34; i++) {
      G.motes.push({
        a: Math.random() * TAU, r: rand(0.95, 5.6), sp: rand(-0.035, 0.035) + 0.012,
        tw: rand(0.4, 1.4), ph: Math.random() * TAU, sz: rand(0.018, 0.055),
        al: rand(0.35, 1), warm: Math.random() < 0.6, amp: rand(0.02, 0.18)
      });
    }
  }

  /* ------------------------------------------------------------ background cache */
  function buildBackground(name) {
    const pal = EV.PALETTES[name] || EV.PALETTES.dusk;
    // cache the backdrop at full device-pixel size so it blits 1:1 every frame
    const s = G.dpr;
    const c = document.createElement('canvas');
    c.width = Math.max(2, Math.round(G.w * s)); c.height = Math.max(2, Math.round(G.h * s));
    const x = c.getContext('2d');
    x.scale(s, s);
    const w = G.w, h = G.h;
    let g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, pal.top); g.addColorStop(0.48, pal.mid); g.addColorStop(1, pal.bot);
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    // fog clouds
    const fog = [
      [0.18, 0.3, 0.7, 0.15], [0.85, 0.62, 0.8, 0.13], [0.5, 0.08, 0.9, 0.1], [0.3, 0.9, 0.8, 0.12]
    ];
    for (let i = 0; i < fog.length; i++) {
      const f = fog[i];
      const fx = f[0] * w, fy = f[1] * h, fr = f[2] * Math.max(w, h) * 0.55;
      const fg = x.createRadialGradient(fx, fy, 0, fx, fy, fr);
      fg.addColorStop(0, rgba(pal.fog, f[3])); fg.addColorStop(1, rgba(pal.fog, 0));
      x.fillStyle = fg; x.fillRect(0, 0, w, h);
    }
    // central aura
    const cg = x.createRadialGradient(G.cx, G.cy, 0, G.cx, G.cy, Math.max(w, h) * 0.52);
    cg.addColorStop(0, rgba(pal.aura, 0.15)); cg.addColorStop(0.4, rgba(pal.aura, 0.05)); cg.addColorStop(1, rgba(pal.aura, 0));
    x.fillStyle = cg; x.fillRect(0, 0, w, h);
    // stars (deterministic-ish with seed from palette name)
    let seed = 0; for (let i = 0; i < name.length; i++) seed += name.charCodeAt(i) * 97;
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    for (let i = 0; i < 150; i++) {
      const sx = rnd() * w, sy = rnd() * h, sr = rnd() * 1.5 + 0.4, sa = rnd() * 0.6 + 0.15;
      x.fillStyle = rgba(pal.star, sa);
      x.beginPath(); x.arc(sx, sy, sr, 0, TAU); x.fill();
      if (rnd() < 0.08) {
        x.strokeStyle = rgba(pal.star, sa * 0.8); x.lineWidth = 1;
        x.beginPath(); x.moveTo(sx - sr * 3.2, sy); x.lineTo(sx + sr * 3.2, sy); x.moveTo(sx, sy - sr * 3.2); x.lineTo(sx, sy + sr * 3.2); x.stroke();
      }
    }
    return c;
  }

  function ensureBg(name) {
    if (G.bg && G.bgKey === name) return G.bg;
    if (!G.bgs[name]) {
      G.bgs = {}; // keep only one cached backdrop (about 5 MB) on mobile
      G.bgs[name] = buildBackground(name);
    }
    G.bg = G.bgs[name]; G.bgKey = name;
    return G.bg;
  }

  function polar(a, r) { return [G.cx + Math.cos(a) * r, G.cy + Math.sin(a) * r]; }

  /* ------------------------------------------------------------ resize */
  G.resize = function () {
    const canvas = G.canvas;
    const w = Math.max(280, window.innerWidth || 360);
    const h = Math.max(380, window.innerHeight || 640);
    G.w = w; G.h = h;
    G.maxDpr = Math.min(window.devicePixelRatio || 1, 2);
    G.dpr = G.maxDpr;
    canvas.width = Math.round(w * G.dpr); canvas.height = Math.round(h * G.dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    const portrait = h >= w;
    G.cx = w / 2; G.cy = h * (portrait ? 0.455 : 0.5);
    G.u = Math.min(w, h) * (portrait ? 0.27 : 0.3);
    G.orbitR = G.u; G.tuckR = G.u * 0.8; G.coreR = G.u * 0.42; G.coreVis = G.u * 0.4;
    const dx = Math.max(G.cx, w - G.cx), dy = Math.max(G.cy, h - G.cy);
    G.spawnR = Math.hypot(dx, dy) + 36;
    G.bgs = {}; G.bg = null;
    if (G.run) {
      const p = G.run.player; p.r = lerp(G.orbitR, G.tuckR, p.tuck);
      for (const e of G.run.enemies) { e.coreHit = G.coreR + e.r * 0.55; }
    }
  };

  /* ------------------------------------------------------------ run setup */
  function makeWaveEvents(night, run) {
    const evs = [];
    const waves = night.waves || [];
    for (let k = 0; k < waves.length; k++) {
      const wv = waves[k];
      const base = Math.random() * TAU;
      for (let i = 0; i < wv.count; i++) {
        let ang;
        if (wv.mode === 'ring') ang = base + (i / wv.count) * TAU;
        else if (wv.mode === 'arc') ang = base + (wv.count === 1 ? 0 : (i / (wv.count - 1) - 0.5) * wv.spread);
        else if (wv.mode === 'opposite') ang = base + (i % 2) * Math.PI + rand(-0.12, 0.12);
        else ang = Math.random() * TAU;
        evs.push({ t: wv.t + i * wv.gap, type: wv.type, ang: ang });
      }
    }
    evs.sort(function (a, b) { return a.t - b.t; });
    return evs;
  }

  function startRun(night) {
    const palName = EV.PALETTES[night.pal] ? night.pal : 'dusk';
    const pal = EV.PALETTES[palName];
    ensureBg(palName);
    themeSprites(palName);
    const sched = night.endless ? [] : makeWaveEvents(night, null);
    const run = {
      night: night, pal: pal, palName: palName, endless: !!night.endless,
      time: 0, score: 0, combo: 0, comboT: 0, mult: 1, maxMult: 1, kills: 0,
      light: 3, lightMax: 3, meter: 0, meterReady: false,
      enemies: [], bolts: [], parts: [], rings: [], pops: [],
      sched: sched, schedI: 0, total: sched.length, spawned: 0,
      player: { a: -Math.PI / 2, dir: 1, tuck: 0, r: G.orbitR, x: 0, y: 0, fireT: 0.35, flipT: 0, trail: [], holding: false, holdT: 0, wasHold: false },
      shake: 0, hitstop: 0, bloomHit: 0, clearT: 0, overT: 0, ended: false, finished: false,
      wave: 0, waveT: 0.8, mawDir: Math.random() < 0.5 ? 1 : -1, bossAlive: null, bossCount: 0,
      hint: '', tuckShown: false, bloomShown: false, shots: 0, burstCount: 0
    };
    const p = run.player; const pos = polar(p.a, p.r); p.x = pos[0]; p.y = pos[1];
    G.run = run;
    G.state = 'playing';
    if (EV.UI && EV.UI.hideHint) EV.UI.hideHint();
    if (EV.UI) EV.UI.syncHud(run, true);
  }

  G.startNight = function (id) {
    const night = EV.NIGHTS.find(function (n) { return n.id === id; });
    if (!night) return;
    EV.Audio.unlock();
    startRun(night);
    EV.Audio.setMode('game');
    if (EV.UI) {
      EV.UI.show('playing');
      EV.UI.banner('NIGHT ' + night.roman + ' · ' + night.name, night.tip, 3600);
    }
  };

  G.startEndless = function () {
    EV.Audio.unlock();
    startRun(EV.ENDLESS);
    EV.Audio.setMode('game');
    if (EV.UI) {
      EV.UI.show('playing');
      EV.UI.banner('ENDLESS NIGHT', EV.ENDLESS.tip, 3200);
    }
  };

  G.pause = function () {
    if (G.state !== 'playing' || !G.run) return;
    G.state = 'paused';
    const p = G.run.player; p.holding = false;
    EV.Audio.setMode('menu');
    EV.Audio.play('ui');
    if (EV.UI) { if (EV.UI.setPauseInfo) EV.UI.setPauseInfo(G.run); EV.UI.show('pause'); }
  };

  G.resume = function () {
    if (G.state !== 'paused' || !G.run) return;
    G.state = 'playing';
    G.last = performance.now();
    EV.Audio.setMode(G.run.bossAlive ? 'boss' : 'game');
    EV.Audio.play('ui');
    if (EV.UI) EV.UI.show('playing');
  };

  G.restart = function () {
    if (!G.run) return;
    const n = G.run.night;
    if (n.endless) G.startEndless(); else G.startNight(n.id);
  };

  G.showHub = function (name) {
    G.run = null;
    G.state = (name === 'menu') ? 'menu' : 'hub';
    G.hubScreen = name;
    EV.Audio.setMode('menu');
    if (EV.UI) { EV.UI.hideHint(); EV.UI.refreshHub(); EV.UI.show(name); }
  };

  G.back = function () {
    if (G.state === 'playing') { G.pause(); return 'ok'; }
    if (G.state === 'paused') { G.resume(); return 'ok'; }
    if (G.state === 'hub') { EV.Audio.play('back'); G.showHub('menu'); return 'ok'; }
    if (G.state === 'clear' || G.state === 'over') { EV.Audio.play('back'); G.showHub('nights'); return 'ok'; }
    if (G.state === 'menu') return 'exit';
    return 'ok';
  };

  /* ------------------------------------------------------------ particles */
  function sparkBurst(run, x, y, o) {
    o = o || {};
    const n = o.n === undefined ? 8 : o.n;
    const cols = o.colors || ['#ffffff'];
    for (let i = 0; i < n; i++) {
      if (run.parts.length > 480) break;
      const a = o.ang !== undefined ? o.ang + rand(-0.5, 0.5) * (o.spread || TAU) : Math.random() * TAU;
      const sp = (o.speed === undefined ? 160 : o.speed) * rand(0.3, 1.15);
      run.parts.push({
        x: x, y: y, vx: Math.cos(a) * sp + (o.vx || 0), vy: Math.sin(a) * sp + (o.vy || 0),
        life: 0, max: (o.life || 0.55) * rand(0.6, 1.35), size: (o.size || G.u * 0.06) * rand(0.55, 1.35),
        color: cols[(Math.random() * cols.length) | 0], drag: o.drag === undefined ? 2.2 : o.drag,
        grav: o.grav || 0, add: o.add !== false, streak: !!o.streak
      });
    }
  }

  function addRing(run, x, y, r0, r1, life, color, width, add) {
    if (run.rings.length > 36) run.rings.shift();
    run.rings.push({ x: x, y: y, r0: r0, r1: r1, life: 0, max: life, color: color, width: width || 2, add: add !== false });
  }

  function addPop(run, x, y, text, color, size) {
    if (run.pops.length > 24) run.pops.shift();
    run.pops.push({ x: x, y: y, vy: -46, life: 0, max: 1.05, text: text, color: color || '#ffffff', size: size || 15 });
  }

  function updateFx(run, dt) {
    for (let i = run.parts.length - 1; i >= 0; i--) {
      const p = run.parts[i];
      p.life += dt;
      if (p.life >= p.max) { run.parts.splice(i, 1); continue; }
      const dr = Math.exp(-p.drag * dt);
      p.vx *= dr; p.vy *= dr; p.vy += p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (let i = run.rings.length - 1; i >= 0; i--) {
      const r = run.rings[i]; r.life += dt; if (r.life >= r.max) run.rings.splice(i, 1);
    }
    for (let i = run.pops.length - 1; i >= 0; i--) {
      const p = run.pops[i]; p.life += dt; if (p.life >= p.max) { run.pops.splice(i, 1); continue; }
      p.y += p.vy * dt; p.vy *= Math.exp(-1.4 * dt);
    }
  }

  /* ------------------------------------------------------------ enemies */
  function spawnEnemy(run, type, ang, opts, originRad) {
    const m = EV.TYPES[type];
    if (!m) return null;
    opts = opts || {};
    const u = G.u;
    const hpMul = opts.hpMul || 1;
    const speedMul = opts.speedMul || 1;
    let r = m.rad * u;
    if (type === 'maw') r *= (1 + (hpMul - 1) * 0.22);
    const rad = originRad !== undefined ? originRad : G.spawnR;
    const hp = (type === 'maw') ? Math.max(8, Math.round(m.hp * hpMul)) : m.hp;
    const e = {
      type: type, ang: ang, rad: rad, r: r, hp: hp, maxHp: hp, hit: 0, t: 0, seed: Math.random() * TAU,
      dead: false, points: m.points, meter: m.meter, spin: Math.random() * TAU, state: 'move',
      speedMul: speedMul, coreHit: G.coreR + r * 0.55, x: 0, y: 0, spawnT: 1.2, born: G.t
    };
    if (type === 'drifter') {
      e.speed = (rad - e.coreHit) / m.travel * speedMul;
    } else if (type === 'darter') {
      e.stopRad = G.orbitR * m.stopAt;
      e.vApproach = Math.max(20, (rad - e.stopRad) / m.approach * speedMul);
      e.vDash = Math.max(40, (e.stopRad - e.coreHit) / m.dash * speedMul);
      e.pauseUntil = 0; e.spinDir = Math.random() < 0.5 ? 1 : -1;
    } else if (type === 'shell' || type === 'weaver' || type === 'shard') {
      e.speed = Math.max(30, (rad - e.coreHit) / m.travel * speedMul);
    } else if (type === 'maw') {
      e.state = 'enter'; e.spawnT = 1.5; e.orbitAt = m.orbitAt; e.swayDir = Math.random() < 0.5 ? 1 : -1;
    }
    const pos = polar(e.ang, e.rad); e.x = pos[0]; e.y = pos[1];
    run.enemies.push(e);
    // spawn flash
    const glow = themeSprites(run.palName).enemyGlow;
    if (type === 'maw') {
      run.bossAlive = e;
      run.bossCount++;
      addRing(run, e.x, e.y, r * 0.5, r * 4.2, 0.7, run.pal.enemy, 3);
      sparkBurst(run, e.x, e.y, { n: 26, colors: [run.pal.enemy, '#ffffff', run.pal.enemyGlow], speed: 240, life: 0.7, size: G.u * 0.07 });
      EV.Audio.play('boss_roar');
      run.shake = Math.max(run.shake, 0.6);
      if (EV.UI) EV.UI.banner('THE MAW', 'Strike the burning eye', 2000);
    } else {
      addRing(run, e.x, e.y, r * 0.4, r * 2.6, 0.35, run.pal.enemy, 1.5);
    }
    return e;
  }

  function spawnMawAdd(run, maw) {
    if (run.enemies.length > 27) return;
    const a = maw.ang + rand(-0.75, 0.75);
    const origin = Math.min(G.spawnR, maw.rad + maw.r * 1.1);
    spawnEnemy(run, 'drifter', a, { speedMul: 0.92 + 0.12 * run.bossCount }, origin);
  }

  function updateEnemies(run, dt) {
    const list = run.enemies;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.dead) continue;
      e.t += dt;
      e.hit = Math.max(0, e.hit - dt);
      const m = EV.TYPES[e.type];
      if (e.type === 'drifter') {
        e.rad -= e.speed * dt;
        e.ang += Math.sin(e.t * 1.6 + e.seed) * 0.28 * dt;
      } else if (e.type === 'darter') {
        if (e.state === 'move') {
          e.rad -= e.vApproach * dt;
          if (e.rad <= e.stopRad) { e.rad = e.stopRad; e.state = 'pause'; e.pauseUntil = e.t + m.pause; }
        } else if (e.state === 'pause') {
          e.ang += e.spinDir * 0.25 * dt;
          if (e.t >= e.pauseUntil) { e.state = 'dash'; addRing(run, e.x, e.y, e.r, e.r * 3, 0.25, run.pal.enemy, 2); }
        } else {
          e.rad -= e.vDash * dt;
        }
      } else if (e.type === 'shell') {
        e.rad -= e.speed * dt; e.spin += dt * 0.7;
      } else if (e.type === 'weaver') {
        e.rad -= e.speed * dt;
        e.ang += m.sway * dt * clamp(1 - e.rad / (G.spawnR * 1.05), 0.15, 1);
      } else if (e.type === 'shard') {
        e.rad -= e.speed * dt;
        e.ang += Math.sin(e.t * 5 + e.seed) * 0.25 * dt;
      } else if (e.type === 'maw') {
        if (e.state === 'enter') {
          e.rad = lerp(e.rad, G.orbitR * e.orbitAt, 1 - Math.exp(-dt * 1.5));
          e.ang += run.mawDir * 0.28 * dt;
          if (e.t > 2.4) e.state = 'orbit';
        } else {
          e.ang += run.mawDir * (0.3 + 0.04 * Math.min(3, run.bossCount)) * dt;
          e.rad = G.orbitR * e.orbitAt + Math.sin(e.t * 1.25) * G.orbitR * 0.17 + Math.sin(e.t * 0.6 + 1) * G.orbitR * 0.1;
          e.spawnT -= dt;
          if (e.spawnT <= 0) {
            e.spawnT = Math.max(1.7, m.spawnEvery - run.bossCount * 0.18);
            spawnMawAdd(run, e);
            addRing(run, e.x, e.y, e.r * 0.7, e.r * 2.2, 0.4, run.pal.enemyGlow, 2);
            if (e.t > 8 && Math.random() < 0.3) {
              for (let k = 0; k < 5; k++) spawnEnemy(run, 'shard', e.ang + k * TAU / 5 + Math.random() * 0.3, { speedMul: 0.9 + 0.1 * run.bossCount }, e.rad + e.r);
            }
          }
        }
      }
      const pos = polar(e.ang, e.rad); e.x = pos[0]; e.y = pos[1];
      if (e.rad <= e.coreHit) {
        e.dead = true;
        hitBloom(run, e);
      }
    }
    let dirty = false;
    for (let i = 0; i < list.length; i++) if (list[i].dead) { dirty = true; break; }
    if (dirty) run.enemies = list.filter(function (e) { return !e.dead; });
  }

  function hitBloom(run, e) {
    run.light = Math.max(0, run.light - 1);
    run.combo = 0; run.comboT = 0; run.mult = 1;
    run.shake = 1.0; run.bloomHit = 0.5; run.hitstop = 0.06;
    const x = G.cx + Math.cos(e.ang) * G.coreVis * 0.6, y = G.cy + Math.sin(e.ang) * G.coreVis * 0.6;
    sparkBurst(run, x, y, { n: 26, colors: ['#ff5d7f', '#ffd0dc', '#ffffff'], speed: 300, life: 0.8, size: G.u * 0.085 });
    addRing(run, G.cx, G.cy, G.coreVis, G.u * 2.6, 0.6, '#ff4d7a', 4);
    addRing(run, x, y, 4, G.u * 0.8, 0.35, '#ffffff', 2);
    EV.Audio.play('hurt');
    if (EV.UI) { EV.UI.flash('radial-gradient(circle at 50% 46%, rgba(255,60,110,0.15), rgba(255,30,80,0.6) 80%)', 0.75); EV.UI.vibrate(50); }
    if (run.light <= 0 && !run.ended) {
      run.ended = true; run.overT = 1.25; run.shake = 1.5;
      EV.Audio.play('lose');
    }
  }

  /* ------------------------------------------------------------ damage */
  function damageEnemy(run, e, dmg) {
    if (e.dead) return;
    e.hp -= dmg; e.hit = 0.12;
    if (e.hp > 0) {
      sparkBurst(run, e.x, e.y, { n: 3, colors: [run.pal.enemy, '#ffffff'], speed: 120, life: 0.3, size: G.u * 0.05 });
      if (e.type === 'maw') {
        run.meter = Math.min(100, run.meter + dmg * 1.3);
        EV.Audio.play('boss_hit');
      } else EV.Audio.play('hit');
      return;
    }
    killEnemy(run, e);
  }

  function killEnemy(run, e) {
    if (e.dead) return;
    e.dead = true;
    run.kills++;
    run.combo++;
    run.comboT = 4.5;
    const mult = 1 + Math.min(9, Math.floor(run.combo / 4));
    run.mult = mult; if (mult > run.maxMult) run.maxMult = mult;
    const pts = e.points * mult;
    run.score += pts;
    if (!e.burst) {
      run.meter = Math.min(100, run.meter + (e.type === 'maw' ? 32 : e.meter));
    }
    if (run.meter >= 100 && !run.meterReady) {
      run.meter = 100; run.meterReady = true;
      EV.Audio.play('bloomReady');
    }
    const big = e.type === 'maw';
    addPop(run, e.x, e.y - e.r * 0.6, '+' + pts, mult >= 4 ? '#ffe9a8' : (mult >= 2 ? '#ffe08a' : '#ffffff'), big ? 30 : (mult >= 4 ? 20 : 15));
    sparkBurst(run, e.x, e.y, {
      n: big ? 90 : (e.type === 'shell' ? 24 : 14),
      colors: [run.pal.enemy, '#ffffff', run.pal.accent, run.pal.enemyGlow],
      speed: big ? 520 : 240, life: big ? 1.1 : 0.55, size: big ? G.u * 0.11 : G.u * 0.07, drag: 1.9
    });
    addRing(run, e.x, e.y, e.r * 0.5, e.r * (big ? 7 : 3.2), big ? 0.8 : 0.35, run.pal.enemy, big ? 5 : 2);
    if (big) {
      run.hitstop = 0.12; run.shake = 1.25;
      if (run.bossAlive === e) run.bossAlive = null;
      if (run.light < run.lightMax) {
        run.light++;
        EV.Audio.play('heal');
        addPop(run, G.cx, G.cy - G.coreVis - 26, '+1 LIGHT', '#8ff5e8', 20);
        addRing(run, G.cx, G.cy, G.coreVis, G.u * 2.4, 0.7, '#8ff5e8', 3);
      }
      if (EV.UI) EV.UI.vibrate(30);
    } else if (e.type === 'shell') {
      const n = EV.TYPES.shell.shards;
      for (let i = 0; i < n; i++) {
        spawnEnemy(run, 'shard', e.ang + (i - (n - 1) / 2) * 0.6, { speedMul: e.speedMul }, Math.max(G.coreR * 1.3, e.rad));
      }
    }
    if (!big) EV.Audio.play('pop');
    EV.Audio.play('combo', run.combo - 1);
  }

  /* ------------------------------------------------------------ player */
  function findTarget(run) {
    const p = run.player; let best = null, bs = 1e9;
    for (let i = 0; i < run.enemies.length; i++) {
      const e = run.enemies[i];
      if (e.dead) continue;
      if (e.rad < p.r - e.r * 0.55 - 2) continue;
      if (e.state === 'enter' && e.t < 0.6) continue;
      let s = dist(p.x, p.y, e.x, e.y) + Math.max(0, e.rad - p.r) * 0.42;
      if (e.type === 'darter') { if (e.state === 'pause') s -= 80; else if (e.state === 'dash') s -= 130; }
      if (e.type === 'shell' && e.rad < G.u * 1.6) s -= 60;
      if (e.type === 'maw') s += 300;
      if (s < bs) { bs = s; best = e; }
    }
    return best;
  }

  function shoot(run, tgt) {
    const p = run.player;
    const ang = Math.atan2(tgt.y - p.y, tgt.x - p.x);
    const sp = G.u * 13.5;
    const ox = p.x + Math.cos(ang) * p.r * 0.3, oy = p.y + Math.sin(ang) * p.r * 0.3;
    run.bolts.push({ x: ox, y: oy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, speed: sp, life: 0, target: tgt, r: Math.max(3.2, G.u * 0.05), dead: false, seed: Math.random() * TAU });
    run.shots++;
    EV.Audio.play('shoot');
    sparkBurst(run, ox, oy, { n: 1, colors: ['#ffe9b0'], speed: 50, life: 0.16, size: G.u * 0.09, add: true });
  }

  function flip(run) {
    const p = run.player;
    if (run.ended) return;
    p.dir *= -1; p.flipT = 0.2;
    EV.Audio.play('flip');
    const back = p.a - p.dir * Math.PI / 2;
    sparkBurst(run, p.x, p.y, { n: 8, colors: [run.pal.accent, '#ffffff', run.pal.orbit], speed: 170, life: 0.35, size: G.u * 0.055, ang: back, spread: 1.5 });
  }

  function updatePlayer(run, dt) {
    const p = run.player;
    if (p.holding) p.holdT += dt; else p.holdT = 0;
    const wantTuck = (p.holding && p.holdT > 0.12) ? 1 : 0;
    p.tuck = clamp(p.tuck + clamp(wantTuck - p.tuck, -dt * 5.5, dt * 5.2), 0, 1);
    if (p.tuck > 0.6 && !run.tuckShown) run.tuckShown = true;
    const e = p.tuck * p.tuck * (3 - 2 * p.tuck);
    p.r = lerp(G.orbitR, G.tuckR, e);
    const omega = lerp(2.1, 1.35, e) * (run.ended ? clamp(run.overT, 0, 1) : 1);
    p.a += p.dir * omega * dt;
    if (p.a > TAU) p.a -= TAU; if (p.a < 0) p.a += TAU;
    const pos = polar(p.a, p.r); p.x = pos[0]; p.y = pos[1];
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 24) p.trail.shift();
    p.flipT = Math.max(0, p.flipT - dt);
    // ambient sparkle from the ember
    if (Math.random() < dt * 26) {
      sparkBurst(run, p.x, p.y, { n: 1, colors: [run.pal.accent, '#fff1c9'], speed: 28, life: 0.55, size: G.u * 0.035, drag: 0.6 });
    }
    // auto fire
    p.fireT -= dt;
    if (p.fireT <= 0 && !run.ended) {
      const tgt = findTarget(run);
      if (tgt) {
        shoot(run, tgt);
        p.fireT = (e > 0.5) ? 0.54 : Math.max(0.205, 0.31 - Math.min(run.combo, 24) * 0.004);
      } else p.fireT = 0.04;
    }
  }

  G.activateBloom = function () {
    const run = G.run;
    if (!run || G.state !== 'playing' || run.ended) return false;
    if (run.meter < 100) { EV.Audio.play('deny'); return false; }
    run.meter = 0; run.meterReady = false; run.bloomShown = true; run.burstCount++;
    run.hitstop = 0.1; run.shake = 1.2;
    const pal = run.pal;
    addRing(run, G.cx, G.cy, G.coreVis, Math.max(G.w, G.h) * 0.85, 0.85, pal.aura, 7);
    addRing(run, G.cx, G.cy, G.coreVis * 0.5, Math.max(G.w, G.h) * 0.6, 0.65, '#ffffff', 3);
    sparkBurst(run, G.cx, G.cy, { n: 70, colors: [pal.aura, '#ffffff', pal.accent, pal.petalC], speed: 620, life: 1.0, size: G.u * 0.085, drag: 1.5 });
    EV.Audio.play('bloom');
    if (EV.UI) { EV.UI.flash('radial-gradient(circle at 50% 46%, rgba(255,240,190,0.5), rgba(255,200,90,0.05) 70%)', 0.5); EV.UI.vibrate(35); }
    const snap = run.enemies.slice();
    for (let i = 0; i < snap.length; i++) {
      const e = snap[i];
      if (e.dead) continue;
      e.burst = true;
      damageEnemy(run, e, 5);
    }
    return true;
  };

  /* ------------------------------------------------------------ endless waves */
  function pushEvents(run, evs) {
    const rest = run.sched.slice(run.schedI).concat(evs).sort(function (a, b) { return a.t - b.t; });
    run.sched = run.sched.slice(0, run.schedI).concat(rest);
    run.total = run.sched.length;
  }

  function endlessWave(run) {
    run.wave++;
    const wv = run.wave;
    const pool = ['drifter'];
    if (wv >= 2) pool.push('darter');
    if (wv >= 3) pool.push('shell');
    if (wv >= 4) pool.push('weaver');
    const speedMul = 1 + Math.min(1.05, (wv - 1) * 0.042);
    const t0 = run.time + 0.3;
    const evs = [];
    const isBoss = (wv % 5 === 0);
    if (isBoss) {
      evs.push({ t: t0 + 0.6, type: 'maw', ang: rand(-0.5, 0.5) + run.player.a + Math.PI, opts: { hpMul: 1 + 0.16 * (wv / 5 - 1) } });
      const n = 3 + Math.floor(wv / 5);
      for (let i = 0; i < n; i++) evs.push({ t: t0 + 1.5 + i * 1.0, type: 'drifter', ang: Math.random() * TAU, opts: { speedMul: speedMul * 0.92 } });
      pushEvents(run, evs);
      run.waveT = 8.5;
    } else {
      const kinds = [pool[(Math.random() * pool.length) | 0]];
      if (wv >= 3 && Math.random() < 0.55) {
        const k2 = pool[(Math.random() * pool.length) | 0];
        if (k2 !== kinds[0]) kinds.push(k2);
      }
      const count = Math.min(11, 3 + Math.floor(wv * 0.75));
      const gap = Math.max(0.55, 0.98 - wv * 0.022);
      let tcur = t0;
      for (let k = 0; k < kinds.length; k++) {
        const per = Math.ceil(count / kinds.length);
        const base = Math.random() * TAU;
        const mode = Math.random() < 0.5 ? 'ring' : 'scatter';
        for (let i = 0; i < per; i++) {
          const ang = mode === 'ring' ? base + (i / per) * TAU : Math.random() * TAU;
          evs.push({ t: tcur + i * gap, type: kinds[k], ang: ang, opts: { speedMul: speedMul } });
        }
        tcur += per * gap + 0.6;
      }
      pushEvents(run, evs);
      run.waveT = Math.max(2.6, 5.4 - wv * 0.07);
    }
  }

  /* ------------------------------------------------------------ update */
  function updateHints(run) {
    let text = '';
    if (run.night.tutorial) {
      if (run.time > 0.8 && run.time < 7 && run.kills < 2) text = 'Tap anywhere to flip your orbit';
      else if (run.kills >= 2 && run.kills < 5 && run.time < 20) text = 'Ember fires at the nearest Gloam outside your orbit';
      else if (!run.tuckShown && run.time > 14 && run.time < 30) text = 'Hold to tuck inside and hit Gloams that slip past';
      else if (run.meterReady && !run.bloomShown) text = 'BLOOM is charged — tap the Bloom button';
      else if (run.tuckShown && run.bloomShown && run.kills < 16) text = run.light < run.lightMax ? 'The Gloam is draining the Bloom — keep it back!' : 'Protect all three lights of the Bloom';
    } else if (run.meterReady && !run.bloomShown) {
      text = 'BLOOM is charged — tap the Bloom button';
    }
    if (text !== run.hint) {
      run.hint = text;
      if (EV.UI) { if (text) EV.UI.hint(text); else EV.UI.hideHint(); }
    }
  }

  function updateRun(run, dt) {
    run.time += dt;
    if (run.ended) {
      run.overT -= dt;
      updateFx(run, dt);
      run.shake = Math.max(0, run.shake - dt * 2.2);
      run.bloomHit = Math.max(0, run.bloomHit - dt);
      if (run.overT <= 0 && !run.finished) finishOver(run);
      return;
    }
    // spawn schedule
    while (run.schedI < run.sched.length && run.sched[run.schedI].t <= run.time) {
      const ev = run.sched[run.schedI++];
      spawnEnemy(run, ev.type, ev.ang, ev.opts);
      run.spawned++;
    }
    if (run.endless) {
      run.waveT -= dt;
      if (run.waveT <= 0) endlessWave(run);
    }
    updatePlayer(run, dt);
    updateBolts(run, dt);
    updateEnemies(run, dt);
    updateFx(run, dt);
    if (run.comboT > 0) {
      run.comboT -= dt;
      if (run.comboT <= 0) { run.combo = 0; run.mult = 1; }
    }
    run.shake = Math.max(0, run.shake - dt * 2.2);
    run.bloomHit = Math.max(0, run.bloomHit - dt);
    if (run.meter >= 100 && !run.meterReady) {
      run.meter = 100; run.meterReady = true;
      EV.Audio.play('bloomReady');
    }
    // music intensity
    if (run.bossAlive) EV.Audio.setMode('boss'); else EV.Audio.setMode('game');
    updateHints(run);
    // clear condition
    if (!run.endless) {
      if (run.schedI >= run.sched.length && run.enemies.length === 0) {
        run.clearT += dt;
        if (run.clearT > 0.55 && !run.finished) finishNight(run);
      } else run.clearT = 0;
    }
  }

  function updateBolts(run, dt) {
    const list = run.bolts; const enemies = run.enemies;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (b.dead) continue;
      b.life += dt;
      if (b.target && b.target.dead) b.target = null;
      if (b.target) {
        const desired = Math.atan2(b.target.y - b.y, b.target.x - b.x);
        const cur = Math.atan2(b.vy, b.vx);
        const diff = wrap(desired - cur);
        const turn = 4.2 * dt;
        const na = cur + clamp(diff, -turn, turn);
        b.vx = Math.cos(na) * b.speed; b.vy = Math.sin(na) * b.speed;
      }
      b.x += b.vx * dt; b.y += b.vy * dt;
      // hit test
      for (let k = 0; k < enemies.length; k++) {
        const e = enemies[k];
        if (e.dead) continue;
        if (e.type === 'maw' && e.state === 'enter' && e.t < 0.5) continue;
        const rr = e.r * 0.95 + b.r;
        const dx = e.x - b.x, dy = e.y - b.y;
        if (dx * dx + dy * dy <= rr * rr) {
          b.dead = true;
          damageEnemy(run, e, 1);
          sparkBurst(run, b.x, b.y, { n: 3, colors: ['#ffffff', run.pal.accent], speed: 110, life: 0.22, size: G.u * 0.04 });
          break;
        }
      }
      if (b.life > 1.25 || b.x < -90 || b.y < -90 || b.x > G.w + 90 || b.y > G.h + 90) b.dead = true;
    }
    let dirty = false;
    for (let i = 0; i < list.length; i++) if (list[i].dead) { dirty = true; break; }
    if (dirty) run.bolts = list.filter(function (b) { return !b.dead; });
  }

  /* ------------------------------------------------------------ finish states */
  function finishNight(run) {
    run.finished = true;
    const bonus = 1000 + run.light * 500;
    const total = run.score + bonus;
    const rec = EV.Save.recordNight(run.night.id, total, run.light, run.lightMax);
    const data = { night: run.night, run: run, total: total, bonus: bonus, lightBonus: run.light * 500, rec: rec };
    G.state = 'clear';
    EV.Audio.setMode('menu');
    EV.Audio.play('win');
    // celebratory particles
    const pal = run.pal;
    sparkBurst(run, G.cx, G.cy, { n: 80, colors: [pal.aura, '#ffffff', pal.accent, pal.petalC, pal.petalA], speed: 560, life: 1.4, size: G.u * 0.08, drag: 1.4 });
    addRing(run, G.cx, G.cy, G.coreVis, Math.max(G.w, G.h) * 0.8, 1.0, pal.aura, 6);
    if (EV.UI) { EV.UI.vibrate(40); EV.UI.show('clear', data); }
  }

  function finishOver(run) {
    run.finished = true;
    // clear the field
    for (let i = 0; i < run.enemies.length; i++) {
      const e = run.enemies[i];
      sparkBurst(run, e.x, e.y, { n: 6, colors: [run.pal.enemy, '#ffffff'], speed: 180, life: 0.7, size: G.u * 0.06 });
    }
    run.enemies = []; run.bolts = [];
    run.bloomHit = 0.6;
    sparkBurst(run, G.cx, G.cy, { n: 60, colors: ['#ff4d7a', '#ffd0dc', '#ffffff', '#2a1240'], speed: 420, life: 1.3, size: G.u * 0.09, drag: 1.5 });
    addRing(run, G.cx, G.cy, G.coreVis, Math.max(G.w, G.h) * 0.7, 0.9, '#ff5d7f', 5);
    const rec = run.endless ? EV.Save.recordEndless(run.score) : EV.Save.recordDefeat(run.night.id, run.score);
    G.state = 'over';
    EV.Audio.setMode('menu');
    if (EV.UI) EV.UI.show('over', { night: run.night, run: run, rec: rec });
  }

  G.finishDebug = function () { if (G.run && G.state === 'playing') { if (G.run.endless) { G.run.light = 0; G.run.ended = true; G.run.overT = 0.05; } else { G.run.schedI = G.run.sched.length; for (const e of G.run.enemies) e.dead = true; G.run.enemies = []; G.run.clearT = 5; } } };

  /* ------------------------------------------------------------ drawing helpers */
  function drawMotes(ctx, pal, alphaMul) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < G.motes.length; i++) {
      const m = G.motes[i];
      const a = m.a + G.t * m.sp;
      const r = m.r + Math.sin(G.t * m.tw + m.ph) * m.amp;
      const x = G.cx + Math.cos(a) * r * G.u, y = G.cy + Math.sin(a) * r * G.u;
      const tw = 0.5 + 0.5 * Math.sin(G.t * m.tw * 1.7 + m.ph * 2);
      ctx.globalAlpha = (0.1 + 0.28 * tw) * alphaMul * m.al;
      const s = m.sz * G.u * 2.2;
      const spr = m.warm ? G.sprites.ember : G.sprites.white;
      ctx.drawImage(spr, x - s, y - s, s * 2, s * 2);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  function drawMenuScene(ctx) {
    const w = G.w, h = G.h;
    const img = G.img.menuBg;
    if (img && img.complete && img.naturalWidth) {
      const zoom = 1.06 + 0.022 * Math.sin(G.t * 0.32);
      const sc = Math.max(w / img.naturalWidth, h / img.naturalHeight) * zoom;
      const dw = img.naturalWidth * sc, dh = img.naturalHeight * sc;
      const dx = (w - dw) / 2 + Math.sin(G.t * 0.21) * w * 0.008;
      const dy = (h - dh) / 2 - Math.cos(G.t * 0.17) * h * 0.006;
      ctx.fillStyle = '#070a24'; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, dx, dy, dw, dh);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#070a24'); g.addColorStop(0.5, '#1d1a5e'); g.addColorStop(1, '#0a0820');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    let g = ctx.createLinearGradient(0, 0, 0, Math.max(180, h * 0.3));
    g.addColorStop(0, 'rgba(5,4,22,0.88)'); g.addColorStop(0.55, 'rgba(5,4,22,0.45)'); g.addColorStop(1, 'rgba(5,4,22,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, Math.max(180, h * 0.3));
    g = ctx.createLinearGradient(0, h * 0.5, 0, h);
    g.addColorStop(0, 'rgba(5,4,22,0)'); g.addColorStop(0.45, 'rgba(5,4,22,0.72)'); g.addColorStop(1, 'rgba(4,3,16,0.96)');
    ctx.fillStyle = g; ctx.fillRect(0, h * 0.5, w, h * 0.5);
    // wide screens: dim the over-zoomed art towards both edges so the logo and buttons stay readable
    if (w > h * 1.25) {
      const hg = ctx.createLinearGradient(0, 0, w, 0);
      hg.addColorStop(0, 'rgba(5,4,22,0.9)'); hg.addColorStop(0.36, 'rgba(5,4,22,0.44)');
      hg.addColorStop(0.64, 'rgba(5,4,22,0.44)'); hg.addColorStop(1, 'rgba(5,4,22,0.88)');
      ctx.fillStyle = hg; ctx.fillRect(0, 0, w, h);
    }
    // soft vignette at the sides
    const vg = ctx.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.35, w / 2, h * 0.5, Math.max(w, h) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(3,2,14,0.55)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
    // floating embers in front of the art
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const s = i * 12.9898 + 4.1;
      const speed = 0.25 + (i % 5) * 0.08;
      const px = ((Math.sin(s) * 0.5 + 0.5) * w + Math.sin(G.t * speed + i) * 26 + w) % w;
      const py = ((h - ((G.t * (16 + (i % 7) * 5) + i * 97) % (h + 80))) + Math.sin(G.t * 0.8 + i) * 14);
      const tw = 0.5 + 0.5 * Math.sin(G.t * (1.2 + (i % 3) * 0.4) + i * 1.7);
      const sz = (2 + (i % 4) * 1.6) * (w / 390) * (0.8 + tw * 0.5);
      ctx.globalAlpha = (0.14 + 0.4 * tw) * 0.8;
      ctx.drawImage(G.sprites.ember, px - sz * 2, py - sz * 2, sz * 4, sz * 4);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  const idleState = { pal: EV.PALETTES.dusk, palName: 'dusk', light: 3, lightMax: 3, bloomHit: 0, player: { a: -1.3, dir: 1, tuck: 0, r: 0, x: 0, y: 0, flipT: 0, trail: [], flipIn: 2.4 } };

  function drawHubScene(ctx, dt) {
    const palName = 'dusk';
    const pal = EV.PALETTES[palName];
    const ts = themeSprites(palName);
    if (!G.bg || G.bgKey !== palName) ensureBg(palName);
    ctx.drawImage(G.bg, 0, 0, G.w, G.h);
    drawMotes(ctx, pal, 0.8);
    drawBloomCore(ctx, palName, pal, 3, 3, 0, G.cx, G.cy);
    // idle ember orbit
    const p = idleState.player;
    p.r = G.orbitR;
    p.a += 0.85 * dt;
    const pos = polar(p.a, p.r); p.x = pos[0]; p.y = pos[1];
    p.trail.push({ x: p.x, y: p.y }); if (p.trail.length > 18) p.trail.shift();
    drawPlayerRig(ctx, pal, p, 1);
    // dim for readable panels
    ctx.fillStyle = 'rgba(5,4,22,0.42)'; ctx.fillRect(0, 0, G.w, G.h);
    // top & bottom fades
    let g = ctx.createLinearGradient(0, 0, 0, 120);
    g.addColorStop(0, 'rgba(5,4,22,0.7)'); g.addColorStop(1, 'rgba(5,4,22,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, G.w, 120);
    g = ctx.createLinearGradient(0, G.h - 140, 0, G.h);
    g.addColorStop(0, 'rgba(5,4,22,0)'); g.addColorStop(1, 'rgba(5,4,22,0.8)');
    ctx.fillStyle = g; ctx.fillRect(0, G.h - 140, G.w, 140);
  }

  function drawBloomCore(ctx, palName, pal, light, lightMax, hit, bx, by) {
    const ts = themeSprites(palName);
    const key = palName;
    const spr = G.blooms[key] || (G.blooms[key] = makeBloom(pal));
    const F = G.coreVis * 1.34;
    const alive = light / lightMax;
    let x = bx, y = by;
    if (hit > 0) { x += Math.sin(G.t * 70) * 7 * (hit / 0.5); y += Math.cos(G.t * 53) * 5 * (hit / 0.5); }
    // aura
    const as = G.u * (5.0 + 0.28 * Math.sin(G.t * 1.6));
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.34 * (0.35 + 0.65 * alive);
    ctx.drawImage(ts.aura, x - as / 2, y - as / 2, as, as);
    // heartbeat ripples
    for (let k = 0; k < 2; k++) {
      const ph = ((G.t * 0.5 + k * 0.5) % 1);
      const rr = F * 1.1 + ph * G.u * 1.9;
      ctx.globalAlpha = (1 - ph) * 0.22 * (0.3 + 0.7 * alive);
      ctx.strokeStyle = pal.aura; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(bx, by, rr, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    // flower sprite
    const beat = 1 + 0.03 * Math.sin(G.t * (light === 1 ? 5.2 : 2.1));
    const ds = F * (512 / 196) * beat * lerp(0.9, 1, alive);
    ctx.save(); ctx.translate(x, y); ctx.rotate(G.t * 0.05 + Math.sin(G.t * 0.13) * 0.12);
    ctx.globalAlpha = lerp(0.68, 1, alive);
    ctx.drawImage(spr, -ds / 2, -ds / 2, ds, ds);
    ctx.restore(); ctx.globalAlpha = 1;
    if (hit > 0) {
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(0.55, hit) * 0.8;
      ctx.drawImage(ts.enemyGlow, x - F * 1.8, y - F * 1.8, F * 3.6, F * 3.6);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
  }

  function drawOrbits(ctx, pal) {
    ctx.save(); ctx.translate(G.cx, G.cy);
    ctx.rotate(G.t * 0.1);
    ctx.strokeStyle = rgba(pal.orbit, 0.22); ctx.lineWidth = 1.2; ctx.setLineDash([3, 9]);
    ctx.beginPath(); ctx.arc(0, 0, G.orbitR, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.rotate(-G.t * 0.3);
    ctx.strokeStyle = rgba(pal.orbit, 0.12); ctx.lineWidth = 1; ctx.setLineDash([2, 7]);
    ctx.beginPath(); ctx.arc(0, 0, G.tuckR, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawPlayerRig(ctx, pal, p, visibility) {
    const pr = Math.max(5, G.u * 0.085) * lerp(1, 0.82, p.tuck);
    const dim = lerp(1, 0.66, p.tuck) * visibility;
    ctx.globalCompositeOperation = 'lighter';
    const n = p.trail.length;
    if (n > 1) {
      // smooth comet tail: three additive passes, wide & faint to thin & bright
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const bw = pr * 1.05;
      for (let pass = 0; pass < 3; pass++) {
        ctx.beginPath();
        ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let i = 1; i < n; i++) ctx.lineTo(p.trail[i].x, p.trail[i].y);
        ctx.strokeStyle = pass === 2 ? '#fff1cf' : pal.accent;
        ctx.globalAlpha = (pass === 0 ? 0.09 : pass === 1 ? 0.15 : 0.5) * dim;
        ctx.lineWidth = bw * (pass === 0 ? 2.9 : pass === 1 ? 1.5 : 0.5);
        ctx.stroke();
      }
      // soft halo near the head
      for (let k = Math.max(0, n - 5); k < n; k++) {
        const pt = p.trail[k]; const s = pr * (1.8 + (k - (n - 5)) * 0.42);
        ctx.globalAlpha = 0.09 * dim;
        ctx.drawImage(G.sprites.ember, pt.x - s, pt.y - s, s * 2, s * 2);
      }
      ctx.lineCap = 'butt';
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (p.flipT > 0) {
      const k = 1 - p.flipT / 0.2;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - k) * 0.85 * dim;
      ctx.strokeStyle = pal.orbit; ctx.lineWidth = 2.5 * (1 - k) + 0.6;
      ctx.beginPath(); ctx.arc(p.x, p.y, pr * 1.5 + k * G.u * 0.5, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    const gs = pr * (7 + 2.2 * Math.sin(G.t * 6 + p.a * 3));
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.7 * dim;
    ctx.drawImage(G.sprites.ember, p.x - gs / 2, p.y - gs / 2, gs, gs);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#fff6dd';
    ctx.beginPath(); ctx.arc(p.x, p.y, pr * 0.62, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(pal.accent, 0.95);
    ctx.beginPath(); ctx.arc(p.x, p.y, pr * 0.34, 0, TAU); ctx.fill();
    // sparkle cross
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(G.t * 2.2 * p.dir + 0.6);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,240,200,' + (0.5 * dim) + ')'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-pr * 1.9, 0); ctx.lineTo(pr * 1.9, 0); ctx.moveTo(0, -pr * 1.9); ctx.lineTo(0, pr * 1.9); ctx.stroke();
    ctx.restore(); ctx.globalCompositeOperation = 'source-over';
  }

  function drawEnemies(ctx, run) {
    const pal = run.pal; const ts = themeSprites(run.palName);
    for (let i = 0; i < run.enemies.length; i++) {
      const e = run.enemies[i];
      const r = e.r;
      const toCenter = Math.atan2(G.cy - e.y, G.cx - e.x);
      const flash = e.hit > 0;
      // glow
      const gs = r * (e.type === 'maw' ? 6.5 : 5.2);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = e.type === 'maw' ? 0.6 : 0.45;
      ctx.drawImage(ts.enemyGlow, e.x - gs / 2, e.y - gs / 2, gs, gs);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

      if (e.type === 'maw') {
        ctx.save(); ctx.translate(e.x, e.y);
        // outer tentacle arcs
        ctx.rotate(G.t * 0.5);
        ctx.strokeStyle = rgba(pal.enemy, 0.85); ctx.lineWidth = Math.max(2.5, r * 0.11); ctx.lineCap = 'round';
        for (let k = 0; k < 6; k++) {
          ctx.beginPath(); ctx.arc(0, 0, r * 1.36, k * TAU / 6 + 0.12, k * TAU / 6 + 0.72); ctx.stroke();
        }
        ctx.rotate(-G.t * 1.1);
        // jagged body
        const pts = 12;
        ctx.beginPath();
        for (let k = 0; k < pts; k++) {
          const a = k * TAU / pts; const rr = (k % 2 === 0) ? r : r * 0.76;
          const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = flash ? '#ffffff' : '#1b0a24'; ctx.fill();
        ctx.strokeStyle = flash ? '#ffffff' : pal.enemy; ctx.lineWidth = Math.max(2.5, r * 0.1); ctx.stroke();
        // eye
        ctx.rotate(G.t * 1.1 - G.t * 0.5);
        const look = Math.atan2(run.player.y - e.y, run.player.x - e.x);
        ctx.fillStyle = '#ffe7cf';
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.52, r * 0.38, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = flash ? '#ff3366' : '#2a0a1c';
        ctx.beginPath(); ctx.ellipse(Math.cos(look) * r * 0.16, Math.sin(look) * r * 0.16, r * 0.17, r * 0.34, look + Math.PI / 2, 0, TAU); ctx.fill();
        ctx.fillStyle = rgba(pal.enemy, 0.9);
        ctx.beginPath(); ctx.arc(Math.cos(look) * r * 0.2, Math.sin(look) * r * 0.2, r * 0.06, 0, TAU); ctx.fill();
        ctx.restore();
        // hp bar
        const bw = r * 2.4, bh = Math.max(4, r * 0.13), bx = e.x - bw / 2, by = e.y - r * 1.85;
        ctx.fillStyle = 'rgba(10,6,24,0.75)'; roundRect(ctx, bx, by, bw, bh, bh / 2); ctx.fill();
        ctx.fillStyle = pal.enemy; roundRect(ctx, bx, by, bw * clamp(e.hp / e.maxHp, 0, 1), bh, bh / 2); ctx.fill();
        continue;
      }

      if (e.type === 'darter' && e.state === 'pause') {
        // telegraph line to the Bloom
        const pulse = 0.35 + 0.45 * Math.abs(Math.sin(e.t * 16));
        ctx.save();
        ctx.strokeStyle = rgba(pal.enemy, pulse); ctx.lineWidth = 2; ctx.setLineDash([6, 7]); ctx.lineDashOffset = -e.t * 60;
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(G.cx, G.cy); ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = rgba('#ffffff', 0.5 + 0.3 * pulse); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(e.x, e.y, r * (1.7 + 0.3 * pulse), 0, TAU); ctx.stroke();
        ctx.restore();
      }

      ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(toCenter + Math.PI / 2);
      const body = flash ? '#ffffff' : '#1c0d2e';
      const rim = flash ? '#ffffff' : pal.enemy;
      ctx.lineWidth = Math.max(1.6, r * 0.15);
      if (e.type === 'drifter') {
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.22);
        ctx.bezierCurveTo(r * 0.95, -r * 0.55, r * 0.95, r * 0.45, 0, r * 0.95);
        ctx.bezierCurveTo(-r * 0.95, r * 0.45, -r * 0.95, -r * 0.55, 0, -r * 1.22);
        ctx.closePath(); ctx.fillStyle = body; ctx.fill(); ctx.strokeStyle = rim; ctx.stroke();
        ctx.fillStyle = rgba(pal.enemy, flash ? 1 : 0.85);
        ctx.beginPath(); ctx.arc(0, -r * 0.28, r * 0.2, 0, TAU); ctx.fill();
      } else if (e.type === 'darter') {
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.55); ctx.lineTo(r * 0.9, r * 0.95); ctx.lineTo(0, r * 0.38); ctx.lineTo(-r * 0.9, r * 0.95);
        ctx.closePath(); ctx.fillStyle = body; ctx.fill(); ctx.strokeStyle = rim; ctx.stroke();
        ctx.fillStyle = rgba('#ffe7cf', flash ? 1 : 0.9);
        ctx.beginPath(); ctx.arc(0, -r * 0.3, r * 0.17, 0, TAU); ctx.fill();
      } else if (e.type === 'shell') {
        const rot = e.spin - (toCenter + Math.PI / 2);
        ctx.rotate(rot);
        hexPath(ctx, 0, 0, r, 6);
        ctx.fillStyle = flash ? '#ffffff' : '#22103a'; ctx.fill(); ctx.strokeStyle = rim; ctx.stroke();
        hexPath(ctx, 0, 0, r * 0.58, 6);
        ctx.strokeStyle = rgba(pal.enemy, 0.75); ctx.lineWidth = Math.max(1.2, r * 0.09); ctx.stroke();
        ctx.fillStyle = rgba(pal.accent, flash ? 1 : 0.9);
        ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, TAU); ctx.fill();
        ctx.rotate(-rot);
        // hp ring
        ctx.rotate(-(toCenter + Math.PI / 2));
        ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, r * 1.36, 0, TAU); ctx.stroke();
        ctx.strokeStyle = pal.accent; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, r * 1.36, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(e.hp / e.maxHp, 0, 1)); ctx.stroke();
        ctx.lineCap = 'butt';
      } else if (e.type === 'weaver') {
        // ribbon tail behind (pointing away from center)
        ctx.beginPath();
        ctx.moveTo(0, r * 0.6);
        ctx.quadraticCurveTo(Math.sin(e.t * 6 + e.seed) * r * 1.1, r * 1.7, Math.sin(e.t * 6 + e.seed + 1.2) * r * 1.5, r * 2.7);
        ctx.strokeStyle = rgba(pal.enemy, 0.55); ctx.lineWidth = Math.max(1.6, r * 0.16); ctx.lineCap = 'round';
        ctx.stroke(); ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.4); ctx.lineTo(r * 0.85, 0); ctx.lineTo(0, r * 1.4); ctx.lineTo(-r * 0.85, 0);
        ctx.closePath(); ctx.fillStyle = body; ctx.fill(); ctx.strokeStyle = rim; ctx.stroke();
        ctx.strokeStyle = rgba(pal.accent, flash ? 1 : 0.8); ctx.lineWidth = Math.max(1.2, r * 0.09);
        ctx.beginPath(); ctx.arc(0, 0, r * 0.38, e.t * 4, e.t * 4 + 4.2); ctx.stroke();
        ctx.fillStyle = rgba(pal.accent, 0.95);
        ctx.beginPath(); ctx.arc(0, 0, r * 0.15, 0, TAU); ctx.fill();
      } else if (e.type === 'shard') {
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.6); ctx.lineTo(r * 0.95, r * 0.9); ctx.lineTo(0, r * 0.35); ctx.lineTo(-r * 0.95, r * 0.9);
        ctx.closePath(); ctx.fillStyle = flash ? '#ffffff' : '#2a1038'; ctx.fill(); ctx.strokeStyle = rim; ctx.lineWidth = Math.max(1.3, r * 0.22); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function hexPath(ctx, x, y, r, n) {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function roundRect(ctx, x, y, w, h, r) {
    if (w < 0.5) w = 0.5;
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBolts(ctx, run) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < run.bolts.length; i++) {
      const b = run.bolts[i];
      const a = Math.atan2(b.vy, b.vx);
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(a);
      const len = b.r * 4.2, wid = b.r * 1.5;
      ctx.globalAlpha = 0.85;
      ctx.drawImage(G.sprites.ember, -len * 1.2, -len * 0.9, len * 2.4, len * 1.8);
      ctx.fillStyle = '#fff3d0';
      ctx.beginPath(); ctx.ellipse(0, 0, len * 0.9, wid * 0.55, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  function drawFx(ctx, run) {
    // rings
    for (let i = 0; i < run.rings.length; i++) {
      const r = run.rings[i];
      const t = clamp(r.life / r.max, 0, 1);
      const rad = lerp(r.r0, r.r1, easeOut(t));
      ctx.globalCompositeOperation = r.add ? 'lighter' : 'source-over';
      ctx.globalAlpha = (1 - t) * (r.add ? 0.9 : 0.8);
      ctx.strokeStyle = r.color; ctx.lineWidth = Math.max(0.6, r.width * (1 - t * 0.7));
      ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    // particles
    for (let i = 0; i < run.parts.length; i++) {
      const p = run.parts[i];
      const t = clamp(p.life / p.max, 0, 1);
      ctx.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
      ctx.globalAlpha = (1 - t) * (p.add ? 0.95 : 0.9);
      ctx.fillStyle = p.color;
      const sz = p.size * (1 - t * 0.55);
      if (p.streak) {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.beginPath(); ctx.ellipse(0, 0, sz * 2.4, sz * 0.55, 0, 0, TAU); ctx.fill(); ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.4, sz), 0, TAU); ctx.fill();
      }
      if (sz > G.u * 0.075) {
        ctx.globalAlpha = (1 - t) * 0.35 * (p.add ? 1 : 0);
        if (p.add) { ctx.drawImage(G.sprites.white, p.x - sz * 3, p.y - sz * 3, sz * 6, sz * 6); }
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    // popups
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < run.pops.length; i++) {
      const p = run.pops[i];
      const t = clamp(p.life / p.max, 0, 1);
      const k = t < 0.15 ? t / 0.15 : 1;
      ctx.globalAlpha = (1 - Math.pow(t, 3)) * k;
      ctx.font = '700 ' + Math.round(p.size * (0.8 + 0.35 * k)) + 'px Quicksand, system-ui, sans-serif';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,6,26,0.75)';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1; ctx.textBaseline = 'alphabetic';
  }

  function drawWorld(ctx, run) {
    const pal = run.pal;
    if (!G.bg || G.bgKey !== run.palName) ensureBg(run.palName);
    const sh = run.shake;
    const ox = sh > 0.001 ? (Math.random() * 2 - 1) * sh * sh * 11 : 0;
    const oy = sh > 0.001 ? (Math.random() * 2 - 1) * sh * sh * 11 : 0;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.drawImage(G.bg, 0, 0, G.w, G.h);
    drawMotes(ctx, pal, 1);
    drawBloomCore(ctx, run.palName, pal, run.light, run.lightMax, run.bloomHit, G.cx, G.cy);
    drawOrbits(ctx, pal);
    drawEnemies(ctx, run);
    drawBolts(ctx, run);
    drawPlayerRig(ctx, pal, run.player, run.ended ? clamp(run.overT, 0.25, 1) : 1);
    drawFx(ctx, run);
    ctx.restore();
  }

  function render(dt) {
    const ctx = G.ctx;
    if (!ctx) return;
    ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    if (G.state === 'menu' || G.state === 'boot') { drawMenuScene(ctx); return; }
    if (G.state === 'hub') { drawHubScene(ctx, dt); return; }
    if (G.run) drawWorld(ctx, G.run);
    else drawHubScene(ctx, dt);
  }

  /* ------------------------------------------------------------ main loop */
  function frame(now) {
    if (!G.last) G.last = now;
    let dt = (now - G.last) / 1000;
    G.last = now;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    G.t += dt;
    const run = G.run;
    // adaptive resolution: on slow devices, render fewer pixels instead of dropping frames
    if (G.state === 'playing' && !document.hidden) {
      G.perfT += dt; G.perfN++;
      if (G.perfT >= 2.5) {
        const fps = G.perfN / G.perfT;
        G.fps = fps; G.perfT = 0; G.perfN = 0;
        if (fps < 45 && G.dpr > 1.05) {
          G.dpr = Math.max(1, G.dpr - 0.25);
          G.canvas.width = Math.round(G.w * G.dpr);
          G.canvas.height = Math.round(G.h * G.dpr);
          G.bgs = {}; G.bg = null;
        }
      }
    } else { G.perfT = 0; G.perfN = 0; }
    if (G.state === 'playing' && run) {
      let sim = dt;
      if (run.hitstop > 0) { run.hitstop -= dt; sim = dt * 0.1; }
      const steps = Math.max(1, Math.ceil(sim / 0.0125));
      for (let i = 0; i < steps; i++) updateRun(run, sim / steps);
      if (EV.UI && EV.UI.syncHud) EV.UI.syncHud(run, false);
    } else if ((G.state === 'clear' || G.state === 'over') && run) {
      updateFx(run, dt);
      run.shake = Math.max(0, run.shake - dt * 2.2);
      run.bloomHit = Math.max(0, run.bloomHit - dt * 0.6);
      // slow ember drift
      const p = run.player;
      p.trail.push({ x: p.x, y: p.y }); if (p.trail.length > 18) p.trail.shift();
      if (EV.UI && EV.UI.syncHud) { /* HUD hidden */ }
    } else if (G.state === 'paused' && run) {
      // frozen
    }
    render(dt);
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------ input */
  function setupInput() {
    const canvas = G.canvas;
    const pointers = new Set();
    canvas.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      if (G.state !== 'playing' || !G.run || G.run.ended) return;
      pointers.add(ev.pointerId);
      if (pointers.size === 1) {
        const p = G.run.player;
        p.holding = true; p.holdT = 0;
        flip(G.run);
      }
    }, { passive: false });
    function up(ev) {
      if (pointers.has(ev.pointerId)) {
        pointers.delete(ev.pointerId);
        if (G.run) G.run.player.holding = pointers.size > 0;
      }
    }
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
    // keyboard (desktop / emulator)
    let spaceDown = false;
    window.addEventListener('keydown', function (ev) {
      if (ev.repeat) return;
      const k = ev.key;
      if (G.state === 'playing' && G.run) {
        if (k === ' ' || k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'Enter') {
          ev.preventDefault();
          const p = G.run.player; p.holding = true; p.holdT = 0; flip(G.run);
        } else if (k === 'ArrowDown' || k === 'Shift') {
          const p = G.run.player; p.holding = true; p.holdT = Math.max(p.holdT, 0.2);
        } else if (k === 'Escape' || k === 'p' || k === 'P') {
          G.pause();
        } else if (k === 'b' || k === 'B') {
          G.activateBloom();
        }
      } else if (k === 'Escape') {
        G.back();
      }
    });
    window.addEventListener('keyup', function (ev) {
      const k = ev.key;
      if (k === 'ArrowDown' || k === 'Shift') { if (G.run) G.run.player.holding = false; }
      if (k === ' ' || k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'Enter') { if (G.run && G.state === 'playing') G.run.player.holding = false; }
    });
    // pause when the app goes to background
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && G.state === 'playing') G.pause();
    });
    window.addEventListener('blur', function () {
      if (G.state === 'playing' && !document.hidden) { /* keep playing on desktop focus loss of devtools? no-op */ }
    });
  }

  /* ------------------------------------------------------------ init */
  G.init = function () {
    G.canvas = document.getElementById('game');
    G.ctx = G.canvas.getContext('2d', { alpha: false });
    G.img.menuBg = new Image();
    G.img.menuBg.src = 'assets/menu-bg.jpg';
    initSprites();
    initMotes();
    G.resize();
    window.addEventListener('resize', function () { G.resize(); });
    window.addEventListener('orientationchange', function () { setTimeout(function () { G.resize(); }, 120); });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', function () { G.resize(); });
    setupInput();
    requestAnimationFrame(frame);
  };

  // expose internals for automated tests / debugging
  G._debug = { spawnEnemy: spawnEnemy, damageEnemy: damageEnemy, killEnemy: killEnemy, flip: flip, updateFx: updateFx, sparkBurst: sparkBurst, addRing: addRing, addPop: addPop, endlessWave: endlessWave, pushEvents: pushEvents };
})();
