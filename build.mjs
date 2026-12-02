// Builds site/ from src/ and public/. No dependencies. Usage: node build.mjs
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, cpSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export function buildPage(html, { header, footer, config }) {
  const page = /<body[^>]*data-page="([^"]+)"/.exec(html)?.[1];
  const nav = header.replace(
    new RegExp(`(<a [^>]*data-page="${page}")`),
    '$1 aria-current="page"'
  );
  return html
    .replace("<!--@header-->", nav)
    .replace("<!--@footer-->", footer)
    .replaceAll("{{email}}", config.email);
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
  for (const file of readdirSync(join(root, "src")).filter((f) => f.endsWith(".html"))) {
    writeFileSync(join(outDir, file), buildPage(read(`src/${file}`), parts));
  }
  return outDir;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log("built", build(dirname(fileURLToPath(import.meta.url))));
}
