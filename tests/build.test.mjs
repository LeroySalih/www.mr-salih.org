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
  assert.equal((h.match(/<article/g) || []).length, 3);
  assert.match(h, /alt="Illustrated avatar of Mr\. Salih holding a tablet with a technical drawing and a cordless drill"/);
});

test("about has 4 journey steps, 2 [YEARS], coding avatar", () => {
  const h = page("about.html");
  assert.equal((h.match(/\[YEARS\]/g) || []).length, 2);
  assert.equal((h.match(/<li /g) || []).length >= 4, true);
  assert.match(h, /writing Python code at his desk/);
});

test("subjects has five ids and keeps placeholders", () => {
  const h = page("subjects.html");
  for (const id of ["maths", "dt", "cs", "ict", "workshop"]) assert.match(h, new RegExp(`id="${id}"`));
  assert.match(h, /\[KEY STAGES\]/);
  assert.match(h, /\[EXAM BOARD\]/);
});

test("projects has 7 cards with the right categories", () => {
  const h = page("projects.html");
  const cats = [...h.matchAll(/<article data-category="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(cats, ["dt", "dt", "web", "web", "ai", "web", "web"]);
});

test("contact has no form and keeps the location placeholder", () => {
  const h = page("contact.html");
  assert.doesNotMatch(h, /<form|<input|<select|<textarea/);
  assert.match(h, /\[YOUR LOCATION\]/);
  assert.match(h, /I can help with/);
});

test("hidden filter cards beat inline display styles", () => {
  const css = readFileSync(join(out, "css/site.css"), "utf8");
  assert.match(css, /\[data-category\]\[hidden\]\s*\{\s*display:\s*none\s*!important/);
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

test("materials wiki project page is built, linked from projects and marks Projects as current", () => {
  const h = page("projects/materials-wiki.html");
  assert.match(h, /<h1[^>]*>Materials <span[^>]*>Wiki<\/span><\/h1>/);
  assert.match(h, /href="https:\/\/materials-wiki\.mr-salih\.org\/"/);
  const marked = [...h.matchAll(/<a href="([^"]+)"[^>]*aria-current="page"/g)].map((m) => m[1]);
  assert.deepEqual(marked, ["/projects"]);
  for (const img of h.matchAll(/src="\/images\/([^"]+)"/g)) assert.ok(existsSync(join(out, "images", img[1])), img[1]);
  assert.match(page("projects.html"), /href="\/projects\/materials-wiki"/);
  assert.ok(existsSync(join(out, "images/materials-wiki-thumb.webp")));
});

test("materials wiki page and card do not mention past papers", () => {
  const card = /<article[^>]*>(?:(?!<\/article>)[\s\S])*Materials Wiki[\s\S]*?<\/article>/.exec(page("projects.html"))[0];
  for (const h of [page("projects/materials-wiki.html"), card]) {
    assert.doesNotMatch(h, /past paper|exam question|mark scheme|materials-papers/i);
  }
});

test("database practice project page is built, linked from projects with a thumbnail, and marks Projects as current", () => {
  const h = page("projects/db-sim.html");
  assert.match(h, /<h1[^>]*>Database <span[^>]*>Practice<\/span><\/h1>/);
  assert.match(h, /href="https:\/\/db-sim\.mr-salih\.org\/"/);
  const marked = [...h.matchAll(/<a href="([^"]+)"[^>]*aria-current="page"/g)].map((m) => m[1]);
  assert.deepEqual(marked, ["/projects"]);
  for (const img of h.matchAll(/src="\/images\/([^"]+)"/g)) assert.ok(existsSync(join(out, "images", img[1])), img[1]);
  const p = page("projects.html");
  assert.match(p, /href="\/projects\/db-sim"/);
  assert.match(p, /src="\/images\/db-sim-thumb\.webp"/);
  assert.ok(existsSync(join(out, "images/db-sim-thumb.webp")));
});
