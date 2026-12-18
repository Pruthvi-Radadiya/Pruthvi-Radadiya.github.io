# Pruthvi Radadiya — Portfolio

A static, dependency-free portfolio site (HTML + CSS + vanilla JS).

- `index.html` — all content
- `styles.css` — design system & layout
- `main.js` — the live LiDAR point-cloud hero (ray-cast against a procedural street scene), the
  sensor-modality switcher, the pick-cell HMI demo, and scroll reveals
- `assets/img/` — project images (WebP), taken from the GitHub repos

## Run locally

```
python -m http.server 5173
```
then open http://localhost:5173

## Publish on GitHub Pages

1. Create a repo named `Pruthvi-Radadiya.github.io`
2. Push these files to `main`
3. The site goes live at https://pruthvi-radadiya.github.io

## Editing

- Text: everything is in `index.html`, one `<section>` per block.
- Add a project: copy an `<article class="project">` block; add `project--flip` to alternate sides.
- Accent colour: change `--accent` at the top of `styles.css`.
