/*
 * Loads the text in /content (profile.yaml, work.yaml, projects.yaml) and
 * fills it into the page, then starts the interactive parts (main.js).
 * You shouldn't need to edit this file — edit the files in /content instead.
 */
(function () {
  'use strict';

  var PROJECT_PREVIEW = 3;  // projects on the tile
  var WORK_PREVIEW = 3;     // work entries on the tile
  var WORK_FULL = 5;        // per panel section before older entries collapse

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
  function load(name) {
    return fetch('content/' + name, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw { file: name, message: 'could not load the file (' + r.status + ')' };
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
    setText('[data-field="tagline"]', p.tagline); // line breaks are kept
    setText('[data-field="open_to"]', plain(p.open_to));
    paragraphs(about.teaser, $('#about-teaser'));
    // Email: written as "name [at] domain [dot] com" in the file.
    var email = str(p.email)
      .replace(/\s*\[\s*at\s*\]\s*/gi, '@').replace(/\s*\[\s*dot\s*\]\s*/gi, '.').replace(/\s+/g, '');
    var link = $('.contact-link');
    if (email) {
      link.href = 'mailto:' + email;
      var shown = $('.contact-email');
      shown.textContent = email;
      shown.hidden = false;
    }

    // GitHub / LinkedIn
    var gh = str(p.github).replace(/^@/, '').replace(/^https?:\/\/(www\.)?github\.com\//, '').replace(/\/$/, '');
    var gt = $('[data-link="github"]');
    if (gh) { gt.href = 'https://github.com/' + gh; setText('[data-field="github"]', '@' + gh); }
    else gt.hidden = true;
    var li = str(p.linkedin).replace(/^https?:\/\/(www\.)?linkedin\.com\/in\//, '').replace(/\/$/, '');
    var lt = $('[data-link="linkedin"]');
    if (li) { lt.href = 'https://www.linkedin.com/in/' + li; setText('[data-field="linkedin"]', 'in/' + li); }
    else lt.hidden = true;

    // CV
    document.querySelectorAll('[data-link="cv"]').forEach(function (a) {
      if (str(p.cv)) a.href = str(p.cv); else a.hidden = true;
    });

    // About panel
    var bio = $('#about-bio');
    paragraphs(about.bio, bio);
    var skills = $('#about-skills');
    list(about.skills).forEach(function (s) { skills.appendChild(el('li', null, str(s))); });
    skills.hidden = !skills.children.length;
    var outside = $('#about-outside');
    paragraphs(about.outside_work, outside);
    $('#about-outside-heading').hidden = !outside.children.length;

    // Photo
    if (str(p.photo)) {
      var img = el('img', 'avatar');
      img.src = str(p.photo);
      img.alt = str(p.name);
      var ph = $('.avatar--placeholder');
      ph.replaceWith(img);
    } else {
      var initials = str(p.name).split(/\s+/).map(function (w) { return w[0]; }).join('').slice(0, 2);
      $('.avatar--placeholder').textContent = initials.toUpperCase();
    }
  }

  // ---- Work ---------------------------------------------------------------
  function isCurrent(e) { return e.end == null || e.end === '' || /^present$/i.test(str(e.end)); }
  function yearsShort(e) {           // tile: 2024–Present  ·  2022–24  ·  2024
    var s = str(e.start), en = str(e.end);
    if (isCurrent(e)) return s + '–Present';
    if (en === s) return s;
    var same = /^\d{4}$/.test(s) && /^\d{4}$/.test(en) && s.slice(0, 2) === en.slice(0, 2);
    return s + '–' + (same ? en.slice(2) : en);
  }
  function yearsLong(e) {            // panel: 2024 — Present  ·  2022 — 2024
    if (!isCurrent(e) && str(e.end) === str(e.start)) return str(e.start);
    return str(e.start) + ' — ' + (isCurrent(e) ? 'Present' : str(e.end));
  }
  function orgNode(e) {
    if (!str(e.link)) return document.createTextNode(str(e.org));
    var a = el('a', null, str(e.org));
    a.href = str(e.link); a.target = '_blank'; a.rel = 'noopener';
    return a;
  }

  function renderWork(work) {
    work = list(work);
    var preview = $('#work-preview');
    work.slice(0, WORK_PREVIEW).forEach(function (e) {
      var li = el('li');
      var body = el('span', 'p-body');
      body.appendChild(el('strong', null, str(e.title)));
      body.appendChild(el('span', null, str(e.org)));
      li.appendChild(body);
      li.appendChild(el('span', 'meta', yearsShort(e)));
      preview.appendChild(li);
    });

    var host = $('#work-all');
    [['experience', 'Experience'], ['education', 'Education']].forEach(function (sec) {
      var items = work.filter(function (e) { return str(e.type).toLowerCase() === sec[0]; });
      if (!items.length) return;
      host.appendChild(el('h3', 'tl-heading', sec[1]));
      var ol = el('ol', 'timeline');
      items.slice(0, WORK_FULL).forEach(function (e) {
        var li = el('li');
        li.appendChild(el('span', 'meta', yearsLong(e)));
        var div = el('div');
        var h = el('h3', null, str(e.title) + ' ');
        var at = el('span', 'at', '@ ');
        at.appendChild(orgNode(e));
        h.appendChild(at);
        div.appendChild(h);
        paragraphs(e.summary, div);
        li.appendChild(div);
        ol.appendChild(li);
      });
      host.appendChild(ol);
      var older = items.slice(WORK_FULL);
      if (older.length) {
        host.appendChild(el('h4', 'tl-earlier', 'Earlier'));
        var ul = el('ul', 'timeline-compact');
        older.forEach(function (e) {
          var li = el('li');
          var t = el('span', null, str(e.title) + ', ');
          t.appendChild(orgNode(e));
          li.appendChild(t);
          li.appendChild(el('span', 'meta', yearsShort(e)));
          ul.appendChild(li);
        });
        host.appendChild(ul);
      }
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
    projects.forEach(function (p) {
      var s = str(p.slug) || slugify(p.title), base = s, n = 2;
      while (used[s] || s === 'about' || s === 'work' || s === 'projects') s = base + '-' + n++;
      used[s] = true;
      p._slug = s;
    });

    function row(p, withYear) {
      var li = el('li');
      var b = el('button');
      b.dataset.open = p._slug;
      var body = el('span', 'p-body');
      body.appendChild(el('strong', null, str(p.title)));
      body.appendChild(el('span', null, plain(p.summary)));
      b.appendChild(body);
      if (withYear) b.appendChild(el('span', 'p-year meta', str(p.year)));
      li.appendChild(b);
      return li;
    }

    // Full list (in the Projects panel): each row expands in place to show the
    // project, so the rest of the list stays in view. Opened by #<slug> links.
    function entry(p) {
      var li = row(p, true);
      li.dataset.project = p._slug;
      var b = li.firstChild;
      delete b.dataset.open;            // main.js toggles these rows instead
      b.className = 'p-toggle';
      b.setAttribute('aria-expanded', 'false');
      var d = el('div', 'p-detail');   // animates open; .p-inner holds the content
      d.id = 'p-' + p._slug;
      b.setAttribute('aria-controls', d.id);
      var inner = el('div', 'p-inner');
      d.appendChild(inner);
      paragraphs(p.body, inner);
      var tags = list(p.tags);
      if (tags.length) {
        var ul = el('ul', 'tag-list');
        tags.forEach(function (t) { ul.appendChild(el('li', null, str(t))); });
        inner.appendChild(ul);
      }
      var links = linksOf(p);
      if (links.length) {
        var foot = el('p', 'panel-foot');
        links.forEach(function (l) {
          var a = el('a', null, l.label);
          a.href = l.url; a.target = '_blank'; a.rel = 'noopener';
          foot.appendChild(a);
        });
        inner.appendChild(foot);
      }
      li.appendChild(d);
      return li;
    }

    var preview = $('#project-preview'), all = $('#project-all');
    projects.forEach(function (p, i) {
      if (i < PROJECT_PREVIEW) preview.appendChild(row(p, false));
      all.appendChild(entry(p));
    });
    if (projects.length > PROJECT_PREVIEW) {
      $('#see-all').hidden = false;
      $('#project-count').textContent = projects.length;
    }
  }

  // ---- Go -----------------------------------------------------------------
  function done() {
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
