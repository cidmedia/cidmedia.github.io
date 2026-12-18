/* CID core controls: theme switch, "More" menu and mobile menu.
   A plain (non-module) script with no imports, so these controls work everywhere, including a
   page opened straight from disk where the browser refuses to run ES modules. It is loaded in
   <head> without defer so a saved light theme applies before the page is painted. */
(function () {
  'use strict';
  var THEME_KEY = 'cid-theme';
  var root = document.documentElement;
  var SVG = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>'
  };
  function icon(name) {
    return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + SVG[name] + '</svg>';
  }
  function store(key, value) {
    try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch (e) { /* storage blocked */ }
    return null;
  }

  // ---- theme: apply the saved choice immediately (before first paint)
  var saved = store(THEME_KEY);
  if (saved === 'light' || saved === 'dark') root.setAttribute('data-theme', saved);

  function syncTheme() {
    var light = root.getAttribute('data-theme') === 'light';
    var buttons = document.querySelectorAll('[data-theme-toggle]');
    for (var n = 0; n < buttons.length; n++) {
      buttons[n].innerHTML = icon(light ? 'moon' : 'sun');
      buttons[n].setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
      buttons[n].setAttribute('aria-pressed', String(light));
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', light ? '#f6f5f1' : '#080808');
  }

  // ---- "More" dropdown(s)
  function setMore(wrap, open) {
    var btn = wrap.querySelector('button');
    var menu = wrap.querySelector('.nav-more-menu');
    if (!btn || !menu) return;
    btn.setAttribute('aria-expanded', String(open));
    menu.hidden = !open;
  }
  function closeAllMore(except) {
    var all = document.querySelectorAll('.nav-more');
    for (var n = 0; n < all.length; n++) if (all[n] !== except) setMore(all[n], false);
  }

  // ---- mobile menu
  function setMobile(open) {
    var toggle = document.querySelector('[data-nav-toggle]');
    var panel = document.getElementById('mobile-nav');
    if (!toggle || !panel) return;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.innerHTML = icon(open ? 'x' : 'menu');
    panel.hidden = !open;
    document.body.style.overflow = open ? 'hidden' : '';
  }

  // One delegated click handler for all three controls.
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('[data-theme-toggle]')) {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      store(THEME_KEY, next);
      syncTheme();
      return;
    }
    var moreBtn = t.closest('.nav-more > button');
    if (moreBtn) {
      var wrap = moreBtn.parentElement;
      var menu = wrap.querySelector('.nav-more-menu');
      closeAllMore(wrap);
      setMore(wrap, menu ? menu.hidden : false);
      return;
    }
    if (!t.closest('.nav-more')) closeAllMore(null);
    if (t.closest('#mobile-nav a')) { setMobile(false); return; }
    if (t.closest('[data-nav-toggle]')) {
      var toggle = t.closest('[data-nav-toggle]');
      setMobile(toggle.getAttribute('aria-expanded') !== 'true');
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var openMore = document.querySelector('.nav-more > button[aria-expanded="true"]');
    if (openMore) { closeAllMore(null); openMore.focus(); return; }
    var panel = document.getElementById('mobile-nav');
    if (panel && !panel.hidden) {
      setMobile(false);
      var toggle = document.querySelector('[data-nav-toggle]');
      if (toggle) toggle.focus();
    }
  });

  if (window.matchMedia) {
    var wide = window.matchMedia('(min-width: 1101px)');
    var onWide = function (ev) { if (ev.matches) setMobile(false); };
    if (wide.addEventListener) wide.addEventListener('change', onWide); else if (wide.addListener) wide.addListener(onWide);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', syncTheme);
  else syncTheme();
}());
