/*
 * TEMPORARY: compare colour sets for the project cards. Pick one in the box in
 * the bottom-left corner, or with ?palette=<key> in the URL. Each card takes
 * the next colour in the set (tag + border light). Once one is chosen it moves
 * into style.css and this file goes.
 *
 * Every set has a dark and a light version. Unless marked raw, the colours
 * within a set share one lightness and saturation (OKLCH), so they read as a family.
 */
(function () {
  'use strict';

  var PALETTES = {
    even: {
      label: 'Even spacing (current)',
      note: 'Six hues 45° apart, no greens',
      dark:  ['#eda6c1', '#a1bdf9', '#d8ba79', '#77cce6', '#f1aa92', '#d0aeea'],
      light: ['#954f6c', '#4c67a3', '#836412', '#13748d', '#99533b', '#7b5894']
    },
    raw: {
      label: 'Everrose, raw',
      note: 'Your palette unadjusted: faded red, orange, yellow, blue, purple, bright purple (light: dim family; low contrast on cream)',
      dark:  ['#e67e80', '#7fbbb3', '#dbbc7f', '#d699b6', '#e69875', '#AA93CE'],
      light: ['#da6362', '#5a93a2', '#bf983d', '#d699b6', '#d77f48', '#AA93CE']
    },
    four: {
      label: 'Everrose four, matched',
      note: 'Red, yellow, azure, purple at one lightness (the earlier set)',
      dark:  ['#eaabaa', '#92c5ea', '#d5ba86', '#c6b3e7'],
      light: ['#945455', '#376f95', '#806429', '#725d92']
    },
    headings: {
      label: 'Heading gradient',
      note: 'Everrose h1→h6: coral cooling to grey-violet, in order',
      dark:  ['#F38284', '#E28A9D', '#D292B5', '#C69BB2', '#BCA4B1', '#B5AFB3'],
      light: ['#aa4147', '#9c4b5f', '#8d5374', '#825b71', '#77626e', '#6c676b']
    },
    warm: {
      label: 'Warm three',
      note: 'Rose, orange, gold from the even set',
      dark:  ['#eda6c1', '#f1aa92', '#d8ba79'],
      light: ['#954f6c', '#99533b', '#836412']
    },
    cool: {
      label: 'Cool three',
      note: 'Sky, blue, violet from the even set',
      dark:  ['#77cce6', '#a1bdf9', '#d0aeea'],
      light: ['#13748d', '#4c67a3', '#7b5894']
    }
  };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function current() {
    var k = new URLSearchParams(location.search).get('palette');
    return PALETTES[k] ? k : 'even';
  }
  function isLight() { return document.documentElement.getAttribute('data-theme') === 'light'; }

  var swatches, select, note;

  function apply() {
    var pal = PALETTES[current()];
    var cols = isLight() ? pal.light : pal.dark;
    document.querySelectorAll('#project-cards > li').forEach(function (li, i) {
      li.style.setProperty('--card-hue', cols[i % cols.length]);
    });
    if (!swatches) return;
    select.value = current();
    note.textContent = pal.note;
    swatches.textContent = '';
    cols.forEach(function (c) {
      var dot = el('span', 'pl-dot');
      dot.style.background = c;
      dot.title = c;
      swatches.appendChild(dot);
    });
  }

  // Floating picker
  var box = el('div', 'pl-box');
  var label = el('label', 'pl-label', 'Card colours');
  select = el('select');
  select.id = 'pl-select';
  label.htmlFor = 'pl-select';
  Object.keys(PALETTES).forEach(function (k) {
    var o = el('option', null, PALETTES[k].label);
    o.value = k;
    select.appendChild(o);
  });
  select.addEventListener('change', function () {
    var u = new URL(location.href);
    u.searchParams.set('palette', select.value);
    history.replaceState(null, '', u);
    apply();
  });
  var row = el('div', 'pl-row');
  row.appendChild(label);
  row.appendChild(select);
  box.appendChild(row);
  swatches = el('div', 'pl-swatches');
  box.appendChild(swatches);
  note = el('p', 'pl-note');
  box.appendChild(note);

  document.addEventListener('DOMContentLoaded', function () { document.body.appendChild(box); });
  document.addEventListener('colourschange', apply);   // theme toggled
  window.applyPaletteLab = apply;                      // called once the cards exist
})();
