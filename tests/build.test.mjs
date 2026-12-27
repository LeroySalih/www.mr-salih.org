import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "../build.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = mkdtempSync(join(tmpdir(), "site-"));
build(root, out);
const page = (f) => readFileSync(join(out, f), "utf8");
const email = JSON.parse(readFileSync(join(root, "src/site.config.json"), "utf8")).email;
const pages = ["index", "about", "subjects", "projects", "contact"];

test("header and footer are injected on every page", () => {
  for (const p of pages) {
    const html = page(`${p}.html`);
    assert.ok(!html.includes("<!--@header-->") && !html.includes("<!--@footer-->"), p);
    assert.match(html, /<header/, p);
    assert.match(html, /<footer/, p);
  }
});

test('current page link gets aria-current="page" and no other link does', () => {
  const current = { index: "/", about: "/about", subjects: "/subjects", projects: "/projects", contact: "/contact" };
  for (const p of pages) {
    const html = page(`${p}.html`);
    const marked = [...html.matchAll(/<a href="([^"]+)"[^>]*aria-current="page"/g)].map((m) => m[1]);
    assert.deepEqual(marked, [current[p]], p);
  }
});

test("footer has a mailto link built from site.config.json", () => {
  for (const p of pages) assert.ok(page(`${p}.html`).includes(`href="mailto:${email}"`), p);
  assert.ok(!page("index.html").includes("{{email}}"));
});

test("public assets are copied to site/", () => {
  assert.ok(existsSync(join(out, "css/tokens.css")));
  assert.ok(readdirSync(join(out, "images")).includes("avatar-coding.webp"));
});

test("no runtime tags or placeholder email remain", () => {
  for (const p of pages) {
    const html = page(`${p}.html`);
    assert.doesNotMatch(html, /x-dc|sc-for|sc-if|dc-import|sc-camel|\[YOUR EMAIL\]/, p);
  }
});

test("home has the five sections and the avatar alt text", () => {
  const h = page("index.html");
  const order = ["Hello, I’m", ">About Me<", "Selected Projects", "What I Teach", "Design it. Make it. Test it."].map((t) => h.indexOf(t));
  assert.ok(order.every((i) => i > 0) && order.every((v, i) => i === 0 || v > order[i - 1]), order.join());
  assert.equal((h.match(/<h1/g) || []).length, 1);
  assert.equal((h.match(/<article/g) || []).length, 2);
  assert.match(h, /alt="Illustrated avatar of Mr\. Salih holding a tablet with a technical drawing and a cordless drill"/);
});

test("about has 4 journey steps, 4 years consulting, teaching since 2017, coding avatar", () => {
  const h = page("about.html");
  assert.match(h, />4 YEARS<\/p>\s*<h3[^>]*>Management consulting/);
  assert.doesNotMatch(h, /\[YEARS\]/);
  assert.match(h, /SINCE 2017/);
  assert.match(h, /Teaching in Saudi Arabia/);
  assert.equal((h.match(/<li /g) || []).length >= 4, true);
  assert.match(h, /writing Python code at his desk/);
});

test("subjects has six ids and names the exam boards", () => {
  const h = page("subjects.html");
  for (const id of ["maths", "dt", "cs", "ict", "business", "workshop"]) assert.match(h, new RegExp(`id="${id}"`));
  assert.match(h, /KS3, KS4 &amp; KS5 · EDEXCEL/);
  assert.match(h, /KS3 · GCSE \(EDEXCEL 1DT0\)/);
  assert.match(h, /KS3 · iGCSE \(AQA &amp; EDEXCEL\)/);
  assert.match(h, /KS3 · iGCSE \(EDEXCEL 4IT1\)/);
  assert.match(h, />iGCSE \(EDEXCEL\)</);
});

test("Maths Ranger and Reading Ranger are the only projects, each linked to its own country's address", () => {
  // What nginx makes of the country blocks is checked in tests/nginx.test.sh, against the real container.
  for (const f of ["index.html", "projects.html"]) {
    const cards = page(f).match(/<article[\s\S]*?<\/article>/g);
    assert.equal(cards.length, 2, f);
    for (const [i, app] of ["maths-ranger", "reading-ranger"].entries()) {
      const [, uk, sa] = /<!--# if expr="\$site_country = uk" -->([\s\S]*?)<!--# else -->([\s\S]*?)<!--# endif -->/.exec(cards[i]);
      const hrefs = (h) => [...h.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
      assert.deepEqual(hrefs(uk), [`https://${app}.mr-salih.uk/`], f);
      assert.deepEqual(hrefs(sa), [`https://${app}.mr-salih.org/`], f);
      assert.equal(hrefs(cards[i]).length, 2, f);
    }
  }
});

test("no page mentions a project that was taken off the site", () => {
  for (const f of readdirSync(out, { recursive: true }).filter((f) => f.endsWith(".html") && !f.startsWith("_uk")))
    assert.doesNotMatch(page(f), /\bKerf\b|\bDINO\b|\bUMS\b|Materials Wiki|Database Practice|AI Marking|data-filter/, f);
  assert.ok(!existsSync(join(out, "projects")));
});

test("contact has no form and shows the location", () => {
  // The header is left out: its preview-only country drop-down is a <select>.
  const h = page("contact.html").replace(/<header[\s\S]*?<\/header>/, "");
  assert.doesNotMatch(h, /<form|<input|<select|<textarea/);
  assert.doesNotMatch(h, /\[YOUR LOCATION\]/);
  assert.match(h, /Saudi Arabia/);
  assert.match(h, /I can help with/);
});

test("footer shows the location on every page", () => {
  for (const f of ["index.html", "about.html", "subjects.html", "projects.html", "contact.html", "404.html", "docs.html", "docs/study-guides.html"]) {
    const h = page(f);
    assert.doesNotMatch(h, /\[YOUR LOCATION\]/, f);
    assert.match(h, /<footer[\s\S]*Saudi Arabia[\s\S]*<\/footer>/, f);
  }
});

test("home badge shows the design cycle once round the ring", () => {
  const h = page("index.html");
  assert.match(h, /<textPath href="#ring">INV\. • DESIGN • MAKE • EVAL • <\/textPath>/);
  assert.doesNotMatch(h, /CODE • MAKE/);
});

test("nginx: home is served by an exact-match location, not by the index directive", () => {
  const conf = readFileSync(join(root, "nginx/conf.d/site.conf"), "utf8");
  assert.match(conf, /location = \/ \{\s*try_files \/index\.html/);
  assert.doesNotMatch(conf, /^\s*index\s/m);
});

test("css and js links carry a content hash", () => {
  for (const p of pages) {
    const html = page(`${p}.html`);
    assert.match(html, /href="\/css\/tokens\.css\?v=[0-9a-f]{8}"/, p);
    assert.match(html, /href="\/css\/site\.css\?v=[0-9a-f]{8}"/, p);
    assert.match(html, /src="\/js\/site\.js\?v=[0-9a-f]{8}"/, p);
  }
});

test("Docs is in the menu, lists Study Guides, and every study plan PDF downloads", () => {
  const d = page("docs.html");
  assert.match(page("index.html"), /<a href="\/docs" data-page="docs">Docs<\/a>/);
  assert.match(d, /href="\/docs\/study-guides"/);
  const h = page("docs/study-guides.html");
  assert.match(h, /<h1[^>]*>Study <span[^>]*>Guides<\/span><\/h1>/);
  const links = [...h.matchAll(/href="\/downloads\/study-guides\/([^"]+\.pdf)"/g)].map((m) => m[1]);
  assert.equal(links.length, 14);
  for (const f of links) assert.ok(existsSync(join(out, "downloads/study-guides", f)), f);
  for (const f of [d, h]) {
    const marked = [...f.matchAll(/<a href="([^"]+)"[^>]*aria-current="page"/g)].map((m) => m[1]);
    assert.deepEqual(marked, ["/docs"]);
  }
});

test("no page mentions specification points", () => {
  const files = readdirSync(out, { recursive: true }).filter((f) => f.endsWith(".html"));
  for (const f of files) {
    const text = page(f).replace(/<[^>]+>/g, " ");
    assert.doesNotMatch(text, /\bspec(ification)?\b\s*(point)?s?\s*\d/i, f);
    assert.doesNotMatch(text, /\b\d+\.\d+\.\d+[a-z]?\b/, f);
  }
  const downloads = readdirSync(join(out, "downloads"), { recursive: true });
  for (const f of downloads) assert.doesNotMatch(f, /\d-\d/, f);
});

test("no page shows a placeholder in square brackets and capitals, such as [YEARS]", () => {
  const placeholder = /\[[A-Z][A-Z0-9 &;,.\/'’_-]+\]/;
  for (const caught of ["[YEARS]", "[EXAM BOARD]", "[DATE & TIME]"]) assert.match(caught, placeholder);
  for (const allowed of ["[1]", "[data-filter]", "[a note]"]) assert.doesNotMatch(allowed, placeholder);
  const files = readdirSync(out, { recursive: true }).filter((f) => f.endsWith(".html"));
  assert.ok(files.length >= 10);
  // The whole page is searched, so titles, descriptions and alt text count too.
  for (const f of files) assert.doesNotMatch(page(f).replaceAll("&amp;", "&"), placeholder, f);
});

test("fonts are served from this site, never from Google", () => {
  const css = readFileSync(join(out, "css/fonts.css"), "utf8");
  const files = [...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]);
  assert.ok(files.length > 0);
  for (const f of files) assert.ok(f.startsWith("/fonts/") && existsSync(join(out, f)), f);
  for (const family of ["Inter", "Fraunces", "Caveat"]) assert.ok(css.includes(`font-family: ${family};`), family);
  for (const f of readdirSync(out, { recursive: true }).filter((f) => /\.(html|css|js)$/.test(f))) {
    assert.doesNotMatch(page(f), /fonts\.(googleapis|gstatic)\.com/, f);
    if (f.endsWith(".html")) assert.match(page(f), /href="\/css\/fonts\.css\?v=[0-9a-f]{8}"/, f);
  }
  const csp = readFileSync(join(root, "nginx/security-headers.conf"), "utf8");
  assert.match(csp, /font-src 'self'/);
  assert.doesNotMatch(csp, /googleapis|gstatic/);
});
