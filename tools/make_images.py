"""
Regenerates the site's images:

  assets/og-image.png          link-preview card (topographic lines + name)
  assets/apple-touch-icon.png  iOS home-screen icon (180x180)
  assets/favicon-32.png        browser tab icon
  assets/favicon-192.png       Android / large tab icon
  favicon.ico                  legacy tab icon (16/32/48), served from the site root

Usage (needs Pillow):
  python3 -m pip install pillow
  python3 tools/make_images.py

Edit NAME / URL / MONOGRAM below if they change. After regenerating, bump the
?v= on the icon links in index.html and 404.html so browsers drop cached copies.
"""
import math
import os
import random

from PIL import Image, ImageDraw, ImageFont

NAME = "Elijah Cann"
URL = "elijahcann.github.io"
MONOGRAM = "EC"

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ASSETS = os.path.join(ROOT, "assets")


def font(name, size):
    return ImageFont.truetype(os.path.join(HERE, "fonts", name), size)


BG, TILE, BORDER = (13, 13, 15), (22, 22, 25), (37, 37, 42)
TEXT, MUTED, ACCENT, FILL = (240, 239, 233), (142, 140, 134), (201, 144, 189), (143, 74, 131)


# --------------------------------------------------------------------------
# Icons
# --------------------------------------------------------------------------
def icon(size, rounded=True):
    """Plum square with the monogram in Cabin, drawn at 8x then downsampled."""
    s = 8
    n = size * s
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if rounded:
        d.rounded_rectangle([0, 0, n - 1, n - 1], radius=int(n * 0.1), fill=FILL + (255,))
    else:
        d.rectangle([0, 0, n - 1, n - 1], fill=FILL + (255,))
    f = font("cabin-600.ttf", int(n * 0.5))
    track = -0.04 * n * 0.5  # tight tracking, like the name on the site
    widths = [f.getlength(c) for c in MONOGRAM]
    x = (n - (sum(widths) + track * (len(MONOGRAM) - 1))) / 2
    for c, cw in zip(MONOGRAM, widths):
        d.text((x, n * 0.53), c, font=f, fill=(255, 255, 255, 255), anchor="lm")
        x += cw + track
    return img.resize((size, size), Image.LANCZOS)


def icons():
    # iOS rounds the corners itself and wants an opaque square.
    icon(180, rounded=False).convert("RGB").save(os.path.join(ASSETS, "apple-touch-icon.png"), optimize=True)
    icon(32).save(os.path.join(ASSETS, "favicon-32.png"), optimize=True)
    icon(192).save(os.path.join(ASSETS, "favicon-192.png"), optimize=True)
    icon(48).save(os.path.join(ROOT, "favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48)])
    print("wrote icons")


# --------------------------------------------------------------------------
# Link-preview image (mirrors the topo effect in assets/js/hero.js)
# --------------------------------------------------------------------------
random.seed(7)
_p = list(range(256))
random.shuffle(_p)
_p = _p + _p


def _fade(t):
    return t * t * t * (t * (t * 6 - 15) + 10)


def _lerp(a, b, t):
    return a + t * (b - a)


def _grad(h, x, y, z):
    h &= 15
    u = x if h < 8 else y
    v = y if h < 4 else (x if h in (12, 14) else z)
    return (-u if h & 1 else u) + (-v if h & 2 else v)


def noise(x, y, z):
    p = _p
    X, Y, Z = math.floor(x), math.floor(y), math.floor(z)
    x, y, z = x - X, y - Y, z - Z
    X, Y, Z = X & 255, Y & 255, Z & 255
    u, v, w = _fade(x), _fade(y), _fade(z)
    A = p[X] + Y; AA = p[A] + Z; AB = p[A + 1] + Z
    B = p[X + 1] + Y; BA = p[B] + Z; BB = p[B + 1] + Z
    return _lerp(
        _lerp(_lerp(_grad(p[AA], x, y, z), _grad(p[BA], x - 1, y, z), u),
              _lerp(_grad(p[AB], x, y - 1, z), _grad(p[BB], x - 1, y - 1, z), u), v),
        _lerp(_lerp(_grad(p[AA + 1], x, y, z - 1), _grad(p[BA + 1], x - 1, y, z - 1), u),
              _lerp(_grad(p[AB + 1], x, y - 1, z - 1), _grad(p[BB + 1], x - 1, y - 1, z - 1), u), v),
        w)


def og_image():
    S = 2  # supersample
    W, H = 1200 * S, 630 * S
    M, R = 36 * S, 8 * S
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img, "RGBA")
    d.rounded_rectangle([M, M, W - M, H - M], R, fill=TILE)

    # Same parameters as the live effect; the "cursor hill" sits top-right.
    CELL, STEP, BASE, MAJOR = 7, 0.1, -1.5, 5
    HILL, SIGMA = 0.65, 115
    hx, hy, Z = 860, 250, 3.7
    x0, y0, x1, y1 = 36, 36, 1164, 594
    cols = (x1 - x0) // CELL + 2
    rows = (y1 - y0) // CELL + 2
    field = [[0.0] * cols for _ in range(rows)]
    for j in range(rows):
        for i in range(cols):
            x, y = x0 + i * CELL, y0 + j * CELL
            dx, dy = x - hx, y - hy
            field[j][i] = (noise(x * 0.0055, y * 0.0055, Z)
                           + 0.45 * noise(x * 0.012 + 40, y * 0.012, Z * 1.6)
                           + HILL * math.exp(-(dx * dx + dy * dy) / (2 * SIGMA * SIGMA)))

    # Lines fade with distance from the spotlight, as on the site (330px and 5%
    # there; the distance is scaled up because this tile is wider).
    FADE, FLOOR = 460, 0.05
    STOPS = [(0, 1), (0.35, 0.8), (0.7, 0.25), (1, 0)]

    def spotlight(dist):
        p = min(1, dist / FADE)
        for (p0, k0), (p1, k1) in zip(STOPS, STOPS[1:]):
            if p <= p1:
                return FLOOR + (1 - FLOOR) * _lerp(k0, k1, (p - p0) / (p1 - p0))

    def style(xa, ya, xb, yb, major):
        mx, my = (xa + xb) / 2, (ya + yb) / 2
        # keep the bottom-left (name area) calm
        fadev = max(0.0, min(1.0, (500 - my) / 230)) if mx < 820 else max(0.0, min(1.0, (580 - my) / 120))
        base_a = (0.48 if major else 0.26) * fadev * spotlight(math.hypot(mx - hx, my - hy))
        k = max(0.0, 1 - math.hypot(mx - hx, my - hy) / 230) * 0.9
        col = tuple(int(MUTED[c] + (ACCENT[c] - MUTED[c]) * min(1, k * 1.4)) for c in range(3))
        alpha = max(base_a, k) * (fadev if k < 0.05 else 1)
        return col + (int(255 * min(1, alpha)),)

    lines = []
    for j in range(rows - 1):
        for i in range(cols - 1):
            a, b, c, dd = field[j][i], field[j][i + 1], field[j + 1][i + 1], field[j + 1][i]
            lo, hi = min(a, b, c, dd), max(a, b, c, dd)
            X0, Y0 = x0 + i * CELL, y0 + j * CELL
            n = math.ceil((lo - BASE) / STEP)
            while BASE + n * STEP <= hi:
                L = BASE + n * STEP
                idx = (8 if a > L else 0) | (4 if b > L else 0) | (2 if c > L else 0) | (1 if dd > L else 0)
                if idx not in (0, 15):
                    T = (X0 + CELL * (L - a) / (b - a), Y0) if a != b else None
                    Rr = (X0 + CELL, Y0 + CELL * (L - b) / (c - b)) if b != c else None
                    Bt = (X0 + CELL * (L - dd) / (c - dd), Y0 + CELL) if c != dd else None
                    Lf = (X0, Y0 + CELL * (L - a) / (dd - a)) if a != dd else None
                    ctr = (a + b + c + dd) / 4 > L
                    table = {1: [(Lf, Bt)], 14: [(Lf, Bt)], 2: [(Bt, Rr)], 13: [(Bt, Rr)],
                             3: [(Lf, Rr)], 12: [(Lf, Rr)], 4: [(T, Rr)], 11: [(T, Rr)],
                             6: [(T, Bt)], 9: [(T, Bt)], 7: [(T, Lf)], 8: [(T, Lf)],
                             5: [(T, Lf), (Bt, Rr)] if ctr else [(T, Rr), (Lf, Bt)],
                             10: [(T, Rr), (Lf, Bt)] if ctr else [(T, Lf), (Bt, Rr)]}
                    for pa, pb in table[idx]:
                        if pa and pb:
                            lines.append((pa, pb, n % MAJOR == 0))
                n += 1

    for pa, pb, major in lines:
        col = style(pa[0], pa[1], pb[0], pb[1], major)
        if col[3] < 3:
            continue
        width = (1.4 if col[:3] != MUTED else 1.0) * S
        d.line([(pa[0] * S, pa[1] * S), (pb[0] * S, pb[1] * S)], fill=col, width=max(1, round(width)))

    d.text((96 * S, 400 * S), NAME, font=font("cabin-600.ttf", 124 * S), fill=TEXT, anchor="ls")
    d.text((100 * S, 470 * S), URL, font=font("cabin-400.ttf", 30 * S), fill=MUTED, anchor="ls")

    # clip to the rounded tile, then draw its border
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).rounded_rectangle([M, M, W - M, H - M], R, fill=255)
    img = Image.composite(img, Image.new("RGB", (W, H), BG), mask)
    ImageDraw.Draw(img).rounded_rectangle([M, M, W - M, H - M], R, outline=BORDER, width=2 * S)
    img.resize((1200, 630), Image.LANCZOS).save(os.path.join(ASSETS, "og-image.png"), optimize=True)
    print("wrote assets/og-image.png")


if __name__ == "__main__":
    icons()
    og_image()
