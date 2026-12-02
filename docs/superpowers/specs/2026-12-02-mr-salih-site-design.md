# Mr. Salih website: design

Date: 2026-12-02. Source of truth for visuals and text: `Mr. Salih — Teacher of Technology.html` (unpack with the script in the build brief into `/tmp/ref`, never into the project). Full requirements: `Build brief for Claude Code Mr. Salih website.md`. This doc records only the decisions made on top of the brief.

## Intent

A personal site for Mr. Salih (teacher of technology): Home, About, Subjects, Projects, Contact. The design is final; the job is a faithful, real, working build.

## Goals

- Five pages matching the reference in layout, exact text, colours, fonts, at 390 / 768 / 1440 px.
- Working nav (aria-current), project filter (aria-pressed), subject jump links, reduced-motion-aware rotating badge.
- Accessible: alt text on every image, real buttons/links, keyboard use, contrast >= 4.5:1.

## Non-goals / anti-goals

- No server-side code, no database, no form, no third-party form or email service.
- No design changes, no rewritten copy, no invented URLs.
- Do not hide or alter placeholders the owner has not answered.
- Extracted reference files are never saved in the project; the export file is never edited.

## Decisions (made with the owner)

- Hosting: the owner's VPS behind nginx, serving plain static files. Stack: plain HTML, CSS, vanilla JS.
- Deployment: Docker Compose running the official `nginx:alpine` image, serving the built `site/` folder from a shared volume (bind mount, read-only). Deployment on the VPS is `git pull` from GitHub; no build and no image rebuild. The owner will add a Cloudflare tunnel (`cloudflared`) themselves later, so TLS and public access are Cloudflare's job and nginx only speaks plain HTTP.
- Contact form removed. The Contact page keeps its hero, details card and "I can help with" card; the form is replaced by an "Email me" block linking to `mailto:leroy@mr-salih.org`. The footer on every page shows the same address.

## Approaches considered

1. Static pages + small Node form service. Rejected: owner dropped the form.
2. Static + third-party form service. Rejected: same reason.
3. Static, header/footer copied into all five files. Simple, but every nav/footer edit touches five files.
4. Static, header/footer kept as one partial each and stitched in by a small Node build script (no dependencies) that outputs plain HTML. **Recommended**; output is still deployable by copying a folder.

Owner chose static plus no form. Between 3 and 4 the build script is my call (see below).

## Structure (my call)

```
web-site/
  src/            pages + partials/header.html, partials/footer.html
  public/         css/tokens.css, css/site.css, js/site.js, images/*.webp, favicon
  build.mjs       stitches partials into site/ (run on the dev machine)
  site/           generated output, COMMITTED to git; this is what nginx serves
  docker-compose.yml, nginx/nginx.conf, nginx/conf.d/site.conf, README.md
```

- Self-contained: the VPS needs only Docker and git. No Node, no nginx install, no manual config. First deploy: `git clone` then `docker compose up -d`. Every later deploy: `git pull`. nginx reads the mounted `site/` folder, so new files are live immediately; only an nginx config change needs `docker compose restart web`.
- Because the VPS does no building, the generated `site/` folder is committed. The workflow is: edit `src/`, run `node build.mjs`, commit `src/` and `site/` together, push.
- `docker-compose.yml`: one service `web` (`nginx:alpine`, no custom image), bind-mounts `./site` and `./nginx` read-only, `restart: unless-stopped`, healthcheck, on a named network `web` so a `cloudflared` service can later be added to the same file and point at `http://web:80`. Port published only to the host loopback (`127.0.0.1:8080:80`) for testing; remove it once the tunnel is in place.
- All nginx settings live in the project under `nginx/`: `nginx.conf` (gzip, security headers, real-IP from Cloudflare, `server_tokens off`) and `conf.d/site.conf` (clean URLs so `/about` serves `about.html`, long cache for static assets and short for HTML, custom 404 page). Mounted into the container.
- A site update is: edit, `docker compose up -d --build`.

- Design tokens (colours, fonts, radii, widths) live once as CSS variables in `tokens.css`.
- Images are copied from the unpacked export with the names in the brief (`avatar-tablet-drill.webp`, `avatar-3d-printer.webp`, `avatar-coding.webp`, `subjects-hero.webp`) and the brief's alt texts. Project card pictures stay inline SVG.
- Fonts: Fraunces 600/700, Inter 400-700, Caveat 500/600 from Google Fonts (can be self-hosted later; same weights).
- Page titles and meta descriptions per page; clean URLs via nginx (`/about` serves `about.html`).

## Placeholders left as-is until the owner answers

`[YOUR LOCATION]` (Contact, footer), `[YEARS]` (About steps 1 and 3), `[KEY STAGES]` and `[EXAM BOARD]` (Subjects), URLs for Download CV, LinkedIn, GitHub and project card arrows (rendered as inert placeholders). Also open for the owner: review of topic-card and project text, whether Pop-in Observation Tool and MISBAH may be public, and the "Head of Technology" title.

## My calls (please check)

- Plain visible `mailto:` link, not obfuscated. Anyone can scrape it; say if you want it obfuscated with a few lines of JS.
- Build script instead of five copies of the header/footer.
- Google Fonts links initially.
- Built output (`site/`) is committed to git so the VPS can deploy with a plain `git pull`. The host port is loopback-only.
- Placeholder links use `href="#"` styled as normal but marked `aria-disabled` so they do not navigate.

## Verification

Compare each page to its reference page at the three widths in a browser; keyboard-tab through each page; check contrast and reduced-motion; run a Lighthouse accessibility pass.
