import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "../build.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = mkdtempSync(join(tmpdir(), "site-a11y-"));
build(root, out);
const pages = ["index", "about", "subjects", "projects", "contact", "projects/materials-wiki", "projects/db-sim", "docs", "docs/study-guides", "_uk/docs", "_uk/docs/gdpr"];

test("every image has alt text (empty only on the quote-band photo)", () => {
  for (const p of pages) {
    const html = readFileSync(join(out, `${p}.html`), "utf8");
    for (const tag of html.match(/<img\b[^>]*>/g) || []) {
      assert.match(tag, /\balt="/, `${p}: ${tag}`);
      if (/\balt=""/.test(tag) && !/class="logo"|data-flag=/.test(tag)) assert.equal(p, "index", "empty alt only on the logo, the country flags and the Home quote-band photo");
    }
  }
});

test("each page has one h1, a title, a description and a viewport meta", () => {
  for (const p of pages) {
    const html = readFileSync(join(out, `${p}.html`), "utf8");
    assert.equal((html.match(/<h1\b/g) || []).length, 1, p);
    assert.match(html, /<title>[^<]+<\/title>/, p);
    assert.match(html, /<meta name="description" content="[^"]+"/, p);
    assert.match(html, /name="viewport"/, p);
  }
});

test("links and buttons have accessible names", () => {
  for (const p of pages) {
    const html = readFileSync(join(out, `${p}.html`), "utf8");
    for (const m of html.matchAll(/<(a|button)\b([^>]*)>([\s\S]*?)<\/\1>/g)) {
      const text = m[3].replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "").trim();
      assert.ok(text || /aria-label="[^"]+"/.test(m[2]), `${p}: ${m[0].slice(0, 80)}`);
    }
  }
});
