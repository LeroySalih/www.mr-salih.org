// Builds site/ from src/ and public/. No dependencies. Usage: node build.mjs
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, cpSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

// Adds ?v=<8-char content hash> to /css and /js links so a year of caching is safe.
export function versionAssets(html, root) {
  return html.replace(/(href|src)="(\/(?:css|js)\/[^"?]+)"/g, (m, attr, url) => {
    const file = join(root, "public", url);
    if (!existsSync(file)) return m;
    const hash = createHash("sha1").update(readFileSync(file)).digest("hex").slice(0, 8);
    return `${attr}="${url}?v=${hash}"`;
  });
}

export function buildPage(html, { header, footer, config }) {
  const page = /<body[^>]*data-page="([^"]+)"/.exec(html)?.[1];
  const nav = header.replace(
    new RegExp(`(<a [^>]*data-page="${page}")`),
    '$1 aria-current="page"'
  );
  return html
    .replace("<!--@header-->", () => nav)
    .replace("<!--@footer-->", () => footer)
    .replaceAll("{{email}}", () => config.email);
}

// Blocks between <!--@uk--> and <!--@end-uk--> show only on the UK site (www.mr-salih.uk).
const UK_BLOCK = /<!--@uk-->\n?([\s\S]*?)<!--@end-uk-->\n?/g;

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const FORMATS = [["pdf", "PDF"], ["docx", "Word"]];

// The GDPR Docs page's lists, from src/gdpr-docs.json (the one list of public and on-request documents).
export function gdprSections({ sections }) {
  return sections.map(({ title, documents }) => `<section style="max-width: 1200px; margin: 0 auto; padding: 0 32px 32px">
  <div style="background: var(--white); border: 1px solid var(--border); border-radius: 28px; padding: 40px">
    <h2 style="margin: 0 0 20px; font-family: Fraunces, Georgia, serif; font-size: 36px; font-weight: 700">${esc(title)}</h2>
    <ul style="list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: 16px">
${documents.map(gdprDocument).join("\n")}
    </ul>
  </div>
</section>`).join("\n");
}

// A document that carries only a date, not a version number, has "updated" in place of "version".
function gdprDocument({ name, version, updated, about, file }) {
  const edition = version ? `Version ${version}` : `Updated ${updated}`;
  const links = FORMATS.map(([ext, label]) =>
    `          <li><a href="/docs/gdpr/files/${file}.${ext}" target="_blank" rel="noopener" style="display: inline-block; padding: 10px 0; font-size: 15px; font-weight: 600">${esc(name)} (${label})<span class="visually-hidden"> (opens in a new tab)</span></a></li>`);
  return `      <li style="background: var(--tile); border-radius: 18px; padding: 22px">
        <h3 style="margin: 0 0 4px; font-size: 17px; font-weight: 700">${esc(name)}</h3>
        <p style="margin: 0 0 8px; font-size: 14px; line-height: 1.6; color: var(--muted)">${esc(edition)}${about ? `. ${esc(about)}` : ""}</p>
        <ul style="list-style: none; margin: 0; padding: 0">
${links.join("\n")}
        </ul>
      </li>`;
}

export function gdprOnRequest({ onRequest }) {
  return `    <ul style="margin: 0; padding-left: 22px; font-size: 16px; line-height: 1.7; color: var(--body)">
${onRequest.map(({ name }) => `      <li>${esc(name)}</li>`).join("\n")}
    </ul>`;
}

export function build(root, outDir = join(root, "site")) {
  const read = (p) => readFileSync(join(root, p), "utf8");
  const parts = {
    header: read("src/partials/header.html"),
    footer: read("src/partials/footer.html"),
    config: JSON.parse(read("src/site.config.json")),
  };
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  if (existsSync(join(root, "public"))) cpSync(join(root, "public"), outDir, { recursive: true });
  const pages = readdirSync(join(root, "src"), { recursive: true })
    .filter((f) => f.endsWith(".html") && !f.startsWith("partials"));
  const gdpr = JSON.parse(read("src/gdpr-docs.json"));
  const write = (file, html) => {
    mkdirSync(dirname(join(outDir, file)), { recursive: true });
    writeFileSync(join(outDir, file), versionAssets(buildPage(html, parts), root));
  };
  for (const file of pages) {
    const html = read(`src/${file}`)
      .replace("<!--@gdpr-sections-->", () => gdprSections(gdpr))
      .replace("<!--@gdpr-on-request-->", () => gdprOnRequest(gdpr));
    write(file, html.replace(UK_BLOCK, ""));
    // A page with UK-only blocks also gets a UK copy in _uk/, which nginx serves on the UK site.
    if (html.search(UK_BLOCK) >= 0) write(join("_uk", file), html.replace(UK_BLOCK, "$1"));
  }
  return outDir;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log("built", build(dirname(fileURLToPath(import.meta.url))));
}
