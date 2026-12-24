// Tiny dev server for previews without Docker: node tests/serve-dev.mjs [port]
import http from "node:http"; import { readFileSync, existsSync, statSync } from "node:fs"; import { join, extname, dirname } from "node:path"; import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "site");
const types = { ".html":"text/html", ".css":"text/css", ".js":"text/javascript", ".webp":"image/webp" };
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]); if (p === "/") p = "/index";
  const f = [p, p + ".html"].map((x) => join(root, x)).find((x) => x.startsWith(root) && existsSync(x) && statSync(x).isFile());
  if (!f) { res.writeHead(404, { "content-type": "text/html" }); return res.end(readFileSync(join(root, "404.html"))); }
  res.writeHead(200, { "content-type": types[extname(f)] || "application/octet-stream" }); 
  // Shows what every country sees: the parts for one country only (<!--# if -->) need the real nginx.
  res.end(f.endsWith(".html") ? readFileSync(f, "utf8").replace(/<!--# if[\s\S]*?<!--# endif -->/g, "") : readFileSync(f));
}).listen(Number(process.argv[2]) || 8099);
