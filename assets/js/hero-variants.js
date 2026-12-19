/*
 * TEMPORARY: four candidate hero headings to compare. Pick one with the
 * switcher in the bottom-left corner, or with ?hero=a|b|c|d in the URL.
 * Once one is chosen, it moves into index.html/content.js and this file goes.
 */
(function () {
  'use strict';

  var VARIANTS = {
    a: 'Name as headline',
    b: 'One sentence',
    c: 'Name + tagline, equal size',
    d: 'Research question'
  };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function current() {
    var v = new URLSearchParams(location.search).get('hero');
    return VARIANTS[v] ? v : 'a';
  }
  function lowerFirst(s) { return s ? s.charAt(0).toLowerCase() + s.slice(1) : s; }

  function render() {
    var p = window.SiteProfile;
    var head = document.getElementById('hero-head');
    if (!p || !head) return;
    var v = current();
    var name = String(p.name || '').trim();
    var lines = String(p.tagline || '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    var tag = lines[0] || '', sub = lines[1] || '';

    head.className = 'hero-head hv-' + v;
    head.textContent = '';
    var h1 = el('h1');
    h1.id = 'hero-title';

    if (v === 'a') {
      h1.textContent = name;
      head.appendChild(h1);
      head.appendChild(el('p', 'hv-tag', tag));
      if (sub) head.appendChild(el('p', 'hv-sub', sub));
    } else if (v === 'b') {
      h1.appendChild(el('strong', null, name));
      h1.appendChild(document.createTextNode(
        ' researches ' + lowerFirst(tag) + ', alongside a Maths & Computing degree at Imperial.'));
      head.appendChild(h1);
    } else if (v === 'c') {
      h1.appendChild(el('span', 'hv-l1', name));
      h1.appendChild(el('span', 'hv-l2', tag));
      head.appendChild(h1);
      if (sub) head.appendChild(el('p', 'hv-sub', sub));
    } else {
      head.appendChild(el('p', 'hv-kicker', name));
      h1.textContent = 'What can be proved about opaque systems?';
      head.appendChild(h1);
      head.appendChild(el('p', 'hv-sub', [tag, 'Imperial, London'].filter(Boolean).join(' · ')));
    }
    // D's headline is the teaser's question, so don't repeat the teaser under it.
    var teaser = document.getElementById('about-teaser');
    if (teaser) teaser.hidden = v === 'd';

    document.querySelectorAll('.hv-switch button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.v === v);
    });
  }

  // Floating switcher
  var bar = el('div', 'hv-switch');
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Hero heading variant');
  bar.appendChild(el('span', 'hv-switch-label', 'Hero'));
  Object.keys(VARIANTS).forEach(function (k) {
    var b = el('button', null, k.toUpperCase());
    b.type = 'button';
    b.dataset.v = k;
    b.title = VARIANTS[k];
    b.addEventListener('click', function () {
      var u = new URL(location.href);
      u.searchParams.set('hero', k);
      history.replaceState(null, '', u);
      render();
    });
    bar.appendChild(b);
  });
  document.addEventListener('DOMContentLoaded', function () { document.body.appendChild(bar); });

  window.renderHeroVariant = render;
})();
