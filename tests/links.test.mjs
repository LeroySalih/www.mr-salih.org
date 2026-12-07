import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "../build.mjs";
import { checkLinks } from "../tools/check-links.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const report = (broken) => broken.map((b) => `${b.from}: ${b.link} (${b.reason})`).join("\n");

test("every internal link in a fresh build points to an existing page, file or #id", () => {
  const out = mkdtempSync(join(tmpdir(), "site-links-"));
  build(root, out);
  const broken = checkLinks(out);
  assert.equal(broken.length, 0, `broken internal links:\n${report(broken)}`);
});

test("every internal link in the committed site/ (what nginx serves) resolves", () => {
  const broken = checkLinks(join(root, "site"));
  assert.equal(broken.length, 0, `broken internal links:\n${report(broken)}`);
});

test("the checker catches missing pages, files and #ids, and allows placeholders", () => {
  const dir = mkdtempSync(join(tmpdir(), "links-fixture-"));
  mkdirSync(join(dir, "css"));
  writeFileSync(join(dir, "css/site.css"), "a{background:url(/images/gone.png)}");
  writeFileSync(join(dir, "about.html"), '<h2 id="me">Me</h2>');
  writeFileSync(
    join(dir, "index.html"),
    [
      '<a href="/about">ok</a>', '<a href="/about.html#me">ok</a>', '<a href="#top" id="top">ok</a>',
      '<a href="#">placeholder</a>', '<a href="https://example.com/x">external</a>', '<a href="mailto:a@b.c">mail</a>',
      '<link href="/css/site.css?v=1">',
      '<a href="/missing">bad</a>', '<a href="/about#nope">bad</a>', '<img src="/images/x.webp">',
      '<a href="https://www.mr-salih.org/gone">bad</a>',
    ].join("\n")
  );
  const links = checkLinks(dir).map((b) => b.link).sort();
  assert.deepEqual(links, ["/about#nope", "/images/gone.png", "/images/x.webp", "/missing", "https://www.mr-salih.org/gone"]);
});
