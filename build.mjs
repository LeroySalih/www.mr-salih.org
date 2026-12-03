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
  for (const file of pages) {
    mkdirSync(dirname(join(outDir, file)), { recursive: true });
    writeFileSync(join(outDir, file), versionAssets(buildPage(read(`src/${file}`), parts), root));
  }
  return outDir;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log("built", build(dirname(fileURLToPath(import.meta.url))));
}
