/*
 * Loads the text in /content (profile.yaml, work.yaml, projects.yaml) and
 * fills it into the page, then starts the interactive parts (main.js).
 * You shouldn't need to edit this file — edit the files in /content instead.
 */
(function () {
  'use strict';

  // Section anchors on the page; a project can't take one of these as its link.
  var RESERVED = ['top', 'main', 'about', 'projects', 'work', 'contact'];

  // ---- Helpers ------------------------------------------------------------
  function $(sel) { return document.querySelector(sel); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function str(v) { return v == null ? '' : String(v).trim(); }
  function list(v) { return Array.isArray(v) ? v : (v == null || v === '' ? [] : [v]); }
  function slugify(s) {
    return str(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'project';
  }
  function setText(sel, v) { var n = $(sel); if (n) n.textContent = str(v); }

  // Tiny Markdown: paragraphs (blank lines), **bold**, *italic*, [text](url).
  // A backslash makes the next symbol literal: A\* shows as A*.
  function unescapeMd(s) { return s.replace(/\\([\\*\[\]])/g, '$1'); }
  function inline(text, parent) {
    var re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*((?:\\.|[^*\\])+)\*\*|\*((?:\\.|[^*\\])+)\*|\\([\\*\[\]])/g, last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) parent.appendChild(document.createTextNode(text.slice(last, m.index)));
      if (m[1] != null) {
        var a = el('a', null, m[1]);
        a.href = m[2];
        if (/^https?:/.test(m[2])) { a.target = '_blank'; a.rel = 'noopener'; }
        parent.appendChild(a);
      } else if (m[3] != null) parent.appendChild(el('strong', null, unescapeMd(m[3])));
      else if (m[4] != null) parent.appendChild(el('em', null, unescapeMd(m[4])));
      else parent.appendChild(document.createTextNode(m[5]));
      last = re.lastIndex;
    }
    if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
  }
  function paragraphs(text, parent, cls) {
    str(text).split(/\n\s*\n/).forEach(function (p) {
      p = p.replace(/\s*\n\s*/g, ' ').trim();
      if (!p) return;
      var node = el('p', cls);
      inline(p, node);
      parent.appendChild(node);
    });
  }
  function plain(text) { return str(text).replace(/\s*\n\s*/g, ' '); }

  // ---- Loading ------------------------------------------------------------
  var lastChanged = 0;   // newest Last-Modified among the content files (ms)
  function load(name) {
    return fetch('content/' + name, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw { file: name, message: 'could not load the file (' + r.status + ')' };
      // Remember when the file last changed, for "Last updated" in the footer.
      var lm = Date.parse(r.headers.get('Last-Modified') || '');
      if (!isNaN(lm)) lastChanged = Math.max(lastChanged, lm);
      return r.text();
    }).then(function (txt) {
      try { return jsyaml.load(txt) || {}; }
      catch (e) {
        throw {
          file: name,
          line: e.mark ? e.mark.line + 1 : null,
          message: (e.reason || e.message || 'formatting problem')
        };
      }
    });
  }

  // A visible, friendly error when a content file has a mistake.
  function showError(err) {
    var box = el('div', 'content-error');
    box.setAttribute('role', 'alert');
    var where = 'content/' + (err.file || '?') + (err.line ? ', line ' + err.line : '');
    box.appendChild(el('strong', null, 'Couldn’t read ' + where));
    box.appendChild(el('span', null, String(err.message || err)));
    var hint = /could not load/.test(String(err.message)) && location.protocol === 'file:'
      ? 'Open the site through a local server (python3 -m http.server) rather than the file directly.'
      : 'Common causes: a line not indented to match the ones around it, or a ":" inside text that isn’t under a > or |.';
    box.appendChild(el('em', null, hint));
    document.body.appendChild(box);
    console.error('[content]', where, err);
  }

  // ---- Profile ------------------------------------------------------------
  function renderProfile(p) {
    var about = p.about || {};
    document.querySelectorAll('[data-field="name"]').forEach(function (n) { n.textContent = str(p.name); });
    // Tagline: the first line goes under your name in the headline; any further
    // lines appear in smaller text below it.
    var lines = str(p.tagline).split('\n').map(str).filter(Boolean);
    setText('[data-field="tagline-main"]', lines[0]);
    var sub = $('[data-field="tagline-sub"]');
    sub.textContent = lines.slice(1).join(' · ');
    sub.hidden = !sub.textContent;
    setText('[data-field="open_to"]', plain(p.open_to));

    // Email: written as "name [at] domain [dot] com" in the file.
    var email = str(p.email)
      .replace(/\s*\[\s*at\s*\]\s*/gi, '@').replace(/\s*\[\s*dot\s*\]\s*/gi, '.').replace(/\s+/g, '');
    if (email) {
      document.querySelectorAll('.contact-link').forEach(function (a) { a.href = 'mailto:' + email; });
      var shown = $('.contact-email');
      shown.textContent = email;
      shown.hidden = false;
    }

    // GitHub / LinkedIn / CV (every link marked data-link="…")
    function each(kind, fn) { document.querySelectorAll('[data-link="' + kind + '"]').forEach(fn); }
    function hideItem(a) { (a.closest('li') || a).hidden = true; }
    var gh = str(p.github).replace(/^@/, '').replace(/^https?:\/\/(www\.)?github\.com\//, '').replace(/\/$/, '');
    each('github', function (a) { if (gh) a.href = 'https://github.com/' + gh; else hideItem(a); });
    var li = str(p.linkedin).replace(/^https?:\/\/(www\.)?linkedin\.com\/in\//, '').replace(/\/$/, '');
    each('linkedin', function (a) { if (li) a.href = 'https://www.linkedin.com/in/' + li; else hideItem(a); });
    each('cv', function (a) { if (str(p.cv)) a.href = str(p.cv); else hideItem(a); });

    // About
    paragraphs(about.bio, $('#about-bio'));
    var skills = $('#about-skills');
    list(about.skills).forEach(function (s) { skills.appendChild(el('li', null, str(s))); });
    var outside = $('#about-outside');
    paragraphs(about.outside_work, outside);
    $('#about-outside-heading').hidden = !outside.children.length;

    // Photo (leave photo empty in profile.yaml to show none)
    if (str(p.photo)) {
      var img = el('img');
      img.src = str(p.photo);
      img.alt = str(p.name);
      // Loaded straight away (it's small), and drawn in the same frame as the
      // text around it: lazy loading or async decoding let Safari show the
      // page first and pop the photo in a moment later.
      img.decoding = 'sync';
      img.width = img.height = 264;
      $('.portrait').appendChild(img);
    }
  }

  // ---- Work ---------------------------------------------------------------
  function isCurrent(e) { return e.end == null || e.end === '' || /^present$/i.test(str(e.end)); }
  // A date is a year (2026), or a month and year: "Jun 2026", "June 2026" or 2026-06.
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function parseDate(v) {
    if (v instanceof Date) return { y: v.getUTCFullYear(), m: v.getUTCMonth() };   // 2026-06-01
    var s = str(v), m;
    if ((m = /^(\d{4})-(\d{1,2})(?:-\d{1,2})?$/.exec(s)) && +m[2] >= 1 && +m[2] <= 12) return { y: +m[1], m: +m[2] - 1 };
    if ((m = /^([a-z]{3,})\.?\s+(\d{4})$/i.exec(s))) {
      var i = MONTHS.map(function (x) { return x.toLowerCase(); }).indexOf(m[1].slice(0, 3).toLowerCase());
      if (i >= 0) return { y: +m[2], m: i };
    }
    if (/^\d{4}$/.test(s)) return { y: +s, m: null };
    return { raw: s };                // anything else is shown as written
  }
  function fmtDate(d) { return d.raw != null ? d.raw : (d.m != null ? MONTHS[d.m] + ' ' : '') + d.y; }
  // Jun – Aug 2026  ·  Sep 2025 – Jun 2026  ·  Sep 2026 – Present  ·  Jun 2026  ·  2024 – 2026  ·  2024
  function years(e) {
    var a = parseDate(e.start);
    if (isCurrent(e)) return fmtDate(a) + ' – Present';
    var b = parseDate(e.end);
    if (fmtDate(a) === fmtDate(b)) return fmtDate(a);
    if (a.raw == null && b.raw == null && a.y === b.y && a.m != null && b.m != null) return MONTHS[a.m] + ' – ' + fmtDate(b);
    return fmtDate(a) + ' – ' + fmtDate(b);
  }

  function renderWork(work) {
    work = list(work);
    var host = $('#work-all');
    [['experience', 'Experience'], ['education', 'Education']].forEach(function (sec) {
      var items = work.filter(function (e) { return str(e.type).toLowerCase() === sec[0]; });
      if (!items.length) return;
      var group = el('div', 'work-group reveal');
      group.appendChild(el('h3', 'subhead', sec[1]));
      var ul = el('ul', 'work-list');
      items.forEach(function (e) {
        var li = el('li');
        var hasBody = !!str(e.summary);
        var row = el(hasBody ? 'details' : 'div', 'work-row');
        var head = el(hasBody ? 'summary' : 'div');
        if (!hasBody) head.className = 'work-static';
        head.appendChild(el('span', 'work-years', years(e)));
        var what = el('span');
        what.appendChild(el('span', 'work-title', str(e.title)));
        what.appendChild(el('span', 'work-org', str(e.org)));
        head.appendChild(what);
        if (hasBody) head.appendChild(el('span', 'work-icon'));
        row.appendChild(head);
        if (hasBody) {
          var body = el('div', 'work-body');
          paragraphs(e.summary, body);
          if (str(e.link)) {
            var a = el('a', null, str(e.org) + ' ↗');
            a.href = str(e.link); a.target = '_blank'; a.rel = 'noopener';
            var p = el('p'); p.appendChild(a); body.appendChild(p);
          }
          row.appendChild(body);
        }
        li.appendChild(row);
        ul.appendChild(li);
      });
      group.appendChild(ul);
      host.appendChild(group);
    });
  }

  // ---- Projects -----------------------------------------------------------
  function linksOf(p) {
    // Accepts  - PDF: https://…   or   - { label: PDF, url: https://… }   or  link: { … }
    var raw = list(p.links).concat(p.link ? [p.link] : []);
    return raw.map(function (l) {
      if (!l) return null;
      if (typeof l === 'string') return { label: 'Link', url: l };
      if (l.url) return { label: str(l.label) || 'Link', url: str(l.url) };
      var k = Object.keys(l)[0];
      return k ? { label: k, url: str(l[k]) } : null;
    }).filter(function (l) { return l && l.url; });
  }

  function renderProjects(projects) {
    projects = list(projects);
    var used = {};
    var byslug = {};
    projects.forEach(function (p) {
      var s = str(p.slug) || slugify(p.title), base = s, n = 2;
      while (used[s] || RESERVED.indexOf(s) >= 0) s = base + '-' + n++;
      used[s] = true;
      p._slug = s;
      byslug[s] = p;
    });

    var host = $('#project-cards');
    projects.forEach(function (p, i) {
      var li = el('li', 'reveal');  // its colour comes from its position (style.css)
      li.style.transitionDelay = (i % 3) * 80 + 'ms';
      var hasBody = !!str(p.body);
      var card = el(hasBody ? 'button' : 'div', 'card');
      if (hasBody) card.dataset.open = p._slug;
      var meta = el('div', 'card-meta');
      meta.appendChild(el('span', 'card-tag', str(list(p.tags)[0])));
      meta.appendChild(el('span', 'card-year', str(p.year)));
      card.appendChild(meta);
      card.appendChild(el('h3', null, str(p.title)));
      card.appendChild(el('p', null, plain(p.summary)));
      if (hasBody) {
        var more = el('span', 'card-more', 'Read more ');
        more.appendChild(el('span', null, '→')).setAttribute('aria-hidden', 'true');
        card.appendChild(more);
      } else {
        card.appendChild(el('span', 'card-soon', 'Write-up coming soon'));
      }
      li.appendChild(card);
      host.appendChild(li);
    });

    // Fills the project panel; main.js opens it for #<slug> links.
    window.SiteProjects = {
      has: function (slug) { return !!(byslug[slug] && str(byslug[slug].body)); },
      fill: function (slug) {
        var p = byslug[slug];
        $('#pp-meta').textContent = [str(p.year)].concat(list(p.tags).slice(0, 1).map(str)).filter(Boolean).join(' · ');
        $('#pp-title').textContent = str(p.title);
        var body = $('#pp-body'); body.textContent = '';
        paragraphs(p.body, body);
        var tags = $('#pp-tags'); tags.textContent = '';
        list(p.tags).forEach(function (t) { tags.appendChild(el('li', null, str(t))); });
        var links = $('#pp-links'); links.textContent = '';
        linksOf(p).forEach(function (l) {
          var a = el('a', null, l.label + ' ↗');
          a.href = l.url; a.target = '_blank'; a.rel = 'noopener';
          links.appendChild(a);
        });
      }
    };
  }

  // ---- Go -----------------------------------------------------------------
  // Footer: "Last updated 20 December 2026", from when the content files last
  // changed (on GitHub Pages: when the site was last published).
  function showUpdated() {
    if (!lastChanged) return;
    var d = new Date(lastChanged);
    var t = $('#updated');
    t.dateTime = d.toISOString().slice(0, 10);
    t.textContent = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    $('#updated-wrap').hidden = false;
  }

  function done() {
    showUpdated();
    document.documentElement.classList.remove('content-loading');
    if (window.SiteInit) window.SiteInit();
  }
  Promise.all([load('profile.yaml'), load('work.yaml'), load('projects.yaml')])
    .then(function (r) {
      var steps = [[renderProfile, r[0], 'profile.yaml'], [renderWork, r[1], 'work.yaml'], [renderProjects, r[2], 'projects.yaml']];
      steps.forEach(function (s) {
        try { s[0](s[1]); }
        catch (e) { showError({ file: s[2], message: 'something in this file isn’t in the expected shape (' + e.message + ')' }); }
      });
    })
    .catch(showError)
    .then(done);
})();
