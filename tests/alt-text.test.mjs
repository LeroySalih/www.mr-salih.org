import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "../build.mjs";
import { checkAlt } from "../tools/check-alt.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const report = (ps) => ps.map((p) => `${p.page}: ${p.reason}\n    ${p.tag}`).join("\n");

test("every image on every page of a fresh build has alt text", () => {
  const out = mkdtempSync(join(tmpdir(), "site-alt-"));
  build(root, out);
  const problems = checkAlt(out);
  assert.equal(problems.length, 0, `images without proper alt text:\n${report(problems)}`);
});

test("every image in the committed site/ (what nginx serves) has alt text", () => {
  const problems = checkAlt(join(root, "site"));
  assert.equal(problems.length, 0, `images without proper alt text:\n${report(problems)}`);
});

test("the alt checker catches missing, empty and placeholder alt text and unnamed SVGs", () => {
  const dir = mkdtempSync(join(tmpdir(), "alt-fixture-"));
  mkdirSync(join(dir, "projects"));
  writeFileSync(join(dir, "projects/x.html"), '<img src="/images/avatar-tablet-drill.webp" alt="">'); // decorative only on Home
  writeFileSync(
    join(dir, "index.html"),
    [
      '<img class="logo" src="/images/logo.png" alt="">', '<img src="/images/avatar-tablet-drill.webp" alt="">',
      '<img src="/images/a.webp" alt="A drill on a bench">', '<svg aria-hidden="true"></svg>',
      '<svg role="img" aria-label="Cycle"></svg>', '<input type="text">', "<!-- <img src=/c.webp> -->",
      '<img src="/images/missing.webp">', '<img src="/images/b.webp" alt="  ">', '<img src="/images/c.webp" alt="c.webp">',
      '<img src="/images/d.webp" alt="Photo">', '<svg width="10"></svg>', '<input type="image" src="/go.png">',
    ].join("\n")
  );
  const found = checkAlt(dir).map((p) => `${p.page} ${p.tag.match(/src="([^"]+)"|<svg[^>]*>/)[0]}`).sort();
  assert.deepEqual(found, [
    '/index.html <svg width="10">', '/index.html src="/go.png"', '/index.html src="/images/b.webp"',
    '/index.html src="/images/c.webp"', '/index.html src="/images/d.webp"', '/index.html src="/images/missing.webp"',
    '/projects/x.html src="/images/avatar-tablet-drill.webp"',
  ]);
});
