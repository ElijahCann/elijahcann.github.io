(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var PREVIEW_COUNT = 3; // projects shown on the home grid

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

  // ---- Projects (from assets/js/projects.js) -----------------------------
  (function renderProjects() {
    var projects = window.PROJECTS || [];

    function row(p, i, withYear) {
      var li = el('li');
      var b = el('button');
      b.dataset.open = p.slug;
      b.appendChild(el('span', 'p-num mono', pad(i + 1)));
      var body = el('span', 'p-body');
      body.appendChild(el('strong', null, p.title));
      body.appendChild(el('span', null, p.summary));
      b.appendChild(body);
      if (withYear) b.appendChild(el('span', 'p-year mono', p.year != null ? String(p.year) : ''));
      var arrow = el('span', 'p-arrow', '→');
      arrow.setAttribute('aria-hidden', 'true');
      b.appendChild(arrow);
      li.appendChild(b);
      return li;
    }

    var preview = document.getElementById('project-preview');
    var all = document.getElementById('project-all');
    projects.forEach(function (p, i) {
      if (i < PREVIEW_COUNT) preview.appendChild(row(p, i, false));
      all.appendChild(row(p, i, true));
    });

    if (projects.length > PREVIEW_COUNT) {
      document.getElementById('see-all').hidden = false;
      document.getElementById('project-count').textContent = '(' + projects.length + ')';
    }

    // One panel per project.
    var host = document.getElementById('project-panels');
    projects.forEach(function (p, i) {
      var d = el('dialog', 'panel');
      d.id = 'dlg-' + p.slug;
      d.setAttribute('aria-labelledby', 'h-' + p.slug);
      var close = el('button', 'panel-close', '×');
      close.setAttribute('aria-label', 'Close');
      d.appendChild(close);
      d.appendChild(el('span', 'label', 'Project ' + pad(i + 1) + (p.year != null ? ' · ' + p.year : '')));
      var h = el('h2', null, p.title);
      h.id = 'h-' + p.slug;
      d.appendChild(h);
      (p.body || []).forEach(function (para) { d.appendChild(el('p', null, para)); });
      if (p.tags && p.tags.length) {
        var ul = el('ul', 'tag-list');
        p.tags.forEach(function (t) { ul.appendChild(el('li', null, t)); });
        d.appendChild(ul);
      }
      var links = (p.links || (p.link ? [p.link] : [])).filter(function (l) { return l && l.url; });
      if (links.length) {
        var foot = el('p', 'panel-foot');
        links.forEach(function (l, n) {
          if (n) foot.appendChild(el('span', 'link-sep', '·'));
          var a = el('a', null, (l.label || 'View project') + ' ↗');
          a.href = l.url;
          a.target = '_blank';
          a.rel = 'noopener';
          foot.appendChild(a);
        });
        d.appendChild(foot);
      }
      host.appendChild(d);
    });
  })();

  // ---- Work history (from assets/js/work.js) ----------------------------
  (function renderWork() {
    var work = window.WORK || [];
    var PREVIEW = 3;   // entries on the tile
    var FULL = 5;      // per panel section, before the rest collapse into "Earlier"

    function yearsShort(e) {           // tile: 2024–  ·  2022–24  ·  2024
      if (e.end == null) return e.start + '–';
      if (e.end === e.start) return String(e.start);
      var same = String(e.start).slice(0, 2) === String(e.end).slice(0, 2);
      return e.start + '–' + (same ? String(e.end).slice(2) : e.end);
    }
    function yearsLong(e) {            // panel: 2024 — Present  ·  2022 — 2024
      if (e.end === e.start) return String(e.start);
      return e.start + ' — ' + (e.end == null ? 'Present' : e.end);
    }
    function orgNode(e) {
      if (!e.link) return document.createTextNode(e.org);
      var a = el('a', null, e.org);
      a.href = e.link; a.target = '_blank'; a.rel = 'noopener';
      return a;
    }

    // Tile
    var preview = document.getElementById('work-preview');
    work.slice(0, PREVIEW).forEach(function (e) {
      var li = el('li');
      var body = el('span', 'p-body');
      body.appendChild(el('strong', null, e.title));
      body.appendChild(el('span', null, e.org));
      li.appendChild(body);
      li.appendChild(el('span', 'mono', yearsShort(e)));
      preview.appendChild(li);
    });

    // Panel
    var host = document.getElementById('work-all');
    [['experience', 'Experience'], ['education', 'Education']].forEach(function (sec) {
      var items = work.filter(function (e) { return e.type === sec[0]; });
      if (!items.length) return;
      host.appendChild(el('h3', 'tl-heading', sec[1]));

      var ol = el('ol', 'timeline');
      items.slice(0, FULL).forEach(function (e) {
        var li = el('li');
        li.appendChild(el('span', 'mono', yearsLong(e)));
        var div = el('div');
        var h = el('h3', null, e.title + ' ');
        var at = el('span', 'at', '@ ');
        at.appendChild(orgNode(e));
        h.appendChild(at);
        div.appendChild(h);
        if (e.summary) div.appendChild(el('p', null, e.summary));
        li.appendChild(div);
        ol.appendChild(li);
      });
      host.appendChild(ol);

      var older = items.slice(FULL);
      if (older.length) {
        host.appendChild(el('h4', 'tl-earlier', 'Earlier'));
        var ul = el('ul', 'timeline-compact');
        older.forEach(function (e) {
          var li = el('li');
          var t = el('span', null, e.title + ' · ');
          t.appendChild(orgNode(e));
          li.appendChild(t);
          li.appendChild(el('span', 'mono', yearsShort(e)));
          ul.appendChild(li);
        });
        host.appendChild(ul);
      }
    });
  })();

  // ---- Grid-wide cursor glow ---------------------------------------------
  // One pointer position drives every tile, so the edge light flows across the
  // gaps between tiles. It trails the cursor slightly (lerp) for smoothness.
  // Keyboard focus moves the light to the focused tile too.
  (function glow() {
    var grid = document.querySelector('.bento');
    var tiles = grid.querySelectorAll('.tile');
    var target = { x: 0, y: 0 }, pos = { x: 0, y: 0 };
    var frame = null, primed = false, pointerInside = false;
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
    function aim(x, y) {
      target.x = x; target.y = y;
      if (!primed) { pos.x = x; pos.y = y; primed = true; } // no swoop-in from 0,0
      grid.classList.add('glow-on');
      if (!frame) frame = requestAnimationFrame(paint);
    }

    grid.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      pointerInside = true;
      aim(e.clientX, e.clientY);
    });
    grid.addEventListener('pointerleave', function () {
      pointerInside = false;
      grid.classList.remove('glow-on');
      primed = false;
    });

    grid.addEventListener('focusin', function (e) {
      if (pointerInside || !e.target.matches(':focus-visible')) return;
      var r = e.target.getBoundingClientRect();
      aim(r.left + r.width / 2, r.top + r.height / 2);
    });
    grid.addEventListener('focusout', function (e) {
      if (pointerInside || grid.contains(e.relatedTarget)) return;
      grid.classList.remove('glow-on');
      primed = false;
    });

    // Tiles move under a stationary cursor when the page scrolls.
    window.addEventListener('scroll', function () {
      if (primed && !frame) frame = requestAnimationFrame(paint);
    }, { passive: true });
  })();

  // ---- Panels + URL routing ----------------------------------------------
  // Every panel has its own URL (#about, #work, #projects, #<project-slug>),
  // so panels can be linked to directly and the Back button closes them.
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

    function route(originEl) {
      var name = decodeURIComponent(location.hash.slice(1));
      if (dialogs[name]) openPanel(name, originEl);
      else closeAll();
    }

    // Open: clicking anything with data-open="<name>".
    document.addEventListener('click', function (e) {
      var trigger = e.target.closest('[data-open]');
      if (!trigger || !dialogs[trigger.dataset.open]) return;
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

  // ---- Email: decode (anti-scraping) + copy button ----------------------
  // The address is stored base64-encoded and reversed in data-e, so it never
  // appears in the page source as name@domain.
  (function email() {
    var btn = document.querySelector('.copy-email');
    var link = document.querySelector('.contact-link');
    if (!btn || !link || !link.dataset.e) return;
    var email = atob(link.dataset.e).split('').reverse().join('');
    link.href = 'mailto:' + email;
    var label = btn.querySelector('.copy-label');
    var timer;
    function done(ok) {
      label.textContent = ok ? 'Copied' : email;   // if copying fails, show it to copy by hand
      clearTimeout(timer);
      timer = setTimeout(function () { label.textContent = 'Copy'; }, ok ? 1600 : 6000);
    }
    btn.addEventListener('click', function () {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(email).then(function () { done(true); }, fallback);
      } else fallback();
    });
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = email; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      done(ok);
    }
  })();

  // ---- Footer year --------------------------------------------------------
  document.getElementById('year').textContent = new Date().getFullYear();
})();
