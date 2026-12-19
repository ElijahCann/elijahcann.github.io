(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function store(key, val) { try { localStorage.setItem(key, val); } catch (e) {} }
  function notifyColours() { document.dispatchEvent(new Event('colourschange')); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function pad(n) { return String(n).padStart(2, '0'); }

  // ---- Theme toggle -------------------------------------------------------
  function currentTheme() {
    return root.getAttribute('data-theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }
  document.querySelector('.theme-toggle').addEventListener('click', function () {
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    store('theme', next);
    notifyColours();
  });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', notifyColours);

  // Everything below runs once content.js has filled the page from /content.
  var started = false;
  window.SiteInit = function () {
    if (started) return;
    started = true;

    // ---- Border light -------------------------------------------------------
    // One pointer position drives every tile, so the light flows across the gaps
    // between them. It trails the cursor slightly for smoothness.
    (function borderLight() {
      var grid = document.querySelector('.bento');
      var tiles = grid.querySelectorAll('.tile');
      var target = { x: 0, y: 0 }, pos = { x: 0, y: 0 };
      var frame = null, primed = false;
      var EASE = reduceMotion ? 1 : 0.2;

      function paint() {
        pos.x += (target.x - pos.x) * EASE;
        pos.y += (target.y - pos.y) * EASE;
        tiles.forEach(function (tile) {
          var r = tile.getBoundingClientRect();
          tile.style.setProperty('--mx', (pos.x - r.left) + 'px');
          tile.style.setProperty('--my', (pos.y - r.top) + 'px');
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
      // Tiles move under a stationary cursor when the page scrolls.
      window.addEventListener('scroll', function () {
        if (primed && !frame) frame = requestAnimationFrame(paint);
      }, { passive: true });
    })();

    // ---- Panels + URL routing ----------------------------------------------
    // Every panel has its own URL (#about, #work, #projects), so panels can be
    // linked to directly and the Back button closes them. #<project-slug> opens
    // the Projects panel with that project expanded.
    (function panels() {
      var dialogs = {};
      document.querySelectorAll('dialog.panel').forEach(function (d) {
        dialogs[d.id.replace(/^dlg-/, '')] = d;
      });

      var pushed = false;     // did we add the current #hash entry to history?

      function openPanel(name, originEl) {
        var dlg = dialogs[name];
        if (!dlg || dlg.open) return;
        closeAll();
        dlg.showModal();
        // Focus the panel itself, not the × (which would show a focus ring on open).
        dlg.setAttribute('tabindex', '-1');
        dlg.focus();
        // Grow the panel out of whatever was clicked (or the centre on direct links).
        var d = dlg.getBoundingClientRect();
        var t = originEl ? originEl.getBoundingClientRect()
                         : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
        dlg.style.transformOrigin =
          (t.left + t.width / 2 - d.left) + 'px ' + (t.top + t.height / 2 - d.top) + 'px';
      }
      function closeAll() {
        Object.keys(dialogs).forEach(function (k) {
          var d = dialogs[k];
          if (!d.open) return;
          // The 'close' event fires asynchronously, so mark the dialog itself
          // rather than using a flag that would be reset before it arrives.
          d.dataset.routerClose = '1';
          d.close();
        });
      }
      function anyOpen() {
        return Object.keys(dialogs).some(function (k) { return dialogs[k].open; });
      }
      // Visitor stats: count each panel opened, e.g. "/#about" (no-op unless GoatCounter is enabled in index.html).
      function track(hash) {
        if (window.goatcounter && window.goatcounter.count) {
          window.goatcounter.count({ path: location.pathname + hash, title: hash.slice(1) });
        }
      }

      // Projects panel: one project expanded at a time.
      function projectRow(slug) {
        return slug ? document.querySelector('#project-all [data-project="' + CSS.escape(slug) + '"]') : null;
      }
      function expand(li, scroll) {
        document.querySelectorAll('#project-all > li').forEach(function (other) {
          var on = other === li;
          other.classList.toggle('is-open', on);
          other.querySelector('.p-toggle').setAttribute('aria-expanded', on);
        });
        // wait for the slide-open to finish before bringing it into view
        if (li && scroll) setTimeout(function () { li.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 320);
      }
      function isRoute(name) { return !!(dialogs[name] || projectRow(name)); }

      function route(originEl) {
        var name = decodeURIComponent(location.hash.slice(1));
        var li = projectRow(name);
        if (li) { openPanel('projects', originEl); expand(li, true); }
        else if (dialogs[name]) { openPanel(name, originEl); if (name === 'projects') expand(null); }
        else closeAll();
      }

      document.getElementById('project-all').addEventListener('click', function (e) {
        var b = e.target.closest('.p-toggle');
        if (!b) return;
        var li = b.closest('li'), opening = !li.classList.contains('is-open');
        expand(opening ? li : null, false);
        var url = '#' + (opening ? li.dataset.project : 'projects');
        if (opening) track(url);
        history.replaceState(null, '', url);
      });

      // Open: clicking anything with data-open="<name>".
      document.addEventListener('click', function (e) {
        var trigger = e.target.closest('[data-open]');
        if (!trigger || !isRoute(trigger.dataset.open)) return;
        var url = '#' + trigger.dataset.open;
        track(url);
        if (anyOpen()) history.replaceState(null, '', url);       // panel → panel: swap
        else { history.pushState(null, '', url); pushed = true; }  // grid → panel: new entry
        route(trigger);
      });

      // Back / Forward.
      window.addEventListener('popstate', function () { pushed = false; route(null); });

      // Close: Esc (native), the ×, or a clean click outside.
      Object.keys(dialogs).forEach(function (k) {
        var dlg = dialogs[k];
        dlg.querySelector('.panel-close').addEventListener('click', function () { dlg.close(); });

        // Backdrop click only when the press AND release both land outside the
        // panel, so a text-selection drag that ends outside doesn't close it.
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

        // User-initiated close: drop the #hash from the URL.
        dlg.addEventListener('close', function () {
          if (dlg.dataset.routerClose) { delete dlg.dataset.routerClose; return; }
          if (pushed) { pushed = false; history.back(); }
          else history.replaceState(null, '', location.pathname + location.search);
        });
      });

      route(null); // direct link, e.g. yoursite/#about
    })();

    // ---- Footer year --------------------------------------------------------
    document.getElementById('year').textContent = new Date().getFullYear();
  };
})();
