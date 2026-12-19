# elijahcann.github.io

Personal website. Plain HTML/CSS/JS — no build step, deployable as-is on GitHub Pages.

## Editing content

**All text lives in [`content/`](content/README.md)** — see the guide there.
You shouldn't need to touch the code to update the site.

## Structure

```
content/                    ← your text and files (profile, work, projects, CV, photo)
index.html                  Page template (only the <head> link-preview text is edited here)
404.html                    Custom not-found page
assets/css/style.css        Styles; colours/fonts are tokens at the top
assets/js/content.js        Reads content/*.yaml and fills the page
assets/js/main.js           Theme toggle, nav highlight, scroll reveal, project panel + URL routing
assets/js/hero.js           Topographic-lines animation behind the headline
assets/vendor/js-yaml.min.js YAML parser (MIT)
assets/og-image.png         Link-preview image (1200×630)
assets/favicon-*.png        Tab icons (plus favicon.ico at the root)
tools/make_images.py        Regenerates the preview image + icons (needs Pillow)
.nojekyll                   Tells GitHub Pages to serve files untouched
```

After changing CSS/JS (not content), bump the `?v=` number on the `<link>`/`<script>`
tags in `index.html` (and the stylesheet in `404.html`) so browsers fetch the new files.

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
