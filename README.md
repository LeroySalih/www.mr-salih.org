# Mr. Salih website

Five static pages (Home, About, Subjects, Projects, Contact) served by nginx in Docker Compose.

## Layout

- `src/` page sources and the shared `partials/header.html` and `partials/footer.html`
- `src/site.config.json` the contact email (the only place it is written)
- `public/` CSS (`tokens.css` holds all design tokens), JS and images
- `build.mjs` stitches `src/` and `public/` into `site/` (no dependencies, Node 20+)
- `site/` generated output, **committed** so the server never needs to build
- `nginx/` all nginx settings; `docker-compose.yml` runs them

## Change the site

```bash
node build.mjs     # regenerate site/
npm test           # build and content checks
git add -A && git commit -m "..." && git push
```

## Deploy on the VPS (needs only Docker and git)

First time:

```bash
git clone <repo-url> web-site && cd web-site
docker compose up -d
```

Every later deploy:

```bash
git pull
```

nginx serves the mounted `site/` folder, so new files are live at once. After an nginx config change run `docker compose restart web`.

## Cloudflare tunnel

Add a `cloudflared` service to `docker-compose.yml` on the same `web` network and point its public hostname at `http://web:80`. Then remove the `ports:` entry from the `web` service so only the tunnel can reach nginx.

## Placeholders still to fill in

`[YOUR LOCATION]`, `[YEARS]`, `[KEY STAGES]`, `[EXAM BOARD]`, and the URLs for Download CV, LinkedIn, GitHub and the project cards (shown as inert links until then).
