// GDPR Docs: on the UK site (www.mr-salih.uk) only. tests/nginx.test.sh checks the real server.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "../build.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = mkdtempSync(join(tmpdir(), "site-uk-"));
build(root, out);
const page = (f) => readFileSync(join(out, f), "utf8");
const main = (html) => html.replace(/<header[\s\S]*?<\/header>|<footer[\s\S]*?<\/footer>/g, "");
const text = (html) => main(html).replace(/<[^>]+>/g, "").replace(/\s+/g, " ");

// Exact sizes of the approved documents.
const sizes = {
  "school-data-agreement.pdf": 232231, "school-data-agreement.docx": 284939,
  "privacy-notice-schools.pdf": 69169, "privacy-notice-schools.docx": 281199,
  "model-wording-schools.pdf": 161424, "model-wording-schools.docx": 280099,
  "subprocessor-list.pdf": 144921, "subprocessor-list.docx": 279942,
  "privacy-notice-parents.pdf": 178839, "privacy-notice-parents.docx": 282305,
  "privacy-notice-pupils-7-to-11.pdf": 296638, "privacy-notice-pupils-7-to-11.docx": 424846,
  "privacy-notice-pupils-11-to-18.pdf": 326507, "privacy-notice-pupils-11-to-18.docx": 436949,
};

test("the 14 documents are the approved files and nothing else is in the folder", () => {
  const dir = join(out, "_uk/docs/gdpr/files");
  assert.deepEqual(readdirSync(dir).sort(), Object.keys(sizes).sort());
  for (const [f, size] of Object.entries(sizes)) {
    assert.equal(statSync(join(dir, f)).size, size, f);
    assert.equal(readFileSync(join(dir, f)).subarray(0, 4).toString("latin1"), f.endsWith(".pdf") ? "%PDF" : "PK\x03\x04", f);
  }
});

test("GDPR Docs links to every document in a new tab, named with PDF or Word", () => {
  const h = page("_uk/docs/gdpr.html");
  const links = [...h.matchAll(/<a href="\/docs\/gdpr\/files\/([^"]+)" target="_blank" rel="noopener"[^>]*>([^<]+)</g)];
  assert.deepEqual(links.map((m) => m[1]).sort(), Object.keys(sizes).sort());
  for (const [, file, label] of links) assert.match(label, file.endsWith(".pdf") ? /\w \(PDF\)$/ : /\w \(Word\)$/);
});

test("GDPR Docs shows the version or date printed in each document", () => {
  const h = page("_uk/docs/gdpr.html");
  const shown = [...h.matchAll(/<h3[^>]*>([^<]+)<\/h3>\s*<p[^>]*>(Version \d+|Updated [^.<]+)/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(shown, [
    ["School data agreement", "Version 5"],
    ["Privacy notice for schools", "Version 3"],
    ["Model wording for schools", "Updated 27 December 2026"],
    ["Subprocessor list", "Version 3"],
    ["Privacy notice for parents and carers", "Version 5"],
    ["Privacy notice for ages 7 to 11", "Version 3"],
    ["Privacy notice for ages 11 to 18", "Version 4"],
  ]);
});

test("GDPR Docs has its sections in order and names no person", () => {
  const h = page("_uk/docs/gdpr.html");
  const headings = [...main(h).matchAll(/<h2[^>]*>([^<]+)</g)].map((m) => m[1]);
  assert.deepEqual(headings, ["For schools", "For parents and carers", "For pupils", "Available on request", "Contact and complaints"]);
  assert.match(text(h), /ICO registration number ZC334682\.\s*$/);
  assert.doesNotMatch(text(h), /Leroy|Mr\. Salih/);
  assert.match(h, /href="mailto:privacy@mr-salih\.org"/);
  assert.match(h, /href="https:\/\/ico\.org\.uk\/make-a-complaint\/"/);
});

test("on-request documents are names only, with no link", () => {
  const { onRequest } = JSON.parse(readFileSync(join(root, "src/gdpr-docs.json"), "utf8"));
  assert.deepEqual(onRequest, [{ name: "Data protection impact assessment (DPIA)" }]);
  assert.match(page("_uk/docs/gdpr.html"), /<li>Data protection impact assessment \(DPIA\)<\/li>/);
});

test("only the UK docs page links to GDPR Docs; no shared page mentions it", () => {
  assert.match(page("_uk/docs.html"), /<a href="\/docs\/gdpr"[^>]*>GDPR Docs<\/a>/);
  for (const f of readdirSync(out, { recursive: true }).filter((f) => f.endsWith(".html"))) {
    assert.doesNotMatch(page(f), /<!--@|drive\.google/, f);
    if (!f.startsWith("_uk")) assert.doesNotMatch(page(f) + f, /gdpr/i, f);
  }
});

test("nginx opens the UK pages by $site_country, which only the live UK host names set to uk", () => {
  const conf = readFileSync(join(root, "nginx/conf.d/site.conf"), "utf8");
  assert.match(conf, /map \$site_country \$uk_root \{\s*default\s+\/_not-uk;/);
  const country = readFileSync(join(root, "nginx/conf.d/country.conf"), "utf8");
  const hosts = [...country.matchAll(/^\s*(\S+\.\S+)\s+uk;/gm)].map((m) => m[1]);
  assert.deepEqual(hosts, ["mr-salih.uk", "www.mr-salih.uk"]);
  assert.match(country, /\$site_country \{\s*default\s+sa;/);
});
