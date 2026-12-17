# elijahcann.github.io

Personal website. Plain HTML/CSS/JS — no build step, deployable as-is on GitHub Pages.

## Structure

```
index.html                  The page: bento grid of tiles + the panels they open
404.html                    Custom not-found page
assets/css/style.css        Styles; colours/fonts are tokens at the top
assets/js/projects.js       Project list (edit this to add/change projects)
assets/js/main.js           Panels + URL routing, cursor glow, theme toggle
assets/js/hero.js           Topographic-lines animation in the name tile
assets/cv.pdf               CV linked from the grid and the Work panel
assets/og-image.png         Link-preview image (1200×630)
assets/apple-touch-icon.png iOS home-screen icon
assets/favicon-*.png        Tab icons (plus favicon.ico at the root)
tools/make_images.py        Regenerates the preview image + icons (needs Pillow)
.nojekyll                   Tells GitHub Pages to serve files untouched
```

## Editing content

- Search `index.html` for `TODO` to find every placeholder.
- **Projects:** add an entry to `assets/js/projects.js` (newest first). The first
  three show on the grid; with more than three an "All projects" link appears.
- **CV:** replace `assets/cv.pdf`.
- Every panel has its own URL: `/#about`, `/#work`, `/#projects`, `/#<project-slug>`.

After editing CSS/JS, bump the `?v=` number on the `<link>`/`<script>` tags in
`index.html` (and the stylesheet in `404.html`) so browsers fetch the new files.

## Local preview

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

## Deploy

Push to the `main` branch of the `elijahcann.github.io` repo, then in
**Settings → Pages** set the source to *Deploy from a branch → main / (root)*.

If the site ends up on a different domain, update the `og:url`, `og:image`
and `canonical` URLs in `index.html`.
