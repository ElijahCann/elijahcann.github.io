# Editing your site

Everything you'd want to change lives in this folder. You never need to touch
the HTML, CSS or JavaScript.

| To change…                                             | Edit                 |
|--------------------------------------------------------|----------------------|
| Name, tagline, Open to, email                          | `profile.yaml`       |
| GitHub / LinkedIn, CV file, photo                      | `profile.yaml`       |
| Bio, skills, outside work                                       | `profile.yaml` → `about:` |
| Jobs and education                                     | `work.yaml`          |
| Projects and papers                                    | `projects.yaml`      |
| Your CV                                                | replace `cv.pdf`     |
| Your photo                                             | add `photo.jpg`, then set `photo: content/photo.jpg` in `profile.yaml` |

Each file has notes at the top explaining its fields. To add a job or project,
copy an existing block and edit it.

## Previewing

From the site folder:

```sh
python3 -m http.server 8000
```

then open http://localhost:8000. After saving a file, just refresh.

## Formatting rules (the only ones that matter)

- Keep the label before the colon (`title:`, `summary:` …) exactly as it is.
- Long text goes under `>` (one paragraph) or `|` (several paragraphs, separated
  by a blank line), indented two spaces further than its label.
- Short text after a label is fine as it is, **unless it contains `: `**.
  If it does, move it under a `>`.
- In bios, project text and summaries you can use `**bold**`, `*italics*` and
  `[link text](https://…)`.
- Write your email as `name [at] gmail [dot] com` — the site converts it.

If something's wrong, the page shows a red message naming the file and line.

## Two things that live outside this folder

These are read by link-preview bots, which don't run the site's code, so they
sit in `index.html` (near the top) and rarely need changing:

- the page title and the one-sentence description used in search results and
  link previews (`<title>`, `description`, `og:description`)
- the preview image — regenerate it with `python3 tools/make_images.py`
  if your name or URL changes.
