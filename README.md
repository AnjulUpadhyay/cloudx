# ☁️ cloudx — [cloudx.co.in](https://cloudx.co.in)

Personal portfolio of **Anjul Upadhyay** — Cloud & DevOps Engineer (GCP | AWS | OCI), Bangalore.

## Stack

- Static HTML, CSS and JavaScript; the homepage scroll story is drawn on a 2D canvas (`scene.js`), with no libraries
- `index.html` is generated: edit the files in `content/`, then run `python3 build.py`
- Hosted on **GitHub Pages**, DNS by **Cloudflare** (`cloudx.co.in`)

## Editing content

```bash
python3 build.py
```

Projects live in `content/projects.json`, experience in `content/experience.json`, and so on. Don't edit `index.html` by hand.

## Local development

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Deploy

Push to `main` — GitHub Pages does the rest.

```bash
git push origin main
```
