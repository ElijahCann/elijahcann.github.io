/*
 * Hero background: animated topographic contour lines.
 * The cursor raises a hill that the lines flow around and light up near.
 * When the cursor leaves, or rests for IDLE_MS, a "ghost" glides on from where
 * it was; moving the mouse again draws the spotlight back.
 *
 * Tuning (in topo() below):
 *   HILL / SIGMA   height / width of the cursor hill
 *   REF_W, SCALE_MIN/MAX  the spotlight (hill, fade, glow) is sized for a
 *                  REF_W-wide hero and scales with the width, within these limits
 *   STEP           spacing between contour levels (smaller = more lines)
 *   CELL           drawing resolution in px (smaller = smoother, slower);
 *                  CELL_SMALL is used on heroes narrower than SMALL_W (phones)
 *   accentLight(…, radius, strength) at the end of draw(): the glow
 *   IDLE_MS        how long the cursor must rest before the spotlight wanders off
 * Colours come from --topo-line and --topo-glow in style.css.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var host = document.querySelector('.hero');
  if (!host) return;
  var canvas = host.querySelector('.field');
  var ctx = canvas.getContext('2d');

  // ---- Helpers ------------------------------------------------------------
  function hexToRgb(hex) {
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex.replace(/./g, '$&$&');
    var n = parseInt(hex, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(rgb, a) { return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + a + ')'; }

  // Improved Perlin noise (3D). Output roughly in [-1, 1].
  var noise = (function () {
    var p = new Uint8Array(512), i, j, t;
    for (i = 0; i < 256; i++) p[i] = i;
    for (i = 255; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = p[i]; p[i] = p[j]; p[j] = t; }
    for (i = 0; i < 256; i++) p[i + 256] = p[i];
    function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
    function lerp(a, b, t) { return a + t * (b - a); }
    function grad(h, x, y, z) {
      h &= 15;
      var u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z);
      return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
    }
    return function (x, y, z) {
      var X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
      x -= X; y -= Y; z -= Z; X &= 255; Y &= 255; Z &= 255;
      var u = fade(x), v = fade(y), w = fade(z);
      var A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z;
      var B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
      return lerp(
        lerp(lerp(grad(p[AA], x, y, z), grad(p[BA], x - 1, y, z), u),
             lerp(grad(p[AB], x, y - 1, z), grad(p[BB], x - 1, y - 1, z), u), v),
        lerp(lerp(grad(p[AA + 1], x, y, z - 1), grad(p[BA + 1], x - 1, y, z - 1), u),
             lerp(grad(p[AB + 1], x, y - 1, z - 1), grad(p[BB + 1], x - 1, y - 1, z - 1), u), v),
        w);
    };
  })();

  var colours = {};
  function readColours() {
    var cs = getComputedStyle(root);
    colours.muted = hexToRgb(cs.getPropertyValue('--topo-line').trim());
    colours.accent = hexToRgb(cs.getPropertyValue('--topo-glow').trim());
  }

  // Radial accent gradient centred on the cursor, for a second "lit" stroke pass.
  function accentLight(x, y, r, strength) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(colours.accent, strength));
    g.addColorStop(1, rgba(colours.accent, 0));
    return g;
  }

  // Grey for the unlit lines: full strength at the spotlight, fading with distance
  // until r. floor = how much of the strength is left beyond that (0 = none).
  function fadingGrey(x, y, r, strength, floor) {
    function at(k) { return rgba(colours.muted, strength * (floor + (1 - floor) * k)); }
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, at(1));
    g.addColorStop(0.35, at(0.8));
    g.addColorStop(0.7, at(0.25));
    g.addColorStop(1, at(0));
    return g;
  }

  // ---- Topographic effect ----------------------------------------------
  // Returns { resize(w, h), draw(t, p) }: t = seconds, p = cursor in tile px.
  function topo() {
    var CELL = 7, STEP = 0.1, BASE = -1.5, MAJOR = 5;
    var CELL_SMALL = 10, SMALL_W = 720;  // coarser grid on phones: about half the work
    var HILL = 0.65, SIGMA = 115;  // low, broad swell rather than a sharp peak
    var FADE = 330, FLOOR = 0.05;  // px from the spotlight where the fade ends; what's left beyond it (0-1)
    var GLOW = 260;                // px radius of the coloured light
    // Those px sizes suit a REF_W-wide hero; scale them with the actual width so
    // the spotlight isn't huge on a phone or tiny on a big monitor. Contour
    // spacing is left alone, so line density looks the same everywhere.
    var REF_W = 1440, SCALE_MIN = 0.55, SCALE_MAX = 1.5, k = 1;
    var cols, rows, field, w, h;
    var hill = { x: 0, y: 0, ready: false };

    // The terrain (the noise) drifts very slowly, so rather than recompute it at
    // every point every frame, take a snapshot every KEY seconds and blend
    // between the two either side of now. The next snapshot is built a few rows
    // per frame so no single frame does a lot of work. Only the cursor hill,
    // which moves quickly, is worked out fresh each frame.
    var KEY = 0.25;
    var snapA = null, snapB, snapN, tA, tB, tN, built;
    function terrainRow(arr, j, z) {
      var y = j * CELL, base = j * cols;
      for (var i = 0; i < cols; i++) {
        var x = i * CELL;
        arr[base + i] = noise(x * 0.0055, y * 0.0055, z) + 0.45 * noise(x * 0.012 + 40, y * 0.012, z * 1.6);
      }
    }
    function snapshot(arr, tt) { for (var j = 0; j < rows; j++) terrainRow(arr, j, tt * 0.025); }
    function initSnaps(t) {
      var n = cols * rows;
      snapA = new Float32Array(n); snapB = new Float32Array(n); snapN = new Float32Array(n);
      tA = Math.floor(t / KEY) * KEY; tB = tA + KEY; tN = tB + KEY;
      snapshot(snapA, tA); snapshot(snapB, tB); snapshot(snapN, tN);
      built = rows;
    }
    function terrainAt(t) {
      if (!snapA || t < tA || t - tA > 2 * KEY) initSnaps(t);   // start, resize, or after a pause
      if (t >= tB) {                       // move on to the next pair of snapshots
        while (built < rows) terrainRow(snapN, built++, tN * 0.025);
        var old = snapA;
        snapA = snapB; snapB = snapN; snapN = old;
        tA = tB; tB = tN; tN = tB + KEY; built = 0;
      }
      // Build the next snapshot gradually, finishing by 75% of the interval.
      var want = Math.min(rows, Math.ceil(rows * ((t - tA) / KEY) / 0.75));
      while (built < want) terrainRow(snapN, built++, tN * 0.025);
      var u = (t - tA) / KEY;
      for (var q = 0, n = field.length; q < n; q++) field[q] = snapA[q] + (snapB[q] - snapA[q]) * u;
    }
    return {
      resize: function (W, H) {
        k = Math.min(SCALE_MAX, Math.max(SCALE_MIN, W / REF_W));
        w = W; h = H;
        CELL = W < SMALL_W ? CELL_SMALL : 7;
        cols = Math.ceil(w / CELL) + 1; rows = Math.ceil(h / CELL) + 1;
        field = new Float32Array(cols * rows);
        snapA = null;   // sizes changed: rebuild the terrain snapshots
      },
      draw: function (t, p) {
        // Ease the hill toward the cursor so the terrain swells rather than jumps.
        if (!hill.ready) { hill.x = p.x; hill.y = p.y; hill.ready = true; }
        hill.x += (p.x - hill.x) * 0.035; hill.y += (p.y - hill.y) * 0.035;
        var sig = SIGMA * k, s2 = 2 * sig * sig, i, j;
        terrainAt(t);
        // Add the hill, only where it's big enough to matter: beyond 3.5 widths
        // it's under 0.002, far below the 0.1 spacing between contour levels.
        var reach = 3.5 * sig;
        var i0 = Math.max(0, Math.floor((hill.x - reach) / CELL)), i1 = Math.min(cols - 1, Math.ceil((hill.x + reach) / CELL));
        var j0 = Math.max(0, Math.floor((hill.y - reach) / CELL)), j1 = Math.min(rows - 1, Math.ceil((hill.y + reach) / CELL));
        for (j = j0; j <= j1; j++) {
          for (i = i0; i <= i1; i++) {
            var dx = i * CELL - hill.x, dy = j * CELL - hill.y;
            field[j * cols + i] += HILL * Math.exp(-(dx * dx + dy * dy) / s2);
          }
        }
        var minor = new Path2D(), major = new Path2D(), path;
        var a, b, c, d, x0, y0, L;
        // Where contour level L crosses cell edge e (0 top, 1 right, 2 bottom,
        // 3 left), by linear interpolation; starts a segment or ends it.
        function edge(e, start) {
          var x, y;
          if (e === 0) { x = x0 + CELL * (L - a) / (b - a); y = y0; }
          else if (e === 1) { x = x0 + CELL; y = y0 + CELL * (L - b) / (c - b); }
          else if (e === 2) { x = x0 + CELL * (L - d) / (c - d); y = y0 + CELL; }
          else { x = x0; y = y0 + CELL * (L - a) / (d - a); }
          if (start) path.moveTo(x, y); else path.lineTo(x, y);
        }
        function seg(e1, e2) { edge(e1, true); edge(e2, false); }
        for (j = 0; j < rows - 1; j++) {
          for (i = 0; i < cols - 1; i++) {
            a = field[j * cols + i]; b = field[j * cols + i + 1];
            c = field[(j + 1) * cols + i + 1]; d = field[(j + 1) * cols + i];
            var lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d);
            x0 = i * CELL; y0 = j * CELL;
            for (var n = Math.ceil((lo - BASE) / STEP); BASE + n * STEP <= hi; n++) {
              L = BASE + n * STEP;
              var idx = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c > L ? 2 : 0) | (d > L ? 1 : 0);
              if (idx === 0 || idx === 15) continue;
              path = n % MAJOR === 0 ? major : minor;
              switch (idx) {
                case 1: case 14: seg(3, 2); break;
                case 2: case 13: seg(2, 1); break;
                case 3: case 12: seg(3, 1); break;
                case 4: case 11: seg(0, 1); break;
                case 6: case 9:  seg(0, 2); break;
                case 7: case 8:  seg(0, 3); break;
                // Saddles: resolve with the cell-centre value so the choice is
                // consistent frame to frame (otherwise lines flicker/jump).
                case 5:  if ((a + b + c + d) / 4 > L) { seg(0, 3); seg(2, 1); } else { seg(0, 1); seg(3, 2); } break;
                case 10: if ((a + b + c + d) / 4 > L) { seg(0, 1); seg(3, 2); } else { seg(0, 3); seg(2, 1); } break;
              }
            }
          }
        }
        ctx.lineCap = 'round';
        ctx.lineWidth = 1;
        ctx.strokeStyle = fadingGrey(hill.x, hill.y, FADE * k, 0.26, FLOOR); ctx.stroke(minor);
        ctx.strokeStyle = fadingGrey(hill.x, hill.y, FADE * k, 0.48, FLOOR); ctx.stroke(major);
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = accentLight(hill.x, hill.y, GLOW * k, 0.75);
        ctx.stroke(minor); ctx.stroke(major);
      }
    };
  }

  // ---- Shared runner ------------------------------------------------------
  var hero = topo();

  var w = 0, h = 0, t0 = performance.now();
  var IDLE_MS = 750;
  var pointer = { x: 0, y: 0, active: false, moved: 0 };
  var running = false, visible = true;

  // The point every effect reacts to. Follows the real cursor while it's over
  // the hero and moving; otherwise a "ghost" glides from where it was toward a
  // slow wandering path, so there's never a jump. Also carries its velocity.
  var cur = null, lastNow = 0;
  function wander(t) {
    // stays mostly on the right, where the lines are visible
    return { x: w * (0.68 + 0.22 * Math.sin(t * 0.37)), y: h * (0.45 + 0.25 * Math.sin(t * 0.53 + 1.2)) };
  }
  function aim(now) {
    var dt = lastNow ? Math.min(3, (now - lastNow) / 16.7) : 1;
    lastNow = now;
    if (!cur) { var s0 = wander((now - t0) / 1000); cur = { x: s0.x, y: s0.y, vx: 0, vy: 0 }; }
    var nx, ny;
    if (pointer.active && now - pointer.moved < IDLE_MS) { nx = pointer.x; ny = pointer.y; }
    else {
      var g = wander((now - t0) / 1000);
      nx = cur.x + (g.x - cur.x) * Math.min(1, 0.012 * dt);
      ny = cur.y + (g.y - cur.y) * Math.min(1, 0.012 * dt);
    }
    // per-frame velocity, smoothed
    cur.vx += ((nx - cur.x) / dt - cur.vx) * 0.3;
    cur.vy += ((ny - cur.y) / dt - cur.vy) * 0.3;
    cur.x = nx; cur.y = ny;
    return cur;
  }
  function frame(now) {
    ctx.clearRect(0, 0, w, h);
    hero.draw((now - t0) / 1000, aim(now));
  }
  function resize() {
    var r = host.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = r.width; h = r.height;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    hero.resize(w, h);
    if (reduceMotion) frame(performance.now());
  }
  function loop(now) {
    if (!running) return;
    frame(now);
    requestAnimationFrame(loop);
  }
  function start() {
    if (running || reduceMotion || !visible || document.hidden) return;
    running = true; requestAnimationFrame(loop);
  }
  function stop() { running = false; }

  host.addEventListener('pointermove', function (e) {
    var r = host.getBoundingClientRect();
    pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; pointer.active = true;
    pointer.moved = performance.now();
  });
  host.addEventListener('pointerleave', function () { pointer.active = false; });

  new ResizeObserver(resize).observe(host);
  new IntersectionObserver(function (entries) {
    visible = entries[0].isIntersecting;
    visible ? start() : stop();
  }).observe(host);
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
  document.addEventListener('colourschange', function () {
    readColours();
    if (reduceMotion) frame(performance.now());
  });

  readColours();
  resize();
  start();
})();
