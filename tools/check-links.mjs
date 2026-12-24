// Checks that every internal link in a built site points at something that exists.
// Usage: node tools/check-links.mjs [dir]   (default: site/). Exits 1 and lists the
// broken links if any. Also used by tests/links.test.mjs.
//
// Resolution follows nginx/conf.d/site.conf: "/" serves index.html, and any other
// path serves the file itself or the same path plus ".html". A "#id" part must
// match an id on the target page. Links to https://mr-salih.org (and www.) count
// as internal. A bare href="#" is a placeholder for a link that isn't ready yet and
// is allowed. Pages in _uk/ are the UK site's: their links look in _uk/ first, then in the shared site.
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, relative, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const OWN_HOSTS = new Set(["mr-salih.org", "www.mr-salih.org"]);

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]
  );
}

// Every link-like reference in an HTML page: href, src, srcset, and CSS url() in inline styles.
function refsInHtml(html) {
  const refs = [];
  for (const m of html.matchAll(/\s(?:href|src|xlink:href)\s*=\s*"([^"]*)"/g)) refs.push(m[1]);
  for (const m of html.matchAll(/\ssrcset\s*=\s*"([^"]*)"/g))
    for (const part of m[1].split(",")) refs.push(part.trim().split(/\s+/)[0]);
  for (const m of html.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) refs.push(m[1]);
  return refs.filter(Boolean);
}

function refsInCss(css) {
  return [...css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)].map((m) => m[1]);
}

const ids = (html) => new Set([...html.matchAll(/\sid\s*=\s*"([^"]+)"/g)].map((m) => m[1]));

/** Returns a list of { from, link, reason } for every broken internal link under `dir`. */
export function checkLinks(siteDir) {
  const dir = resolve(siteDir);
  const files = walk(dir);
  const idCache = new Map();
  const idsOf = (file) => {
    if (!idCache.has(file)) idCache.set(file, ids(readFileSync(file, "utf8")));
    return idCache.get(file);
  };
  // URL path ("/about") -> file on disk, the way nginx would serve it, or null.
  const serve = (urlPath, uk) => {
    const p = decodeURIComponent(urlPath);
    if (uk) {
      const own = serve(`/_uk${p}`, false);
      if (own) return own;
    }
    if (p === "/" || p === "") return join(dir, "index.html");
    for (const cand of [p, `${p}.html`]) {
      const f = join(dir, cand);
      if (f.startsWith(resolve(dir)) && existsSync(f) && statSync(f).isFile()) return f;
    }
    return null;
  };

  const broken = [];
  for (const file of files) {
    const isHtml = file.endsWith(".html");
    if (!isHtml && !file.endsWith(".css")) continue;
    const text = readFileSync(file, "utf8");
    const pagePath = "/" + relative(dir, file).split("\\").join("/");
    const uk = pagePath.startsWith("/_uk/");
    for (const raw of isHtml ? refsInHtml(text) : refsInCss(text)) {
      const link = raw.trim();
      if (link === "#") continue; // placeholder for a link that isn't ready yet
      if (/^(mailto|tel|data|javascript):/i.test(link)) continue;
      let url;
      try {
        url = new URL(link, `https://mr-salih.org${uk ? pagePath.slice(4) : pagePath}`);
      } catch {
        broken.push({ from: pagePath, link, reason: "not a valid URL" });
        continue;
      }
      if (!/^https?:$/.test(url.protocol) || !OWN_HOSTS.has(url.hostname)) continue; // external
      const target = serve(url.pathname, uk);
      if (!target) {
        broken.push({ from: pagePath, link, reason: "no such page or file" });
        continue;
      }
      const frag = url.hash.slice(1);
      if (frag && target.endsWith(".html") && !idsOf(target).has(decodeURIComponent(frag)))
        broken.push({ from: pagePath, link, reason: `no id="${frag}" on ${posix.normalize(url.pathname)}` });
    }
  }
  return broken;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] || join(fileURLToPath(new URL("..", import.meta.url)), "site");
  const broken = checkLinks(dir);
  for (const b of broken) console.log(`${b.from}: ${b.link} (${b.reason})`);
  console.log(broken.length ? `${broken.length} broken internal link(s)` : "OK: every internal link resolves");
  process.exit(broken.length ? 1 : 0);
}
