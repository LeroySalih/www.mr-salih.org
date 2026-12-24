// Checks that every image on every page of a built site has proper alt text.
// Usage: node tools/check-alt.mjs [dir]   (default: site/). Exits 1 and lists the
// problems if any. Also used by tests/alt-text.test.mjs.
//
// Rules:
// - Every <img>, <input type="image"> and <area> needs an alt attribute.
// - alt="" (decorative) is allowed only for the images in DECORATIVE below: each
//   sits right next to words that say the same, so a screen reader would only hear
//   them twice. Any other image needs real alt text.
// - Real alt text can't be a file name or a placeholder like "image" or "photo".
// - An inline <svg> must either be hidden from screen readers (aria-hidden="true")
//   or be named (role="img" with aria-label, aria-labelledby or a <title>).
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Images allowed to have alt="": src -> pages where that's OK ("*" = every page).
export const DECORATIVE = {
  "/images/logo.png": ["*"], // header and footer logo, beside the "Mr. Salih" name
  "/images/flags/sa.svg": ["*"], // preview-only flag, beside the drop-down that names the country
  "/images/flags/uk.svg": ["*"],
  "/images/avatar-tablet-drill.webp": ["/index.html"], // Home quote-band photo, beside the name
};

const PLACEHOLDER = /^(image|img|photo|picture|pic|graphic|icon|logo|alt|untitled|placeholder|todo|tbd|\[.*\])$/i;
const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return m ? (m[1] ?? m[2] ?? m[3]) : null;
};

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]
  );
}

/** Returns a list of { page, tag, reason } for every image without proper alt text. */
export function checkAlt(siteDir) {
  const dir = resolve(siteDir);
  const problems = [];
  for (const file of walk(dir).filter((f) => f.endsWith(".html"))) {
    const page = "/" + relative(dir, file).split("\\").join("/");
    const html = readFileSync(file, "utf8").replace(/<!--[\s\S]*?-->/g, "");
    const bad = (tag, reason) => problems.push({ page, tag: tag.replace(/\s+style="[^"]*"/, "").slice(0, 160), reason });

    for (const [tag] of html.matchAll(/<(?:img|area|input)\b[^>]*>/gi)) {
      if (/^<input/i.test(tag) && attr(tag, "type")?.toLowerCase() !== "image") continue;
      const alt = attr(tag, "alt");
      const src = attr(tag, "src") || attr(tag, "href") || "";
      if (alt === null) { bad(tag, "no alt attribute"); continue; }
      const text = alt.trim();
      if (!text) {
        const pages = DECORATIVE[src.split(/[?#]/)[0]];
        if (!pages || !(pages.includes("*") || pages.includes(page)))
          bad(tag, 'empty alt="" on an image that isn\'t on the decorative list in tools/check-alt.mjs');
        continue;
      }
      const fileName = src.split(/[?#]/)[0].split("/").pop();
      if (PLACEHOLDER.test(text) || (fileName && (text === fileName || /\.(png|jpe?g|gif|webp|avif|svg)$/i.test(text))))
        bad(tag, `alt text "${text}" doesn't describe the image`);
    }

    for (const m of html.matchAll(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/gi)) {
      const open = `<svg${m[1]}>`;
      if (attr(open, "aria-hidden") === "true") continue;
      const named = attr(open, "aria-label")?.trim() || attr(open, "aria-labelledby") || /<title>\s*\S/.test(m[2]);
      if (attr(open, "role") !== "img" || !named)
        bad(open, 'inline <svg> needs aria-hidden="true", or role="img" with an aria-label or <title>');
    }
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] || join(fileURLToPath(new URL("..", import.meta.url)), "site");
  const problems = checkAlt(dir);
  for (const p of problems) console.log(`${p.page}: ${p.reason}\n    ${p.tag}`);
  console.log(problems.length ? `${problems.length} image(s) without proper alt text` : "OK: every image has alt text");
  process.exit(problems.length ? 1 : 0);
}
