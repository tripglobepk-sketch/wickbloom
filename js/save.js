/* Wickbloom — persistent save (native bridge when available, else localStorage) */
(function () {
  'use strict';
  const EV = window.EV = window.EV || {};
  const KEY = 'wickbloom.save.v1';

  function defaults() {
    return {
      v: 1, sfx: true, music: true, haptic: true,
      unlocked: 1, nights: {}, endless: false, endlessBest: 0,
      best: 0, kills: 0, plays: 0
    };
  }

  function readRaw() {
    try { if (window.EVStore && EVStore.getItem) return EVStore.getItem(KEY); } catch (e) {}
    try { return window.localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function writeRaw(s) {
    try { if (window.EVStore && EVStore.setItem) { EVStore.setItem(KEY, s); return true; } } catch (e) {}
    try { window.localStorage.setItem(KEY, s); return true; } catch (e) { return false; }
  }

  const Save = EV.Save = {
    data: defaults(),
    load: function () {
      const d = defaults();
      let raw = null;
      try { raw = readRaw(); } catch (e) {}
      if (raw) {
        try {
          const p = JSON.parse(raw);
          if (p && typeof p === 'object') {
            d.sfx = p.sfx !== false;
            d.music = p.music !== false;
            d.haptic = p.haptic !== false;
            d.unlocked = Math.max(1, Math.min(6, parseInt(p.unlocked, 10) || 1));
            d.nights = (p.nights && typeof p.nights === 'object') ? p.nights : {};
            d.endless = !!p.endless;
            d.endlessBest = Math.max(0, parseInt(p.endlessBest, 10) || 0);
            d.best = Math.max(0, parseInt(p.best, 10) || 0);
            d.kills = Math.max(0, parseInt(p.kills, 10) || 0);
            d.plays = Math.max(0, parseInt(p.plays, 10) || 0);
          }
        } catch (e) {}
      }
      Save.data = d;
      return d;
    },
    save: function () {
      try { writeRaw(JSON.stringify(Save.data)); } catch (e) {}
    },
    reset: function () {
      const keep = { sfx: Save.data.sfx, music: Save.data.music, haptic: Save.data.haptic };
      Save.data = Object.assign(defaults(), keep);
      Save.save();
    },
    /* returns {stars, best, newBest, total, unlockedNext} */
    recordNight: function (nightId, score, light, maxLight) {
      const d = Save.data;
      const prev = d.nights[nightId] || { stars: 0, best: 0 };
      const stars = light >= maxLight ? 3 : (light === 2 ? 2 : 1);
      const newBest = score > prev.best;
      d.nights[nightId] = { stars: Math.max(prev.stars || 0, stars), best: Math.max(prev.best || 0, score) };
      const wasLocked = nightId + 1 > d.unlocked;
      if (nightId < 6 && nightId + 1 > d.unlocked) d.unlocked = nightId + 1;
      let endlessUnlocked = false;
      if (nightId >= 3 && !d.endless) { d.endless = true; endlessUnlocked = true; }
      if (score > d.best) d.best = score;
      Save.save();
      return { stars: stars, best: d.nights[nightId].best, newBest: newBest, unlockedNext: wasLocked && nightId < 6, endlessUnlocked: endlessUnlocked };
    },
    /* a lost night keeps its best score but gives no stars and unlocks nothing */
    recordDefeat: function (nightId, score) {
      const d = Save.data;
      const prev = d.nights[nightId] || { stars: 0, best: 0 };
      const newBest = score > prev.best;
      d.nights[nightId] = { stars: prev.stars || 0, best: Math.max(prev.best || 0, score) };
      if (score > d.best) d.best = score;
      Save.save();
      return { stars: d.nights[nightId].stars, best: d.nights[nightId].best, newBest: newBest };
    },
    recordEndless: function (score) {
      const d = Save.data;
      const newBest = score > d.endlessBest;
      if (newBest) d.endlessBest = score;
      if (score > d.best) d.best = score;
      Save.save();
      return { best: d.endlessBest, newBest: newBest };
    },
    totalStars: function () {
      let t = 0;
      for (let i = 1; i <= 6; i++) t += (Save.data.nights[i] && Save.data.nights[i].stars) || 0;
      return t;
    }
  };
})();
