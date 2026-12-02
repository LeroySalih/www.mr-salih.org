# Mr. Salih Website Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the five-page Mr. Salih static site, served by nginx in Docker Compose, deployable on the VPS with `git pull`.

**Architecture:** Hand-written HTML pages in `src/` share one header and one footer partial. A dependency-free Node script (`build.mjs`) stitches them into `site/`, which is committed. A `nginx:alpine` container bind-mounts `site/` and `nginx/` read-only. There is no server-side code.

**Tech Stack:** HTML, CSS (variables), vanilla JS, Node 20+ (`node:test` for build checks only), Docker Compose, nginx.

**Spec:** `docs/superpowers/specs/2026-12-02-mr-salih-site-design.md`. Visual and text reference: `Mr. Salih — Teacher of Technology.html`, unpacked with `tools/extract.py` into `/tmp/ref` (never into the project). Full requirements: `Build brief for Claude Code Mr. Salih website.md`.

## Global Constraints

- Exact text from the reference pages; no rewriting. Design unchanged.
- Tokens only in `public/css/tokens.css` (page bg #F7F6FD, text #14123A, body #3D3B63, muted #55537A, primary #6D3CE0, deep #5B2FD1, dark #3F1FA3, button indigo #4F46E5, card border #E4E0F7, light purple #F3EFFE, band #E9E2FD, footer navy #16143A, footer accent #C9B8FF; subject colours #3B6FE0, #1F9D57, #8B4FE8, #E8890C).
- Fonts: Fraunces 600/700, Inter 400/500/600/700, Caveat 500/600 (Google Fonts links).
- Content max width 1200px, 32px side padding; h1 84px Home / 68px others; h2 40-44px; radii cards 20-28px, bands 32px, footer top 48px; touch targets >= 44px; contrast >= 4.5:1.
- Do not copy `x-dc`, `sc-for`, `sc-if`, `dc-import` tags; rebuild as plain HTML/JS.
- Placeholders stay literal and visible: `[YOUR LOCATION]`, `[YEARS]`, `[KEY STAGES]`, `[EXAM BOARD]`. The contact email is the one the owner gave (recorded in the design doc), kept in a single place (`src/site.config.json`, key `email`) and rendered as a `mailto:` link in the footer on every page and on Contact. The build script injects it; pages never hard-code it.
- No target URLs invented: Download CV, LinkedIn, GitHub, project card arrows are inert (`href="#"`, `aria-disabled="true"`).
- Every image has alt text (texts in the brief), except the small round Home quote-band photo (`alt=""`). Project card pictures are inline SVG.
- Home h1 is the only page with the 84px size. Rotating badge turns once per 24s and stops under `prefers-reduced-motion`.
- Project filter buttons use `aria-pressed`; nav current link uses `aria-current="page"`.
- Work on `main`; commit straight to it.

## Review Focus

- JS disabled: Projects and Home still show all cards, jump links still jump via `#id` anchors.
- Filter counts match the brief (All 5, Web Apps 3, Design & Technology 1, AI Tools 1), so no filter shows an empty grid.
- Anchor jumps from Subjects hero land below any sticky header (`scroll-margin-top`).
- 390px width: no horizontal scroll on any page.
- Unknown URL returns the custom 404 page with status 404, not the home page.

---

### Task 1: Scaffold, tokens, shared parts, build script

**Files:**
- Create: `tools/extract.py` (the script from the brief, unchanged), `build.mjs`, `src/site.config.json`, `src/partials/header.html`, `src/partials/footer.html`, `public/css/tokens.css`, `public/css/site.css`, `public/js/site.js`, `tests/build.test.mjs`, `.gitignore`, `package.json` (`"type":"module"`, scripts `build`, `test`)
- Copy: the four webp images from `/tmp/ref/images` to `public/images/` with the brief's names.

**Interfaces:**
- Produces: `node build.mjs` reads `src/*.html`, replaces `<!--@header-->` and `<!--@footer-->` with the partials, replaces `{{email}}` from `src/site.config.json`, sets `aria-current="page"` on the nav link whose `data-page` equals the page's `<body data-page="...">`, copies `public/` into `site/`, writes `site/<page>.html`. CLI only.
- `site.js` initialises `[data-filter-group]` on load (contract in Task 6).

- [ ] **Step 1: Write failing build tests** in `tests/build.test.mjs` using `node:test`, building a fixture page: `test('header and footer are injected')`, `test('current page link gets aria-current="page" and others do not')`, `test('footer has a mailto link built from site.config.json email')`, `test('public assets are copied to site/')`.
- [ ] **Step 2: Run** `node --test tests/` → FAIL (no `build.mjs`).
- [ ] **Step 3: Implement `build.mjs`** per Interfaces (plain `fs`, no dependencies), and the header/footer partials from the reference (logo letter S, name, five nav links with `data-page`, inert "Download CV" button; footer three columns, handwritten "Let's make something!", placeholder location, `{{email}}` mailto link). Read exact markup from the `__bundler/template` blocks in `/tmp/ref/home.html`.
- [ ] **Step 4: Write `tokens.css`** (all Global Constraints values as CSS variables) and base `site.css` (reset, fonts, container, header, footer, buttons, pills, focus ring, `prefers-reduced-motion`).
- [ ] **Step 5: Run** `node --test tests/` → PASS.
- [ ] **Step 6: Commit** `git add -A && git commit -m "feat: scaffold build, tokens, shared header and footer"`

### Task 2: Docker Compose and nginx configuration

**Files:**
- Create: `docker-compose.yml`, `nginx/nginx.conf`, `nginx/conf.d/site.conf`, `src/404.html`, `README.md`, `tests/nginx.test.sh`

**Interfaces:**
- Produces: service `web` on network `web`, listening on 80, published as `127.0.0.1:8080:80`; serves `/usr/share/nginx/html` from `./site`; `/about` serves `about.html` (same for `subjects`, `projects`, `contact`); unknown paths return status 404 with `404.html`.

- [ ] **Step 1: Write `tests/nginx.test.sh`**: runs `docker compose up -d`, then `curl -s -o /dev/null -w '%{http_code}'` against `/`, `/about`, `/projects`, `/nope` expecting `200 200 200 404`, checks `Content-Encoding: gzip` for `/css/site.css` with `Accept-Encoding: gzip`, then `docker compose down`.
- [ ] **Step 2: Run** `sh tests/nginx.test.sh` → FAIL (no compose file).
- [ ] **Step 3: Write the config.** `nginx.conf`: `server_tokens off`, gzip for html/css/js/svg, real IP from Cloudflare via `CF-Connecting-IP`. `site.conf`: `try_files $uri $uri.html $uri/ =404`, `/` to `index.html`, 1-year cache for `/css`, `/js`, `/images`, no-cache for HTML, `error_page 404 /404.html`, security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, a CSP allowing Google Fonts and inline SVG). Compose: `nginx:alpine`, read-only mounts, `restart: unless-stopped`, healthcheck.
- [ ] **Step 4: Run** `node build.mjs && sh tests/nginx.test.sh` → PASS (needs a built `site/`; a stub `index.html` is fine until Task 3).
- [ ] **Step 5: Write `README.md`**: dev (`node build.mjs`), deploy (`git clone`, `docker compose up -d`; update `git pull`; config change `docker compose restart web`), and how to add a `cloudflared` service pointing at `http://web:80`.
- [ ] **Step 6: Commit** `git add -A && git commit -m "feat: docker compose and nginx config"`

### Task 3: Home page

**Files:** Create `src/index.html`; modify `public/css/site.css`.

**Interfaces:**
- Consumes: Task 1 build and partials; Task 6 filter contract for the three Selected Projects cards.
- Produces: `site/index.html` with `<body data-page="home">`.

- [ ] **Step 1: Add to `tests/build.test.mjs`** `test('home has the five sections')`: builds and asserts `site/index.html` contains, in order, hero, About Me, Selected Projects, What I Teach and quote band headings, four stat tiles, three project cards, five teaching items, one `<h1>`, and the avatar `alt` text from the brief.
- [ ] **Step 2: Run** tests → FAIL.
- [ ] **Step 3: Build `src/index.html`** from the `__bundler/template` in `/tmp/ref/home.html` for exact text, structure and styles: hero (name, role, intro, two buttons, three round links, avatar with radial mask, handwritten note, rotating "Design, Code, Make" badge, 24s turn), About Me card, Selected Projects (3 cards, inline SVG pictures), What I Teach (5 items), quote band (small round photo `alt=""`).
- [ ] **Step 4: Run** tests → PASS; view at 1440px through the compose stack and compare with the reference.
- [ ] **Step 5: Commit** `git add -A && git commit -m "feat: home page"`

### Task 4: About page

**Files:** Create `src/about.html`; modify `site.css`.

- [ ] **Step 1: Add test** `test('about has journey (4 steps), how I teach (4), skills (11 pills)')`, asserting `[YEARS]` appears exactly twice (steps 1 and 3) and the coding avatar alt text is present.
- [ ] **Step 2: Run** tests → FAIL.
- [ ] **Step 3: Build `src/about.html`** from `/tmp/ref/about.html`: hero with coding avatar (faded edges), My Journey, How I Teach, Skills & Tools. `<body data-page="about">`.
- [ ] **Step 4: Run** tests → PASS; compare at 390 / 768 / 1440.
- [ ] **Step 5: Commit** `git add -A && git commit -m "feat: about page"`

### Task 5: Subjects page

**Files:** Create `src/subjects.html`; modify `site.css`.

**Interfaces:** Block ids `maths`, `dt`, `cs`, `ict`, `workshop`; jump links are `<a href="#id">` styled as buttons, with `scroll-margin-top` and smooth scrolling (off under reduced motion).

- [ ] **Step 1: Add tests** `test('subjects has five blocks with ids and 4 topic cards each')`, `test('hero image has 32px radius and no mask class')`, and that `[KEY STAGES]` and `[EXAM BOARD]` remain in the Maths block and `[EXAM BOARD]` in Computer Science.
- [ ] **Step 2: Run** tests → FAIL.
- [ ] **Step 3: Build `src/subjects.html`** from `/tmp/ref/subjects.html`: hero (subjects image, jump links), blocks Maths, Design & Technology, Computer Science, ICT, Workshop & Making (dark #16143A block), Contact band.
- [ ] **Step 4: Run** tests → PASS; click each jump link in the browser and confirm the block heading is visible.
- [ ] **Step 5: Commit** `git add -A && git commit -m "feat: subjects page"`

### Task 6: Projects page and filter behaviour

**Files:** Create `src/projects.html`, `tests/filter.test.mjs`; modify `public/js/site.js`, `site.css`, `src/index.html` (wire the Home filter).

**Interfaces:**
- Produces: markup contract `[data-filter-group]` containing `button[data-filter="all|dt|web|ai"]` with `aria-pressed`, and cards `[data-category="dt|web|ai"]`. Kerf = dt; DINO, Pop-in Observation Tool, MISBAH = web; AI Marking = ai. `function initFilters(root: Document): void` in `site.js` hides non-matching cards with the `hidden` attribute and moves `aria-pressed` to the clicked button.

- [ ] **Step 1: Write `tests/filter.test.mjs`** (a small DOM such as `linkedom` as a dev dependency, or verify in the browser in Step 4): "AI Tools" leaves only AI Marking visible; "Web Apps" leaves 3; "Design & Technology" leaves 1; "All" restores 5; exactly one button has `aria-pressed="true"`.
- [ ] **Step 2: Run** tests → FAIL.
- [ ] **Step 3: Implement `initFilters`** and build `src/projects.html` from `/tmp/ref/projects.html`: hero, filter buttons, 5 cards (inline SVG picture, label, title, description, tags, inert arrow). Without JS all cards show.
- [ ] **Step 4: Run** tests → PASS; also verify in the browser on Home and Projects.
- [ ] **Step 5: Commit** `git add -A && git commit -m "feat: projects page and filter"`

### Task 7: Contact page (email block, no form)

**Files:** Create `src/contact.html`; modify `site.css`.

- [ ] **Step 1: Add test** `test('contact has no form and a mailto link from the config email')` asserting no `<form>`, `<input>` or `<select>`, `[YOUR LOCATION]` present, and the details card and "I can help with" card present.
- [ ] **Step 2: Run** tests → FAIL.
- [ ] **Step 3: Build `src/contact.html`** from `/tmp/ref/contact.html`: hero, an "Email me" block (clear heading, `{{email}}` as a `mailto:` link, styled like the removed form card), details card, "I can help with" card.
- [ ] **Step 4: Run** tests → PASS.
- [ ] **Step 5: Commit** `git add -A && git commit -m "feat: contact page"`

### Task 8: Verification and polish

**Files:** modify as needed; create `tests/a11y.test.mjs`.

- [ ] **Step 1: Write `tests/a11y.test.mjs`** on built output: every `<img>` has `alt` (empty only on the quote-band photo), no `<a>`/`<button>` without accessible text, exactly one `<h1>` per page, each page has `<title>` and meta description, no `x-dc`/`sc-for`/`sc-if`/`dc-import` strings, placeholders unchanged.
- [ ] **Step 2: Run** `node --test tests/` → PASS (fix anything failing).
- [ ] **Step 3: Browser check** each page at 390, 768 and 1440px against the reference: no horizontal scroll, layout and text match; Tab through each page; badge stops with reduced motion on; Lighthouse accessibility >= 95; contrast >= 4.5:1.
- [ ] **Step 4: Run** `node build.mjs && docker compose up -d && sh tests/nginx.test.sh` → PASS.
- [ ] **Step 5: Commit** `git add -A && git commit -m "chore: verification and polish"`

## Self-review notes

Spec coverage: pages (Tasks 3-7), nginx, compose and `git pull` deploy (Task 2, README), tokens and fonts (Task 1), filter, jump links, aria-current, badge (Tasks 1, 3, 5, 6), mailto replacing the form (Task 7), placeholders (Tasks 1, 4, 5, 7, 8). Owner questions in the spec (review of topic and project text, publicity of Pop-in and MISBAH, "Head of Technology") are not build tasks and stay open.
