/* Wickbloom — DOM user interface: screens, HUD, menus, settings */
(function () {
  'use strict';
  const EV = window.EV = window.EV || {};
  const $ = function (id) { return document.getElementById(id); };
  const fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  const clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.8 6.1 6.6.8-4.9 4.5 1.3 6.5L12 17.2 6.2 20.4l1.3-6.5L2.6 9.5l6.6-.8z"/></svg>';
  const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 10h-1V7a4 4 0 0 0-8 0v3H7a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1zm-7-3a2 2 0 0 1 4 0v3h-4V7z"/></svg>';

  const UI = EV.UI = {
    cur: 'boot', el: {}, screens: {}, _cache: {},
    _hintWanted: '', _bannerActive: false, _bannerTimer: 0, _toastTimer: 0, _flashTimer: 0,
    _clearNight: 1, _resetArm: 0,

    init: function () {
      const UI = this;
      ['hud', 'btn-pause', 'hud-night', 'hud-night-name', 'hud-progress', 'hud-lights', 'hud-score',
        'hud-combo-text', 'hud-combo-bar', 'btn-bloom', 'hud-hint', 'hud-banner', 'hud-banner-title', 'hud-banner-sub',
        'flash', 'toast', 'nights-grid', 'nights-stars', 'btn-play', 'btn-endless', 'menu-endless-small',
        'btn-howto', 'btn-settings', 'menu-best', 'set-music', 'set-sfx', 'set-haptic', 'btn-reset',
        'pause-night', 'pause-score', 'btn-resume', 'btn-restart', 'btn-quit',
        'clear-eyebrow', 'clear-title', 'clear-stars', 'clear-line', 'clear-score', 'clear-bonus-base',
        'clear-bonus-light', 'clear-combo', 'clear-total', 'clear-best', 'btn-next', 'btn-clear-retry', 'btn-clear-map',
        'over-eyebrow', 'over-title', 'over-line', 'over-score', 'over-best', 'over-newbest', 'btn-over-retry', 'btn-over-map'
      ].forEach(function (id) { UI.el[id] = $(id); });
      ['menu', 'nights', 'howto', 'settings', 'pause', 'clear', 'over'].forEach(function (n) {
        UI.screens[n] = $('screen-' + n);
      });

      function click() { EV.Audio.unlock(); EV.Audio.play('ui'); }
      function on(id, fn) { const e = UI.el[id]; if (e) e.addEventListener('click', function (ev) { fn(ev); }); }

      on('btn-play', function () { click(); EV.Game.showHub('nights'); });
      on('btn-endless', function () {
        EV.Audio.unlock();
        if (EV.Save.data.endless) { EV.Audio.play('ui'); EV.Game.startEndless(); }
        else { EV.Audio.play('deny'); UI.shake(UI.el['btn-endless']); UI.toast('Clear Night III to unlock Endless Night'); }
      });
      on('btn-howto', function () { click(); EV.Game.showHub('howto'); });
      on('btn-settings', function () { click(); EV.Game.showHub('settings'); });

      const backs = document.querySelectorAll('[data-back]');
      for (let i = 0; i < backs.length; i++) {
        backs[i].addEventListener('click', function () { EV.Audio.unlock(); EV.Audio.play('back'); EV.Game.showHub('menu'); });
      }

      on('btn-pause', function () { EV.Audio.unlock(); EV.Game.pause(); });
      on('btn-resume', function () { EV.Game.resume(); });
      on('btn-restart', function () { click(); EV.Game.restart(); });
      on('btn-quit', function () { EV.Audio.unlock(); EV.Audio.play('back'); EV.Game.showHub('nights'); });

      on('btn-bloom', function () { EV.Audio.unlock(); EV.Game.activateBloom(); });

      on('btn-next', function () {
        click();
        if (UI._clearNight < 6) EV.Game.startNight(UI._clearNight + 1); else EV.Game.showHub('nights');
      });
      on('btn-clear-retry', function () { click(); EV.Game.startNight(UI._clearNight); });
      on('btn-clear-map', function () { click(); EV.Game.showHub('nights'); });
      on('btn-over-retry', function () { click(); EV.Game.restart(); });
      on('btn-over-map', function () { EV.Audio.unlock(); EV.Audio.play('back'); EV.Game.showHub('nights'); });

      UI.el['nights-grid'].addEventListener('click', function (ev) {
        const card = ev.target && ev.target.closest ? ev.target.closest('.night-card') : null;
        if (!card) return;
        EV.Audio.unlock();
        const id = parseInt(card.getAttribute('data-night'), 10);
        if (card.classList.contains('locked')) {
          EV.Audio.play('deny'); UI.shake(card);
          UI.toast(id === 0 ? 'Clear Night III to unlock Endless Night' : 'Clear the earlier night to unlock this one');
          return;
        }
        EV.Audio.play('ui');
        if (id === 0) EV.Game.startEndless(); else EV.Game.startNight(id);
      });

      function bindSwitch(id, key, apply) {
        const el = UI.el[id];
        if (!el) return;
        el.addEventListener('click', function () {
          EV.Audio.unlock();
          const d = EV.Save.data;
          d[key] = !d[key];
          EV.Save.save();
          if (apply) apply(d[key]);
          UI._syncSettings();
          EV.Audio.play(d[key] ? 'ui' : 'back');
        });
      }
      bindSwitch('set-music', 'music', function (v) { EV.Audio.setMusic(v); });
      bindSwitch('set-sfx', 'sfx', function (v) { EV.Audio.setSfx(v); });
      bindSwitch('set-haptic', 'haptic', function (v) {
        if (v && navigator.vibrate) { try { navigator.vibrate(25); } catch (e) {} }
      });

      on('btn-reset', function () {
        EV.Audio.unlock();
        const b = UI.el['btn-reset'];
        if (!UI._resetArm) {
          UI._resetArm = 1; b.classList.add('confirm'); b.textContent = 'Tap again to erase all progress';
          EV.Audio.play('ui');
          setTimeout(function () {
            if (UI._resetArm) { UI._resetArm = 0; b.classList.remove('confirm'); b.textContent = 'Reset all progress'; }
          }, 3500);
        } else {
          UI._resetArm = 0; b.classList.remove('confirm'); b.textContent = 'Reset all progress';
          EV.Save.reset(); EV.Audio.init(EV.Save.data); EV.Audio.play('back');
          UI.refreshHub(); UI.toast('Progress reset');
        }
      });
    },

    _syncSettings: function () {
      const d = EV.Save.data, el = this.el;
      if (el['set-music']) el['set-music'].setAttribute('aria-checked', d.music ? 'true' : 'false');
      if (el['set-sfx']) el['set-sfx'].setAttribute('aria-checked', d.sfx ? 'true' : 'false');
      if (el['set-haptic']) el['set-haptic'].setAttribute('aria-checked', d.haptic ? 'true' : 'false');
    },

    refreshHub: function () {
      const UI = this, el = UI.el, d = EV.Save.data;
      const totalStars = EV.Save.totalStars();
      const started = Object.keys(d.nights).length > 0;
      el['btn-play'].textContent = started ? 'Continue the Vigil' : 'Begin the Vigil';
      el['menu-endless-small'].textContent = d.endless
        ? (d.endlessBest ? 'Best ' + fmt(d.endlessBest) : 'Unlocked — no dawn awaits')
        : 'Clear Night III to unlock';
      el['btn-endless'].classList.toggle('locked', !d.endless);
      el['menu-best'].textContent = d.best > 0 ? 'Best score ' + fmt(d.best) : 'The night is waiting';

      const cards = [];
      EV.NIGHTS.forEach(function (n) {
        const rec = d.nights[n.id] || { stars: 0, best: 0 };
        const locked = n.id > d.unlocked;
        const pal = EV.PALETTES[n.pal];
        let stars = '';
        for (let i = 1; i <= 3; i++) stars += STAR.replace('<svg', '<svg class="' + (i <= rec.stars ? 'on' : '') + '"');
        cards.push('<button class="night-card' + (locked ? ' locked' : '') + '" data-night="' + n.id + '" style="--c1:' + pal.c1 + ';--c2:' + pal.c2 + '"' + (locked ? ' aria-disabled="true"' : '') + '>' +
          '<div class="nc-top"><span class="nc-roman">Night ' + n.roman + '</span><span class="nc-stars">' + stars + '</span></div>' +
          '<div class="nc-name">' + n.name + '</div>' +
          '<p class="nc-blurb">' + n.blurb + '</p>' +
          '<div class="nc-foot"><span class="nc-best">' + (rec.best ? 'Best ' + fmt(rec.best) : 'Not yet kept') + '</span><span class="nc-go">Enter ›</span></div>' +
          (locked ? '<div class="nc-lock">' + LOCK + '<span>Clear Night ' + EV.NIGHTS[n.id - 2].roman + ' to unlock</span></div>' : '') +
          '</button>');
      });
      (function () {
        const n = EV.ENDLESS; const locked = !d.endless;
        cards.push('<button class="night-card endless' + (locked ? ' locked' : '') + '" data-night="0" style="--c1:#3a1a56;--c2:#090616"' + (locked ? ' aria-disabled="true"' : '') + '>' +
          '<div class="nc-top"><span class="nc-roman">∞ Endless</span><span class="nc-stars">' + STAR.replace('<svg', '<svg class="on"') + '</span></div>' +
          '<div class="nc-name">Endless Night</div>' +
          '<p class="nc-blurb">' + n.blurb + '</p>' +
          '<div class="nc-foot"><span class="nc-best">' + (d.endlessBest ? 'Best ' + fmt(d.endlessBest) : 'No score yet') + '</span><span class="nc-go">Enter ›</span></div>' +
          (locked ? '<div class="nc-lock">' + LOCK + '<span>Clear Night III to unlock</span></div>' : '') +
          '</button>');
      })();
      el['nights-grid'].innerHTML = cards.join('');
      el['nights-stars'].textContent = totalStars + ' / 18 stars gathered';
      UI._syncSettings();
    },

    show: function (name, data) {
      const UI = this;
      UI.cur = name;
      Object.keys(UI.screens).forEach(function (k) { UI.screens[k].classList.toggle('active', k === name); });
      const hudVisible = (name === 'playing' || name === 'paused');
      UI.el.hud.classList.toggle('hidden', !hudVisible);
      if (!hudVisible) UI.hideHint();
      if (name === 'clear' && data) UI._fillClear(data);
      if (name === 'over' && data) UI._fillOver(data);
      if (name === 'paused' || name === 'pause') { /* filled when pause starts */ }
    },

    _fillClear: function (data) {
      const UI = this, el = UI.el, n = data.night, run = data.run, rec = data.rec;
      UI._clearNight = n.id;
      el['clear-eyebrow'].textContent = n.id === 6 ? 'The Vigil Is Kept' : 'Night ' + n.roman + ' Complete';
      el['clear-title'].textContent = n.name;
      let starsHtml = '';
      for (let i = 1; i <= 3; i++) {
        starsHtml += STAR.replace('<svg', '<svg style="animation-delay:' + (0.3 + i * 0.22) + 's" class="' + (i <= rec.stars ? 'on' : '') + '"');
      }
      el['clear-stars'].innerHTML = starsHtml;
      for (let i = 0; i < rec.stars; i++) {
        (function (k) { setTimeout(function () { EV.Audio.play('star', k); }, 420 + k * 260); })(i);
      }
      let line = rec.stars === 3 ? 'Not a single light was lost.' : (rec.stars === 2 ? 'One light lost. The Bloom endures.' : 'The Bloom barely held. Try again for all three stars.');
      if (n.id === 6) line = 'Dawn breaks over the Bloom. The long night is over.';
      if (rec.unlockedNext) line += ' Night ' + EV.NIGHTS[n.id].roman + ' is now open.';
      if (rec.endlessUnlocked) line += ' Endless Night is now open.';
      el['clear-line'].textContent = line;
      el['clear-score'].textContent = fmt(run.score);
      el['clear-bonus-base'].textContent = '+' + fmt(1000);
      el['clear-bonus-light'].textContent = '+' + fmt(data.lightBonus);
      el['clear-combo'].textContent = '×' + run.maxMult;
      el['clear-total'].textContent = fmt(data.total);
      el['clear-best'].classList.toggle('hidden', !rec.newBest);
      el['btn-next'].textContent = n.id < 6 ? 'Next Night ›' : 'Back to Night Map';
    },

    _fillOver: function (data) {
      const el = this.el, n = data.night, run = data.run, rec = data.rec;
      el['over-eyebrow'].textContent = n.endless ? 'Endless Night · Wave ' + Math.max(1, run.wave) : 'Night ' + n.roman + ' · ' + n.name;
      el['over-title'].textContent = n.endless ? 'The long night wins' : 'The light fades…';
      el['over-line'].textContent = n.endless ? 'The Bloom went dark on wave ' + Math.max(1, run.wave) + '. Rise again.' : 'The Gloam took the Bloom. Rise again.';
      el['over-score'].textContent = fmt(run.score);
      el['over-best'].textContent = 'Best ' + fmt(rec.best);
      el['over-newbest'].classList.toggle('hidden', !rec.newBest);
    },

    syncHud: function (run, force) {
      const UI = this, c = UI._cache, el = UI.el;
      if (!el.hud) return;
      if (force) { for (const k in c) delete c[k]; }
      if (UI.cur !== 'playing' && UI.cur !== 'paused') return;
      if (UI.cur === 'paused') return;
      if (c.score !== run.score) {
        c.score = run.score;
        el['hud-score'].textContent = fmt(run.score);
        if (!force) {
          el['hud-score'].classList.remove('bump'); void el['hud-score'].offsetWidth; el['hud-score'].classList.add('bump');
        }
      }
      const mult = run.mult || 1;
      const comboLabel = run.combo > 0 ? 'COMBO ' + run.combo + '  ·  ×' + mult : '×1';
      if (c.comboLabel !== comboLabel) { c.comboLabel = comboLabel; el['hud-combo-text'].textContent = comboLabel; }
      const barW = run.combo > 0 ? Math.round(clamp(run.comboT / 4.5, 0, 1) * 100) : 0;
      if (c.comboBar !== barW) { c.comboBar = barW; el['hud-combo-bar'].style.width = barW + '%'; }
      const n = run.night;
      const t1 = run.endless ? 'Endless Night' : 'Night ' + n.roman;
      const t2 = run.endless ? 'Wave ' + Math.max(1, run.wave) : n.name;
      if (c.nightKey !== n.id + '|' + t2) { c.nightKey = n.id + '|' + t2; el['hud-night'].textContent = t1; el['hud-night-name'].textContent = t2; }
      let prog;
      if (run.endless) prog = 1 - clamp(run.waveT / 5.4, 0, 1); else prog = run.total ? run.spawned / run.total : 0;
      const pw = Math.round(clamp(prog, 0, 1) * 100);
      if (c.prog !== pw) { c.prog = pw; el['hud-progress'].style.width = pw + '%'; }
      if (c.light !== run.light || c.lightKey !== run.lightMax) {
        c.light = run.light;
        if (c.lightKey !== run.lightMax) {
          c.lightKey = run.lightMax;
          let h = '';
          for (let i = 0; i < run.lightMax; i++) h += '<span class="light"></span>';
          el['hud-lights'].innerHTML = h;
        }
        const dots = el['hud-lights'].children;
        for (let i = 0; i < dots.length; i++) dots[i].classList.toggle('off', i >= run.light);
      }
      const ready = !!run.meterReady;
      if (c.ready !== ready) { c.ready = ready; el['btn-bloom'].classList.toggle('ready', ready); }
      const mp = Math.round(clamp(run.meter / 100, 0, 1) * 100) / 100;
      if (c.meterP !== mp) { c.meterP = mp; el['btn-bloom'].style.setProperty('--p', String(mp)); }
    },

    setPauseInfo: function (run) {
      if (!run) return;
      const el = this.el;
      el['pause-night'].textContent = run.endless ? 'Endless Night · Wave ' + Math.max(1, run.wave) : 'Night ' + run.night.roman + ' · ' + run.night.name;
      el['pause-score'].textContent = 'Score ' + fmt(run.score);
    },

    hint: function (text) { this._hintWanted = text || ''; this._renderHint(); },
    hideHint: function () { this._hintWanted = ''; this._renderHint(); },
    _renderHint: function () {
      const el = this.el['hud-hint']; if (!el) return;
      const show = !!this._hintWanted && !this._bannerActive;
      if (show) el.textContent = this._hintWanted;
      el.classList.toggle('show', show);
    },
    banner: function (title, sub, ms) {
      clearTimeout(this._bannerTimer);
      this.el['hud-banner-title'].textContent = title;
      this.el['hud-banner-sub'].textContent = sub || '';
      this.el['hud-banner'].classList.add('show');
      this._bannerActive = true; this._renderHint();
      const UI = this;
      this._bannerTimer = setTimeout(function () {
        UI.el['hud-banner'].classList.remove('show');
        UI._bannerActive = false; UI._renderHint();
      }, ms || 2800);
    },

    flash: function (bg, opacity) {
      const f = this.el.flash; if (!f) return;
      clearTimeout(this._flashTimer);
      f.style.transition = 'none'; f.style.background = bg; f.style.opacity = String(opacity || 0.5);
      void f.offsetWidth;
      f.style.transition = 'opacity .55s ease';
      this._flashTimer = setTimeout(function () { f.style.opacity = '0'; }, 30);
    },
    vibrate: function (ms) {
      try { if (EV.Save.data.haptic && navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
    },
    toast: function (text, ms) {
      const t = this.el.toast; if (!t) return;
      clearTimeout(this._toastTimer);
      t.textContent = text; t.classList.add('show');
      this._toastTimer = setTimeout(function () { t.classList.remove('show'); }, ms || 2100);
    },
    shake: function (el) {
      if (!el) return;
      el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    }
  };
})();
