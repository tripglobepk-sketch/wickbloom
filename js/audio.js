/* Wickbloom — procedural audio: synthesized sound effects and generative background music (WebAudio, no asset files) */
(function () {
  'use strict';
  const EV = window.EV = window.EV || {};
  const A = EV.Audio = { ctx: null, ready: false, sfxOn: true, musOn: true, mode: 'off', intensity: 0 };

  let master = null, sfxBus = null, musBus = null, delayIn = null, noiseBuf = null;
  let step = 0, nextT = 0, timer = null;

  const midi = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };

  function ensure() {
    if (A.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { A.ctx = new AC(); } catch (e) { return false; }
    const c = A.ctx;

    master = c.createDynamicsCompressor();
    if (master.threshold) {
      master.threshold.value = -15; master.knee.value = 18; master.ratio.value = 5;
      master.attack.value = 0.004; master.release.value = 0.22;
    }
    master.connect(c.destination);

    sfxBus = c.createGain(); sfxBus.gain.value = A.sfxOn ? 0.9 : 0.0; sfxBus.connect(master);
    musBus = c.createGain(); musBus.gain.value = A.musOn ? 0.62 : 0.0; musBus.connect(master);

    // echo space for music
    delayIn = c.createDelay(1.0); delayIn.delayTime.value = 0.38;
    const fb = c.createGain(); fb.gain.value = 0.33;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2300;
    const wet = c.createGain(); wet.gain.value = 0.5;
    delayIn.connect(lp); lp.connect(fb); fb.connect(delayIn); lp.connect(wet); wet.connect(musBus);

    // white noise buffer
    const len = Math.floor(c.sampleRate * 1.2);
    noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    A.ready = true;
    return true;
  }

  function applyGains() {
    if (!A.ready) return;
    const c = A.ctx, t = c.currentTime;
    try {
      sfxBus.gain.setTargetAtTime(A.sfxOn ? 0.9 : 0.0, t, 0.03);
      musBus.gain.setTargetAtTime(A.musOn ? 0.62 : 0.0, t, 0.08);
    } catch (e) {}
  }

  /* ---------- low level voices ---------- */
  function tone(o) {
    if (!A.ready) return;
    const c = A.ctx, when = c.currentTime + (o.delay || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(Math.max(10, o.f0), when);
    if (o.f1 && o.f1 > 0) osc.frequency.exponentialRampToValueAtTime(Math.max(10, o.f1), when + (o.glide || o.dur));
    const vol = Math.max(0.0002, o.vol || 0.1);
    const att = o.attack || 0.006;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + att);
    g.gain.exponentialRampToValueAtTime(0.0001, when + (o.dur || 0.2));
    osc.connect(g); g.connect(o.bus || sfxBus);
    osc.start(when); osc.stop(when + (o.dur || 0.2) + 0.05);
  }

  function noise(o) {
    if (!A.ready || !noiseBuf) return;
    const c = A.ctx, when = c.currentTime + (o.delay || 0);
    const src = c.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = c.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(Math.max(20, o.f0 || 1000), when);
    if (o.f1 && o.f1 > 0) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), when + (o.dur || 0.2));
    f.Q.value = o.q || 1;
    const g = c.createGain();
    const vol = Math.max(0.0002, o.vol || 0.2);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + (o.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, when + (o.dur || 0.2));
    src.connect(f); f.connect(g); g.connect(o.bus || sfxBus);
    src.start(when); src.stop(when + (o.dur || 0.2) + 0.05);
  }

  /* ---------- sound effects ---------- */
  const play = function (name, arg) {
    if (!A.ready || !A.sfxOn || A.ctx.state !== 'running') {
      if (name === 'unlock') { /* handled elsewhere */ }
      if (!A.ready || !A.sfxOn) return;
    }
    switch (name) {
      case 'ui':
        tone({ type: 'sine', f0: 660, f1: 900, dur: 0.1, vol: 0.11 });
        noise({ f0: 2600, q: 2, dur: 0.035, vol: 0.05 });
        break;
      case 'back':
        tone({ type: 'sine', f0: 560, f1: 380, dur: 0.11, vol: 0.1 });
        break;
      case 'deny':
        tone({ type: 'triangle', f0: 220, f1: 180, dur: 0.14, vol: 0.1 });
        break;
      case 'flip':
        tone({ type: 'triangle', f0: 820, f1: 1280, dur: 0.13, vol: 0.13 });
        tone({ type: 'sine', f0: 1640, f1: 1900, dur: 0.07, vol: 0.04, delay: 0.01 });
        noise({ f0: 900, f1: 2200, q: 1.4, dur: 0.1, vol: 0.06 });
        break;
      case 'tuck':
        tone({ type: 'sine', f0: 520, f1: 300, dur: 0.12, vol: 0.05 });
        break;
      case 'shoot':
        tone({ type: 'triangle', f0: 1180 + Math.random() * 120, f1: 640, dur: 0.07, vol: 0.036 });
        break;
      case 'hit':
        noise({ type: 'highpass', f0: 1600, q: 0.7, dur: 0.05, vol: 0.1 });
        tone({ type: 'square', f0: 300, f1: 170, dur: 0.055, vol: 0.035 });
        break;
      case 'pop':
        noise({ f0: 1100, f1: 300, q: 0.9, dur: 0.16, vol: 0.2 });
        tone({ type: 'sine', f0: 520, f1: 120, dur: 0.17, vol: 0.14 });
        break;
      case 'combo': {
        // little rising pentatonic chime: arg = combo count
        const scale = [74, 77, 79, 81, 84, 86, 89, 91, 93, 96];
        const n = scale[(arg || 0) % scale.length];
        tone({ type: 'sine', f0: midi(n), dur: 0.2, vol: 0.055 });
        tone({ type: 'sine', f0: midi(n + 12), dur: 0.12, vol: 0.025, delay: 0.02 });
        break;
      }
      case 'boss_hit':
        tone({ type: 'square', f0: 150, f1: 80, dur: 0.09, vol: 0.06 });
        noise({ type: 'bandpass', f0: 500, q: 1.2, dur: 0.07, vol: 0.09 });
        break;
      case 'boss_roar':
        tone({ type: 'sawtooth', f0: 72, f1: 46, dur: 0.9, vol: 0.16, attack: 0.12 });
        tone({ type: 'sawtooth', f0: 109, f1: 61, dur: 0.8, vol: 0.07, attack: 0.2 });
        noise({ type: 'lowpass', f0: 420, f1: 120, q: 1, dur: 0.9, vol: 0.2, attack: 0.15 });
        break;
      case 'hurt':
        tone({ type: 'sine', f0: 180, f1: 44, dur: 0.5, vol: 0.42 });
        tone({ type: 'sawtooth', f0: 116, f1: 96, dur: 0.45, vol: 0.07 });
        noise({ type: 'lowpass', f0: 700, f1: 140, q: 0.8, dur: 0.35, vol: 0.26 });
        break;
      case 'heal':
        tone({ type: 'sine', f0: 660, dur: 0.2, vol: 0.09 });
        tone({ type: 'sine', f0: 990, dur: 0.28, vol: 0.09, delay: 0.09 });
        tone({ type: 'sine', f0: 1320, dur: 0.34, vol: 0.06, delay: 0.18 });
        break;
      case 'bloomReady':
        [74, 81, 86, 89].forEach(function (n, i) {
          tone({ type: 'sine', f0: midi(n), dur: 0.32, vol: 0.085, delay: i * 0.075 });
          tone({ type: 'triangle', f0: midi(n + 12), dur: 0.2, vol: 0.03, delay: i * 0.075 });
        });
        break;
      case 'bloom':
        noise({ f0: 260, f1: 3200, q: 0.8, dur: 0.55, vol: 0.3 });
        noise({ f0: 2800, f1: 220, q: 0.7, dur: 0.75, vol: 0.24, delay: 0.16 });
        [62, 69, 74, 81, 86].forEach(function (n, i) {
          tone({ type: 'triangle', f0: midi(n), dur: 0.9, vol: 0.085, delay: 0.03 * i, attack: 0.03 });
        });
        tone({ type: 'sine', f0: 92, f1: 40, dur: 0.65, vol: 0.32 });
        break;
      case 'star':
        tone({ type: 'sine', f0: 880, dur: 0.3, vol: 0.1, delay: (arg || 0) * 0.16 });
        tone({ type: 'sine', f0: 1320, dur: 0.36, vol: 0.07, delay: (arg || 0) * 0.16 + 0.04 });
        break;
      case 'win': {
        const seq = [74, 77, 81, 84, 86, 89, 93];
        seq.forEach(function (n, i) {
          tone({ type: 'triangle', f0: midi(n), dur: 0.5, vol: 0.09, delay: i * 0.085 });
          tone({ type: 'sine', f0: midi(n + 12), dur: 0.4, vol: 0.04, delay: i * 0.085 });
        });
        noise({ type: 'highpass', f0: 5000, q: 0.6, dur: 0.8, vol: 0.05, delay: 0.3 });
        break;
      }
      case 'lose': {
        [62, 58, 55, 50].forEach(function (n, i) {
          tone({ type: 'triangle', f0: midi(n), dur: 0.8, vol: 0.1, delay: i * 0.2, attack: 0.03 });
        });
        tone({ type: 'sine', f0: 72, f1: 38, dur: 1.1, vol: 0.28 });
        break;
      }
    }
  };

  /* ---------- generative music ---------- */
  const BPM = 72, STEP = 60 / BPM / 2; // eighth note, 0.4167s
  const BASS = [38, 34, 43, 45];
  const PADS = [[50, 57, 60, 65], [46, 50, 53, 57], [55, 58, 62, 65], [57, 62, 64, 67]];
  const ARP = [
    [74, 77, 81, 84, 81, 77, 74, 72],
    [74, 77, 82, 81, 77, 74, 70, 74],
    [74, 79, 82, 86, 82, 79, 77, 74],
    [76, 81, 79, 76, 74, 76, 77, 79]
  ];
  const BELL = [86, 81, 84, 89, 84, 81, 86, 93, 86, 84, 81, 77, 81, 84, 86, 89];

  function mPad(bar, t) {
    const c = A.ctx;
    const notes = PADS[bar];
    const dur = STEP * 8;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.055, t + 1.0);
    g.gain.setValueAtTime(0.055, t + dur - 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 1.4);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 680; lp.Q.value = 0.5;
    lp.connect(g); g.connect(musBus);
    const send = c.createGain(); send.gain.value = 0.35; g.connect(send); send.connect(delayIn);
    notes.forEach(function (n, i) {
      [['triangle', -6], ['sawtooth', 7]].forEach(function (pair) {
        const o = c.createOscillator();
        o.type = pair[0]; o.frequency.value = midi(n); o.detune.value = pair[1];
        const vg = c.createGain(); vg.gain.value = pair[0] === 'triangle' ? 0.8 : 0.2;
        o.connect(vg); vg.connect(lp);
        o.start(t); o.stop(t + dur + 1.6);
      });
    });
    // soft bass drone under the pad
    const bo = c.createOscillator(); bo.type = 'sine'; bo.frequency.value = midi(BASS[bar]);
    const bg = c.createGain(); bg.gain.setValueAtTime(0.0001, t); bg.gain.exponentialRampToValueAtTime(0.085, t + 0.5);
    bg.gain.setValueAtTime(0.085, t + dur - 0.4); bg.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
    bo.connect(bg); bg.connect(musBus); bo.start(t); bo.stop(t + dur + 0.8);
  }

  function mPluck(freq, t, dur, vol, type, cut, echo) {
    const c = A.ctx;
    const o = c.createOscillator(); o.type = type || 'triangle'; o.frequency.value = freq;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut || 2200; f.Q.value = 0.7;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(musBus);
    if (echo) { const s = c.createGain(); s.gain.value = echo * 0.6; g.connect(s); s.connect(delayIn); }
    o.start(t); o.stop(t + dur + 0.05);
  }

  function mBell(freq, t, dur, vol) {
    const c = A.ctx;
    [[1, 1], [2.01, 0.28], [3.02, 0.08]].forEach(function (h) {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = freq * h[0];
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * h[1]), t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(musBus);
      const s = c.createGain(); s.gain.value = 0.55; g.connect(s); s.connect(delayIn);
      o.start(t); o.stop(t + dur + 0.05);
    });
  }

  function mThump(t) {
    const c = A.ctx;
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(100, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.2);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(g); g.connect(musBus); o.start(t); o.stop(t + 0.32);
  }

  function scheduleStep(s, t) {
    if (A.mode === 'off' || !A.musOn) return;
    const bar = Math.floor(s / 8) % 4, pos = s % 8;
    if (pos === 0) mPad(bar, t);
    if (A.mode === 'menu') {
      if ((pos === 0 || pos === 3 || pos === 6) && Math.random() < 0.78) {
        const idx = (Math.floor(s / 8) * 3 + pos) % BELL.length;
        mBell(midi(BELL[idx]), t, 1.0 + Math.random() * 0.7, 0.042);
      }
    } else {
      const boss = A.mode === 'boss';
      if (pos === 0 || pos === 4 || (boss && (pos === 2 || pos === 6))) {
        mPluck(midi(BASS[bar]), t, 0.42, boss ? 0.11 : 0.085, 'triangle', 460, 0.15);
      }
      if (boss) mPluck(midi(BASS[bar] - 12), t, 0.3, 0.07, 'sine', 220, 0);
      mPluck(midi(ARP[bar][pos]), t, 0.34, pos === 0 ? 0.07 : 0.046, 'triangle', 2400, 0.55);
      if (boss && pos % 2 === 1) mPluck(midi(ARP[bar][pos] + 12), t + STEP * 0.5, 0.16, 0.024, 'sine', 3200, 0.7);
      if (boss && (pos === 0 || pos === 4)) mThump(t);
      if (A.mode === 'game' && pos === 0 && Math.random() < 0.35) {
        mBell(midi(ARP[bar][(Math.floor(s / 8) * 5) % 8] + 12), t + STEP * 0.5, 0.9, 0.02);
      }
    }
  }

  function tick() {
    if (!A.ready) return;
    const c = A.ctx;
    if (c.state !== 'running') return;
    if (nextT < c.currentTime - 0.3) nextT = c.currentTime + 0.08;
    let guard = 0;
    while (nextT < c.currentTime + 0.35 && guard < 12) {
      scheduleStep(step, nextT);
      step++;
      nextT += STEP;
      guard++;
    }
  }

  A.init = function (settings) {
    A.sfxOn = !settings || settings.sfx !== false;
    A.musOn = !settings || settings.music !== false;
    applyGains();
  };

  A.unlock = function () {
    if (!ensure()) return;
    try { if (A.ctx.state === 'suspended') A.ctx.resume(); } catch (e) {}
    if (!timer) { timer = setInterval(tick, 90); }
  };

  A.setSfx = function (on) { A.sfxOn = !!on; applyGains(); };
  A.setMusic = function (on) { A.musOn = !!on; applyGains(); if (on) A.unlock(); };

  A.setMode = function (mode, intensity) {
    if (A.mode === mode) { A.intensity = intensity || 0; return; }
    A.mode = mode;
    A.intensity = intensity || 0;
    if (A.ready) { step = 0; nextT = A.ctx.currentTime + 0.1; }
  };

  A.play = play;

  // expose a tiny status for tests
  A.status = function () { return { ready: A.ready, state: A.ctx ? A.ctx.state : 'none', mode: A.mode, sfx: A.sfxOn, music: A.musOn, step: step }; };
})();
