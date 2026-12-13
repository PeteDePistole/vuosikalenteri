/* ==========================================================================
   Teema: tumma (oletus) tai vaalea. Valinta tallentuu laitteelle (vk.theme).
   Teema asetetaan jo <head>-osassa; tämä hoitaa vaihdon asetuksista.
   ========================================================================== */
(function (global) {
  'use strict';

  var KEY = 'vk.theme';
  var COLORS = { dark: '#1A1917', light: '#F6F4F0' };

  function current() { return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'; }

  function syncUi() {
    var t = current();
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', COLORS[t]);
    document.querySelectorAll('[data-theme-choice]').forEach(function (b) {
      var on = b.dataset.themeChoice === t;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-checked', String(on));
    });
  }

  function set(t) {
    t = t === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
    localStorage.setItem(KEY, t);
    syncUi();
    if (global.Palette) global.Palette.refresh(); // merkintävärit uudelleen
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-theme-choice]');
    if (b) set(b.dataset.themeChoice);
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', syncUi);
  else syncUi();

  global.Theme = { current: current, set: set };
})(window);
