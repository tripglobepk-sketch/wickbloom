/* Wickbloom — game data: palettes, enemy types, nights (levels) */
(function () {
  'use strict';
  const EV = window.EV = window.EV || {};

  EV.PALETTES = {
    dusk: {
      top: '#060820', mid: '#16134a', bot: '#070616', fog: '#4a2688', aura: '#ffb35c',
      petalA: '#ffe39a', petalB: '#ff8f3d', petalC: '#6ff0e0', orbit: '#ffd98a', star: '#dfe6ff',
      enemy: '#ff5d8f', enemyGlow: '#ff3d7f', accent: '#ffc857', c1: '#2a2478', c2: '#0a0820'
    },
    tide: {
      top: '#031627', mid: '#0b3b57', bot: '#04101e', fog: '#1b6e86', aura: '#6ff0e0',
      petalA: '#c9fbff', petalB: '#3fc6dd', petalC: '#ffe08a', orbit: '#a9f7f0', star: '#dff6ff',
      enemy: '#ff8a5c', enemyGlow: '#ff6a3d', accent: '#7df3e6', c1: '#0f4d6b', c2: '#03101c'
    },
    rose: {
      top: '#16081f', mid: '#4a1746', bot: '#0d0616', fog: '#8a2d6e', aura: '#ff9bd0',
      petalA: '#ffd1ec', petalB: '#e056a4', petalC: '#8ff0e6', orbit: '#ffc0e4', star: '#ffe6f6',
      enemy: '#ffb347', enemyGlow: '#ff9a2e', accent: '#ff9bd0', c1: '#5a1c56', c2: '#0d0616'
    },
    violet: {
      top: '#0a0722', mid: '#2a1a6e', bot: '#070516', fog: '#5a3fd0', aura: '#b99bff',
      petalA: '#e6dcff', petalB: '#8b6bff', petalC: '#7ff0ea', orbit: '#cfc2ff', star: '#ece8ff',
      enemy: '#ff5d8f', enemyGlow: '#ff3d8f', accent: '#b99bff', c1: '#35238c', c2: '#070516'
    },
    ember: {
      top: '#170608', mid: '#4d1210', bot: '#0d0406', fog: '#a02a1f', aura: '#ff8a4a',
      petalA: '#ffd08a', petalB: '#ff5a3c', petalC: '#ffd6a0', orbit: '#ffb07a', star: '#ffe0d0',
      enemy: '#ff4d6d', enemyGlow: '#ff2244', accent: '#ff8a4a', c1: '#641915', c2: '#0d0406'
    },
    void: {
      top: '#05051a', mid: '#1a1040', bot: '#03030c', fog: '#3a2a8a', aura: '#ffd27a',
      petalA: '#fff1c4', petalB: '#ffb04a', petalC: '#b7a6ff', orbit: '#ffe1a6', star: '#f2ecff',
      enemy: '#ff4d7a', enemyGlow: '#ff2d5f', accent: '#ffd27a', c1: '#241757', c2: '#03030c'
    }
  };

  /* Sizes (rad) are multiples of orbit radius u. Times in seconds. */
  EV.TYPES = {
    drifter: { name: 'Drifter', hp: 1, rad: 0.16, travel: 9.5, points: 100, meter: 7 },
    darter: { name: 'Darter', hp: 1, rad: 0.14, approach: 1.5, stopAt: 2.25, pause: 0.8, dash: 1.05, points: 150, meter: 8 },
    shell: { name: 'Shell', hp: 4, rad: 0.2, travel: 13.5, points: 300, meter: 14, shards: 3 },
    weaver: { name: 'Weaver', hp: 2, rad: 0.155, travel: 10.5, sway: 1.05, points: 200, meter: 10 },
    shard: { name: 'Shard', hp: 1, rad: 0.085, travel: 3.0, points: 50, meter: 3 },
    maw: { name: 'The Maw', hp: 26, rad: 0.42, orbitAt: 2.05, points: 2500, meter: 0, spawnEvery: 2.7, boss: true }
  };

  function w(t, type, count, gap, opts) {
    return Object.assign({ t: t, type: type, count: count, gap: gap, mode: 'scatter', spread: 2.6 }, opts || {});
  }
  EV.w = w;

  EV.NIGHTS = [
    {
      id: 1, roman: 'I', name: 'First Light', pal: 'dusk', tutorial: true,
      tip: 'Tap anywhere to flip your orbit.',
      blurb: 'The first shadows wake. Learn the dance of the Ember.',
      waves: [
        w(2.2, 'drifter', 2, 1.8, { mode: 'opposite' }),
        w(9, 'drifter', 4, 1.4, { mode: 'arc', spread: 1.8 }),
        w(17, 'drifter', 5, 1.2, { mode: 'scatter', spread: 2.4 }),
        w(26, 'drifter', 6, 1.05, { mode: 'ring' }),
        w(35, 'drifter', 8, 0.9, { mode: 'scatter', spread: 3.2 }),
        w(45, 'drifter', 6, 0.75, { mode: 'arc', spread: 2.6 })
      ]
    },
    {
      id: 2, roman: 'II', name: 'Whisperwind', pal: 'tide',
      tip: 'Darters pause, then dash. Pop them early.',
      blurb: 'Quick shadows test your timing and your nerve.',
      waves: [
        w(2.5, 'drifter', 4, 1.2, { mode: 'ring' }),
        w(8, 'darter', 2, 1.6, { mode: 'opposite' }),
        w(13, 'drifter', 5, 1.0, { mode: 'scatter', spread: 2.6 }),
        w(19, 'darter', 3, 1.3, { mode: 'arc', spread: 2.2 }),
        w(25, 'drifter', 6, 0.9, { mode: 'ring' }),
        w(31, 'darter', 3, 1.1, { mode: 'scatter', spread: 3.0 }),
        w(36, 'drifter', 6, 0.8, { mode: 'arc', spread: 3.0 }),
        w(42, 'darter', 4, 0.9, { mode: 'ring' }),
        w(48, 'drifter', 8, 0.7, { mode: 'ring' })
      ]
    },
    {
      id: 3, roman: 'III', name: 'Shellsong', pal: 'rose',
      tip: 'Shells split into shards. Tuck in to finish them.',
      blurb: 'Armoured Gloams crack open into a flurry of shards.',
      waves: [
        w(2.5, 'drifter', 4, 1.2, { mode: 'arc', spread: 2.4 }),
        w(8, 'shell', 1, 1, { mode: 'any' }),
        w(12, 'drifter', 5, 1.0, { mode: 'ring' }),
        w(17, 'shell', 2, 2.2, { mode: 'opposite' }),
        w(22, 'darter', 3, 1.2, { mode: 'scatter', spread: 2.6 }),
        w(28, 'drifter', 6, 0.9, { mode: 'ring' }),
        w(33, 'shell', 2, 1.8, { mode: 'arc', spread: 2.2 }),
        w(39, 'darter', 4, 1.0, { mode: 'ring' }),
        w(44, 'drifter', 6, 0.8, { mode: 'scatter', spread: 3.2 }),
        w(49, 'shell', 3, 1.6, { mode: 'arc', spread: 3.0 })
      ]
    },
    {
      id: 4, roman: 'IV', name: 'Spiral Night', pal: 'violet',
      tip: 'Weavers curl around the Bloom. Keep turning.',
      blurb: 'Shapes that twist and circle. Never stand still.',
      waves: [
        w(2.5, 'drifter', 5, 1.1, { mode: 'ring' }),
        w(7.5, 'weaver', 2, 1.8, { mode: 'opposite' }),
        w(12, 'darter', 3, 1.2, { mode: 'arc', spread: 2.6 }),
        w(17, 'weaver', 3, 1.5, { mode: 'arc', spread: 2.4 }),
        w(22, 'drifter', 6, 0.9, { mode: 'ring' }),
        w(27, 'shell', 2, 2.0, { mode: 'opposite' }),
        w(32, 'weaver', 3, 1.3, { mode: 'ring' }),
        w(37, 'darter', 4, 1.0, { mode: 'ring' }),
        w(42, 'drifter', 8, 0.75, { mode: 'scatter', spread: 3.2 }),
        w(47, 'weaver', 4, 1.2, { mode: 'arc', spread: 3.0 }),
        w(53, 'darter', 4, 0.8, { mode: 'ring' })
      ]
    },
    {
      id: 5, roman: 'V', name: 'The Maw', pal: 'ember',
      tip: 'The Maw spawns Gloams without rest. Strike it down.',
      blurb: 'A hungry eye of the Gloam has found the Bloom.',
      waves: [
        w(2.5, 'drifter', 5, 1.0, { mode: 'ring' }),
        w(7, 'darter', 3, 1.2, { mode: 'arc', spread: 2.4 }),
        w(12, 'shell', 2, 2.0, { mode: 'opposite' }),
        w(17, 'weaver', 3, 1.4, { mode: 'scatter', spread: 3.0 }),
        w(22, 'drifter', 8, 0.8, { mode: 'ring' }),
        w(27, 'darter', 4, 1.0, { mode: 'ring' }),
        w(33, 'maw', 1, 0, { mode: 'any' }),
        w(36, 'drifter', 4, 1.2, { mode: 'arc', spread: 2.0 }),
        w(45, 'darter', 4, 1.1, { mode: 'scatter', spread: 3.0 }),
        w(53, 'weaver', 4, 1.3, { mode: 'arc', spread: 3.0 })
      ]
    },
    {
      id: 6, roman: 'VI', name: 'Heart of Night', pal: 'void',
      tip: 'Everything the dark has left. Hold the line.',
      blurb: 'The last vigil. If the Bloom survives, dawn comes.',
      waves: [
        w(2, 'drifter', 6, 0.9, { mode: 'ring' }),
        w(6, 'darter', 4, 1.0, { mode: 'arc', spread: 2.8 }),
        w(10, 'shell', 2, 1.8, { mode: 'opposite' }),
        w(14, 'weaver', 3, 1.3, { mode: 'scatter', spread: 3.0 }),
        w(19, 'drifter', 8, 0.7, { mode: 'ring' }),
        w(23, 'shell', 3, 1.6, { mode: 'arc', spread: 3.0 }),
        w(28, 'darter', 5, 0.9, { mode: 'ring' }),
        w(32, 'weaver', 4, 1.2, { mode: 'ring' }),
        w(37, 'maw', 1, 0, { mode: 'any' }),
        w(41, 'drifter', 6, 0.9, { mode: 'ring' }),
        w(49, 'darter', 5, 0.9, { mode: 'scatter', spread: 3.2 }),
        w(56, 'weaver', 4, 1.1, { mode: 'arc', spread: 3.0 }),
        w(61, 'shell', 3, 1.5, { mode: 'ring' })
      ]
    }
  ];

  EV.ENDLESS = {
    id: 0, roman: '∞', name: 'Endless Night', pal: 'void', endless: true,
    tip: 'No dawn is coming. How long can you hold?',
    blurb: 'Waves grow without end. Chase the highest score.',
    waves: []
  };
})();
