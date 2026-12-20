(function () {
  'use strict';

  var root = document.documentElement;

  function store(key, val) { try { localStorage.setItem(key, val); } catch (e) {} }
  function jumpTo(y) { window.scrollTo({ top: y, behavior: 'instant' }); }

  // ---- Scroll position on refresh -----------------------------------------
  // The page is hidden until /content has loaded, so the browser's own restore
  // would land on a half-built page. Remember the position here and put it back
  // in SiteInit once everything is in place.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.addEventListener('pagehide', function () {
    try { sessionStorage.setItem('scrollY', String(window.scrollY)); } catch (e) {}
  });
  function notifyColours() { document.dispatchEvent(new Event('colourschange')); }

  // ---- Theme -----------------------------------------------------------------
  // First visit: follow the device's light/dark setting (and keep following it).
  // Once you press a toggle, your choice is remembered and wins.
  function currentTheme() { return root.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }
  function syncTheme() {
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = getComputedStyle(root).getPropertyValue('--bg').trim();
    document.querySelectorAll('.theme-label').forEach(function (n) {
      n.textContent = currentTheme() === 'dark' ? 'Light mode' : 'Dark mode';
    });
  }
  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    syncTheme();
    notifyColours();
  }
  // Cross-fade the whole page between the two themes (View Transitions; the
  // timing is in style.css). Browsers without it, or with reduced motion on,
  // just switch.
  function setTheme(t) {
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      applyTheme(t); return;
    }
    document.startViewTransition(function () { applyTheme(t); });
  }
  document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
    b.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      store('theme', next);
      setTheme(next);
    });
  });
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', function (e) {
    var saved = null;
    try { saved = localStorage.getItem('theme'); } catch (err) {}
    if (!saved) setTheme(e.matches ? 'light' : 'dark');
  });
  syncTheme();

  // ---- Phone menu ------------------------------------------------------------
  (function menu() {
    var btn = document.querySelector('.menu-toggle');
    var nav = document.querySelector('.nav');
    function set(open) {
      btn.setAttribute('aria-expanded', open);
      nav.classList.toggle('menu-open', open);
    }
    function isOpen() { return btn.getAttribute('aria-expanded') === 'true'; }
    btn.addEventListener('click', function () { set(!isOpen()); });
    // Any link in the bar or menu (a section, or your name back to the top) closes
    // it; the theme button leaves it open so you can see the change.
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen()) { set(false); btn.focus(); }
    });
    document.addEventListener('click', function (e) {
      if (isOpen() && !nav.contains(e.target)) set(false);
    });
    window.matchMedia('(min-width: 721px)').addEventListener('change', function (e) { if (e.matches) set(false); });
  })();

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

    // The underline follows the section in the middle of the screen. After you
    // click a section link it goes straight to that section and holds there until
    // the scroll settles, so it doesn't flick across the sections passed on the way.
    var links = {};
    document.querySelectorAll('.nav-links a').forEach(function (a) { links[a.hash.slice(1)] = a; });
    var sections = [].slice.call(document.querySelectorAll('main > section[id]'));
    var navLock = false, settleTimer = null, maxTimer = null;
    function setActive(id) {
      Object.keys(links).forEach(function (k) { links[k].classList.toggle('is-active', k === id); });
    }
    function sectionInView() {
      var y = window.innerHeight * 0.45;
      for (var i = 0; i < sections.length; i++) {
        var r = sections[i].getBoundingClientRect();
        if (r.top <= y && r.bottom > y) return sections[i].id;
      }
      return null;
    }
    function track() { if (!navLock) setActive(sectionInView()); }
    function unlock() {
      clearTimeout(settleTimer); clearTimeout(maxTimer);
      navLock = false;
      track();
    }
    // Called by the in-page link handler below.
    function lockNavTo(id) {
      setActive(id);
      navLock = true;
      clearTimeout(settleTimer); clearTimeout(maxTimer);
      settleTimer = setTimeout(unlock, 200);   // if it never scrolls (already there)
      maxTimer = setTimeout(unlock, 2000);     // safety net
    }
    var trackFrame = null;
    window.addEventListener('scroll', function () {
      if (navLock) {   // still moving: wait until 150ms without scrolling
        clearTimeout(settleTimer);
        settleTimer = setTimeout(unlock, 150);
        return;
      }
      if (!trackFrame) trackFrame = requestAnimationFrame(function () { trackFrame = null; track(); });
    }, { passive: true });
    window.addEventListener('resize', track);
    track();

    // ---- Pinned About heading ------------------------------------------------
    // The About heading and photo stay put while you read the bio. In Safari an
    // always-sticky element is drawn separately and only once it's on screen, so
    // it popped in late each time it scrolled back into view. Instead it's only
    // made sticky once it's already on screen (so already drawn), at a point
    // where that causes no jump, and goes back to normal once the section has
    // left the screen.
    (function pinAbout() {
      var aside = document.querySelector('#about .split-aside'), split = document.querySelector('#about .split');
      if (!aside || !split) return;
      var mode = 'start', queued = false;   // 'start' | 'pinned' | 'end'
      function setMode(m) {
        mode = m;
        aside.classList.toggle('is-pinned', m === 'pinned');
        aside.classList.toggle('at-end', m === 'end');
      }
      function check() {
        queued = false;
        if (getComputedStyle(split).gridTemplateColumns.split(' ').length < 2) { if (mode !== 'start') setMode('start'); return; }
        var r = split.getBoundingClientRect(), vh = window.innerHeight;
        // Off screen: rest it, unpinned, where sticky would have left it (the
        // bottom of the section if you've scrolled past, else the top). Unseen.
        if (r.bottom <= 0) { if (mode !== 'end') setMode('end'); return; }
        if (r.top >= vh) { if (mode !== 'start') setMode('start'); return; }
        // On screen: pin. In a normal scroll the first frame it's on screen is
        // always one where pinning doesn't move it (coming down, it's still below
        // the stick line; coming back up, it's resting where sticky leaves it).
        // After a jump or a very fast scroll (e.g. the About link from further
        // down) it lands where it belongs, while everything else is moving too.
        if (mode !== 'pinned') setMode('pinned');
      }
      function queue() { if (!queued) { queued = true; requestAnimationFrame(check); } }
      window.addEventListener('scroll', queue, { passive: true });
      window.addEventListener('resize', queue);
      check();
    })();

    // ---- Scroll reveal -------------------------------------------------------
    var reveal = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var n = e.target;
        n.classList.add('is-in');
        reveal.unobserve(n);
        // Once faded in, drop the reveal styles so it's an ordinary element
        // again (no leftover layer for the browser to re-draw on later passes).
        setTimeout(function () { n.classList.remove('reveal', 'is-in'); n.style.transitionDelay = ''; }, 1500);
      });
    // Start as soon as any of it reaches the screen, so it's fading while it
    // comes into view rather than sitting invisible in plain sight first.
    }, { rootMargin: '0px 0px 0px 0px' });
    document.querySelectorAll('.reveal').forEach(function (n) { reveal.observe(n); });

    // ---- Project card border light -----------------------------------------
    // One pointer position drives every card, so the light flows across the gaps
    // between them; it trails the cursor slightly for smoothness. It's on whenever
    // the cursor is within the light's reach (--glow-reach in style.css) of the
    // grid, so it shows as you approach the cards, not only once you're over them.
    (function borderLight() {
      var grid = document.getElementById('project-cards');
      var cards = grid.querySelectorAll('.card');
      var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var target = { x: 0, y: 0 }, pos = { x: 0, y: 0 };
      var frame = null, primed = false, on = false, mouse = null;
      var EASE = reduceMotion ? 1 : 0.2;

      function reach() { return parseFloat(getComputedStyle(grid).getPropertyValue('--glow-reach')) || 200; }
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
      function setOn(v) {
        if (v === on) return;
        on = v;
        grid.classList.toggle('glow-on', v);
        if (!v) primed = false;
      }
      // Is the cursor within reach of the grid? (distance to its rectangle)
      function update() {
        if (!mouse) return setOn(false);
        var r = grid.getBoundingClientRect();
        var dx = Math.max(r.left - mouse.x, 0, mouse.x - r.right);
        var dy = Math.max(r.top - mouse.y, 0, mouse.y - r.bottom);
        if (Math.hypot(dx, dy) > reach()) return setOn(false);
        target.x = mouse.x; target.y = mouse.y;
        if (!primed) { pos.x = target.x; pos.y = target.y; primed = true; } // no swoop-in from 0,0
        setOn(true);
        if (!frame) frame = requestAnimationFrame(paint);
      }
      document.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        mouse = { x: e.clientX, y: e.clientY };
        update();
      }, { passive: true });
      // Cursor left the window.
      document.addEventListener('mouseout', function (e) {
        if (!e.relatedTarget) { mouse = null; update(); }
      });
      // The page scrolls (or cards move) under a still cursor.
      window.addEventListener('scroll', update, { passive: true });
    })();

    // ---- Projects: two rows, then "Show all" -------------------------------
    // How many cards fit in ROWS rows depends on the screen width (the grid has
    // 1–3 columns), so this is worked out again whenever the window resizes.
    // Opening/closing animates the grid's height while the cards fade.
    (function projectsMore() {
      var ROWS = 2;          // rows shown before "Show all"
      var MIN_SINGLE = 3;    // on a one-column (phone) layout, show this many
      var DURATION = 550;    // ms for the open/close animation

      var grid = document.getElementById('project-cards');
      var wrap = document.querySelector('.cards-more');
      var toggle = document.getElementById('projects-toggle');
      var items = [].slice.call(grid.children);
      var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var open = false, animating = false, shown = 0;

      function columns() {
        return getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length || 1;
      }
      function label() {
        toggle.textContent = open ? 'Show fewer' : 'Show all ' + items.length + ' projects';
        toggle.setAttribute('aria-expanded', open);
      }
      // Set which cards show for the current width, without animating.
      function layout() {
        if (animating) return;
        var c = columns();
        shown = c === 1 ? MIN_SINGLE : c * ROWS;
        var extra = items.length > shown;
        wrap.hidden = !extra;
        if (!extra) open = false;
        items.forEach(function (li, i) { li.hidden = !open && i >= shown; });
        label();
      }
      function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
      // Animate the grid's height (and optionally the scroll position) together.
      function animate(from, to, scrollDelta, done) {
        var root = document.documentElement, y0 = window.scrollY, t0 = null;
        animating = true;
        grid.style.overflow = 'hidden';
        root.style.overflowAnchor = 'none';   // we steer the scroll ourselves
        grid.style.height = from + 'px';
        requestAnimationFrame(function step(now) {
          if (t0 === null) t0 = now;
          var k = Math.min(1, (now - t0) / DURATION), e = ease(k);
          grid.style.height = (from + (to - from) * e) + 'px';
          if (scrollDelta) jumpTo(y0 + scrollDelta * e);
          if (k < 1) return requestAnimationFrame(step);
          grid.style.height = grid.style.overflow = root.style.overflowAnchor = '';
          animating = false;
          done();
        });
      }

      toggle.addEventListener('click', function () {
        if (animating) return;
        var extras = items.slice(shown);
        var from = grid.getBoundingClientRect().height;
        open = !open;
        label();
        if (reduceMotion) return layout();

        if (open) {
          // Show them in their faded-out state, measure, then let them fade in.
          extras.forEach(function (li) { li.hidden = false; li.classList.add('is-out', 'is-in'); });
          var to = grid.getBoundingClientRect().height;
          grid.style.height = from + 'px';
          void grid.offsetHeight;
          extras.forEach(function (li) { li.classList.remove('is-out'); });
          animate(from, to, 0, function () {});
        } else {
          var to2 = items[shown - 1].getBoundingClientRect().bottom - grid.getBoundingClientRect().top;
          // If the button is on screen, scroll with it so it stays under the cursor.
          var r = toggle.getBoundingClientRect();
          var inView = r.top < window.innerHeight && r.bottom > 0;
          extras.forEach(function (li) { li.classList.add('is-out'); });
          animate(from, to2, inView ? -(from - to2) : 0, function () {
            extras.forEach(function (li) { li.hidden = true; li.classList.remove('is-out'); });
          });
        }
      });

      var pending = false;
      window.addEventListener('resize', function () {
        if (pending) return;
        pending = true;
        requestAnimationFrame(function () { pending = false; layout(); });
      });
      layout();
    })();

    // ---- Work rows: slide open/closed -------------------------------------
    // The rows are <details>, which open instantly. This animates the details'
    // height and fades them; clicking again mid-way reverses from where it is.
    (function workRows() {
      var DURATION = 380;   // ms
      var EASING = 'cubic-bezier(.2, .8, .2, 1)';
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      document.querySelectorAll('#work-all details.work-row').forEach(function (row) {
        var summary = row.querySelector('summary');
        var body = row.querySelector('.work-body');
        var anim = null;

        summary.addEventListener('click', function (e) {
          e.preventDefault();
          var closing = row.open && !row.classList.contains('is-closing');
          // Start from wherever it is now (mid-animation or at rest).
          var start = row.open ? body.getBoundingClientRect().height : 0;
          var startOpacity = anim ? getComputedStyle(body).opacity : (row.open ? 1 : 0);
          if (anim) anim.cancel();

          row.classList.toggle('is-closing', closing);
          if (!closing) row.open = true;
          var pad = getComputedStyle(body).paddingBottom;
          var full = body.scrollHeight;   // includes the bottom padding

          body.style.overflow = 'hidden';
          anim = body.animate([
            { height: start + 'px', opacity: startOpacity, paddingBottom: start ? pad : '0px' },
            { height: (closing ? 0 : full) + 'px', opacity: closing ? 0 : 1, paddingBottom: closing ? '0px' : pad }
          ], { duration: DURATION, easing: EASING });
          anim.onfinish = function () {
            if (closing) { row.open = false; row.classList.remove('is-closing'); }
            body.style.overflow = '';
            anim = null;
          };
        });
      });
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
      var byPointer = false;   // opened by mouse/touch (not keyboard)?
      var scrollAtOpen = null; // where the page was when the panel opened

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
        byPointer = e.detail > 0;   // keyboard Enter/Space clicks have detail 0
        if (!dlg.open) scrollAtOpen = window.scrollY;
        track(url);
        if (dlg.open) history.replaceState(null, '', url);
        else { history.pushState(null, '', url); pushed = true; }
        route();
      });
      window.addEventListener('popstate', function () { pushed = false; route(); restore(); });
      // Closing returns to exactly where the page was: going back in history must
      // not scroll to a section the URL happened to name before.
      function restore() {
        if (dlg.open || scrollAtOpen === null) return;
        var y = scrollAtOpen;
        jumpTo(y);
        requestAnimationFrame(function () { jumpTo(y); });  // after any browser scroll
        scrollAtOpen = null;
      }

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
        // Put focus back on the card, but only show the focus ring to keyboard
        // users: after a mouse/touch open it would linger as a stray outline.
        if (returnTo) {
          var card = returnTo;
          returnTo = null;
          if (byPointer) {
            card.classList.add('no-ring');
            card.addEventListener('blur', function () { card.classList.remove('no-ring'); }, { once: true });
          }
          card.focus({ preventScroll: true, focusVisible: !byPointer });
        }
        if (dlg.dataset.routerClose) { delete dlg.dataset.routerClose; return; }
        // User closed it: drop the #slug without jumping the page.
        if (pushed) { pushed = false; history.back(); }   // restore() runs on popstate
        else { history.replaceState(null, '', location.pathname + location.search); restore(); }
      });

      // Direct link, e.g. yoursite/#word-association-therapy-app
      if (P.has(slugFromHash())) route();
    })();

    // ---- In-page links (#about, #projects, …) -----------------------------------
    // Smooth-scroll there without adding a history entry, so the URL stays clean
    // and Back/closing a project never jumps to a section clicked earlier.
    var reduceMotionNav = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest('a[href^="#"]');
      if (!a || a.classList.contains('skip')) return;
      var target = document.getElementById(a.getAttribute('href').slice(1));
      if (!target || target.tagName === 'DIALOG') return;
      e.preventDefault();
      var how = reduceMotionNav ? 'instant' : 'smooth';
      // #top (your name in the bar) goes right to the top of the page; scrolling
      // to the hero itself would leave the sticky bar covering its top.
      lockNavTo(target.id);
      if (target.id === 'top') window.scrollTo({ top: 0, behavior: how });
      else target.scrollIntoView({ behavior: how });
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    });

    // ---- Initial scroll position -------------------------------------------------
    // Refresh / Back from another page: where you were. A link to a section
    // (yoursite/#work): that section. Otherwise the top.
    (function initialScroll() {
      var saved = null;
      try { saved = sessionStorage.getItem('scrollY'); sessionStorage.removeItem('scrollY'); } catch (e) {}
      var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
      var returning = nav && (nav.type === 'reload' || nav.type === 'back_forward');
      var hashTarget = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (returning && saved !== null) jumpTo(+saved);
      else if (hashTarget && hashTarget.tagName !== 'DIALOG') hashTarget.scrollIntoView({ behavior: 'instant' });
    })();

    // ---- Footer year --------------------------------------------------------
    document.getElementById('year').textContent = new Date().getFullYear();
  };
})();
