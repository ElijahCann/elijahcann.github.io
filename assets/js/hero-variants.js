/*
 * TEMPORARY: three candidate hero headings to compare. Pick one with the
 * switcher in the bottom-left corner, or with ?hero=a|c|e in the URL.
 * Once one is chosen, it moves into index.html/content.js and this file goes.
 */
(function () {
  'use strict';

  var VARIANTS = {
    a: 'Name as headline, tagline as subtitle',
    c: 'Name + tagline, equal size',
    e: 'Name + tagline, tagline at 70%'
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
    } else {  // c and e share markup; style.css sizes the second line
      h1.appendChild(el('span', 'hv-l1', name));
      h1.appendChild(el('span', 'hv-l2', tag));
      head.appendChild(h1);
      if (sub) head.appendChild(el('p', 'hv-sub', sub));
    }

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
