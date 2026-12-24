# Mr. Salih website

Five static pages (Home, About, Subjects, Projects, Contact) served by nginx in Docker Compose.

The site is also live at www.mr-salih.uk, deployed from the `main` branch after Leroy approves it on the UK dashboard (settings in `deploy/dino-app.json`).

## Layout

- `src/` page sources and the shared `partials/header.html` and `partials/footer.html`
- `src/site.config.json` the contact email (the only place it is written)
- `public/` CSS (`tokens.css` holds all design tokens, `fonts.css` the font files), JS, images and fonts (served from this site, never from Google)
- `build.mjs` stitches `src/` and `public/` into `site/` (no dependencies, Node 20+)
- `site/` generated output, **committed** so the server never needs to build
- `nginx/` all nginx settings; `docker-compose.yml` runs them

## UK-only pages (www.mr-salih.uk)

Both live sites serve the same `site/`. What only the UK site may show goes in `site/_uk/`, which `nginx/conf.d/site.conf` opens where `$site_country` is `uk` (see below); on www.mr-salih.org it is "not found".

- `src/_uk/` UK-only pages, `public/_uk/` UK-only files
- `<!--@uk--> ... <!--@end-uk-->` in a page: a block for the UK copy of that page only (used in `src/docs.html`)
- `src/gdpr-docs.json` the one list of documents on GDPR Docs, public and on request. The files are in `public/_uk/docs/gdpr/files/`; the on-request documents must never be added to this repository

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

Every later deploy is `scripts/deploy.sh`, run by the dashboard agent once Leroy approves it (live follows `main`). By hand:

```bash
git pull
```

nginx serves the mounted `site/` folder, so new files are live at once. After an nginx config change run `docker compose restart web`.

## Cloudflare tunnel

The server already runs a `cloudflared` container on the external `dino-app` network (from the planner project). This stack joins that network as container `mr-salih-web`, so no second tunnel is needed:

1. Start this stack: `docker compose up -d` (the planner stack must be running so `dino-app` exists).
2. In Cloudflare Zero Trust, open the existing tunnel, then Public hostnames, add `mr-salih.org` (and `www.mr-salih.org` if wanted) with service `HTTP` and URL `mr-salih-web:80`.
3. In the Cloudflare dashboard turn off Email Address Obfuscation and Rocket Loader (they inject scripts that the site's security policy blocks and would break the email link).
4. Once it works, the `ports:` entry on `web` (127.0.0.1:8080) can be removed. It is only for `curl` checks on the server.

## Placeholders still to fill in

The URLs for LinkedIn, GitHub and the Kerf, DINO and AI Marking cards on the home page. Their buttons are removed until there is somewhere to link to.

## Which country a site is for

nginx works out `$site_country` (`uk` or `sa`) for each request, in `nginx/conf.d/country.conf`: `INSTALLATION_COUNTRY` if it is set (in the server's `.env` file, next to `docker-compose.yml`), otherwise the live host name (`mr-salih.uk` or `mr-salih.org`). On the preview, a flag and drop-down in the header let the reviewer switch country (it starts on the UK). They are never there when `INSTALLATION_COUNTRY` is set, nor on the live host names.

For UK-only pages and files, see above. To show part of a shared page (such as the header) in one country only, wrap it in `<!--# if expr="$site_country = uk" -->` and `<!--# endif -->` (these can't be nested). To keep a whole address to one country, use `if ($site_country != uk) { return 404; }` in its nginx location. Every answer names its country in the `X-Site-Country` header.
