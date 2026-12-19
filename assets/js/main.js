(function () {
  'use strict';

  var root = document.documentElement;

  function store(key, val) { try { localStorage.setItem(key, val); } catch (e) {} }
  function notifyColours() { document.dispatchEvent(new Event('colourschange')); }

  // ---- Theme toggle (dark is the default) -----------------------------------
  function currentTheme() { return root.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }
  function syncThemeColour() {
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = getComputedStyle(root).getPropertyValue('--bg').trim();
  }
  document.querySelector('.theme-toggle').addEventListener('click', function () {
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    store('theme', next);
    syncThemeColour();
    notifyColours();
  });
  syncThemeColour();

  // Everything below runs once content.js has filled the page from /content.
  var started = false;
  window.SiteInit = function () {
    if (started) return;
    started = true;

    // ---- Nav: border once scrolled, highlight the section in view ------------
    var nav = document.querySelector('.nav');
    function onScroll() { nav.classList.toggle('is-scrolled', window.scrollY > 8); }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    var links = {};
    document.querySelectorAll('.nav-links a').forEach(function (a) { links[a.hash.slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var a = links[e.target.id];
        if (!a) return;
        if (e.isIntersecting) {
          Object.keys(links).forEach(function (k) { links[k].classList.remove('is-active'); });
          a.classList.add('is-active');
        } else a.classList.remove('is-active');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('main > section[id]').forEach(function (s) { spy.observe(s); });

    // ---- Scroll reveal -------------------------------------------------------
    var reveal = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        reveal.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.reveal').forEach(function (n) { reveal.observe(n); });

    // ---- Project card border light -----------------------------------------
    // One pointer position drives every card, so the light flows across the gaps
    // between them. It trails the cursor slightly for smoothness.
    (function borderLight() {
      var grid = document.getElementById('project-cards');
      var cards = grid.querySelectorAll('.card');
      var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var target = { x: 0, y: 0 }, pos = { x: 0, y: 0 };
      var frame = null, primed = false;
      var EASE = reduceMotion ? 1 : 0.2;

      function paint() {
        pos.x += (target.x - pos.x) * EASE;
        pos.y += (target.y - pos.y) * EASE;
        cards.forEach(function (card) {
          var r = card.getBoundingClientRect();
          card.style.setProperty('--mx', (pos.x - r.left) + 'px');
          card.style.setProperty('--my', (pos.y - r.top) + 'px');
        });
        var settled = Math.abs(target.x - pos.x) < 0.5 && Math.abs(target.y - pos.y) < 0.5;
        frame = settled ? null : requestAnimationFrame(paint);
      }
      grid.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        target.x = e.clientX; target.y = e.clientY;
        if (!primed) { pos.x = target.x; pos.y = target.y; primed = true; } // no swoop-in from 0,0
        grid.classList.add('glow-on');
        if (!frame) frame = requestAnimationFrame(paint);
      });
      grid.addEventListener('pointerleave', function () {
        grid.classList.remove('glow-on');
        primed = false;
      });
      // Cards move under a stationary cursor when the page scrolls or a card lifts.
      window.addEventListener('scroll', function () {
        if (primed && !frame) frame = requestAnimationFrame(paint);
      }, { passive: true });
    })();

    // ---- Project panel + URL routing ---------------------------------------
    // Each project opens at #<project-slug>, so it can be linked to directly and
    // the Back button closes it. Section links (#about etc.) just scroll.
    (function projectPanel() {
      var dlg = document.getElementById('project-panel');
      var P = window.SiteProjects;
      if (!dlg || !P) return;
      var pushed = false;      // did we add the current #hash to history?
      var returnTo = null;     // where to put focus back after closing

      function track(hash) {   // visitor stats (no-op unless GoatCounter loaded)
        if (window.goatcounter && window.goatcounter.count) {
          window.goatcounter.count({ path: location.pathname + hash, title: hash.slice(1) });
        }
      }
      function slugFromHash() { return decodeURIComponent(location.hash.slice(1)); }

      function route() {
        var slug = slugFromHash();
        if (P.has(slug)) {
          P.fill(slug);
          if (!dlg.open) dlg.showModal();
          dlg.setAttribute('tabindex', '-1');
          dlg.focus();
          dlg.scrollTop = 0;
        } else if (dlg.open) {
          dlg.dataset.routerClose = '1';
          dlg.close();
        }
      }

      document.addEventListener('click', function (e) {
        var trigger = e.target.closest('[data-open]');
        if (!trigger || !P.has(trigger.dataset.open)) return;
        var url = '#' + trigger.dataset.open;
        returnTo = trigger;
        track(url);
        if (dlg.open) history.replaceState(null, '', url);
        else { history.pushState(null, '', url); pushed = true; }
        route();
      });
      window.addEventListener('popstate', function () { pushed = false; route(); });

      // Close: Esc (native), the ×, or a clean click outside.
      dlg.querySelector('.panel-close').addEventListener('click', function () { dlg.close(); });
      var pressedOutside = false;
      function outside(e) {
        var r = dlg.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      }
      dlg.addEventListener('pointerdown', function (e) { pressedOutside = outside(e); });
      dlg.addEventListener('click', function (e) {
        if (pressedOutside && outside(e)) dlg.close();
        pressedOutside = false;
      });
      dlg.addEventListener('close', function () {
        if (returnTo) { returnTo.focus({ preventScroll: true }); returnTo = null; }
        if (dlg.dataset.routerClose) { delete dlg.dataset.routerClose; return; }
        // User closed it: drop the #slug without jumping the page.
        if (pushed) { pushed = false; history.back(); }
        else history.replaceState(null, '', location.pathname + location.search);
      });

      // Direct link, e.g. yoursite/#word-association-therapy-app
      if (P.has(slugFromHash())) route();
    })();

    // ---- Footer year --------------------------------------------------------
    document.getElementById('year').textContent = new Date().getFullYear();
  };
})();
