/* Wickbloom — boot */
(function () {
  'use strict';
  function boot() {
    const EV = window.EV;
    EV.Save.load();
    EV.Audio.init(EV.Save.data);
    EV.UI.init();
    EV.Game.init();
    EV.Game.showHub('menu');
    EV.Audio.setMode('menu');
    // Audio can only start after a user gesture. Unlock on the first one.
    window.addEventListener('pointerdown', function first() {
      EV.Audio.unlock();
      EV.Audio.init(EV.Save.data);
      window.removeEventListener('pointerdown', first, true);
    }, true);
    // Hardware back button hook used by the Android WebView wrapper.
    window.evbBack = function () {
      try { return EV.Game.back(); } catch (e) { return 'ok'; }
    };
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  }
  if (document.readyState === 'complete' || document.readyState === 'interactive') setTimeout(boot, 0);
  else window.addEventListener('DOMContentLoaded', boot);
})();
