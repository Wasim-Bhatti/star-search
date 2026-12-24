// Study tier: PLUMBING
//
// A small static server for the built site, using only Node's standard library. It
// serves `dist/` on 127.0.0.1 and adds the response headers from `vercel.json`, so the
// browser tests run under the same Content Security Policy as the real site. Usage:
// `node scripts/serve-dist.mjs [port] [--sample]`.
import { createServer } from "node:http";
import { readFileSync, statSync, existsSync } from "node:fs";
import { dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const web = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(web, "dist");
const port = Number(process.argv[2] ?? process.env.PORT ?? 4173);

if (!existsSync(join(dist, "index.html"))) {
  console.error("dist/index.html is missing. Run `npm run build` first.");
  process.exit(1);
}

// The browser tests know the 50 sample stars by heart, so they are served in place of the full
// catalogue: `--sample`. Everything else, the outer universe included, is the real thing.
const sample = process.argv.includes("--sample");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".bin": "application/octet-stream",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
};

// Only the one pattern we use, "/(.*)", is supported: it matches every path.
const config = JSON.parse(readFileSync(join(web, "vercel.json"), "utf8"));
const headers = (config.headers ?? [])
  .filter((h) => h.source === "/(.*)")
  .flatMap((h) => h.headers.map((x) => [x.key, x.value]));

function resolveFile(urlPath) {
  const clean = normalize(decodeURIComponent(urlPath)).replace(/^([/\\])+/, "");
  const full = join(dist, clean);
  if (full !== dist && !full.startsWith(dist + sep)) return null;
  for (const candidate of [full, `${full}.html`, join(full, "index.html")]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const file = req.method === "GET" || req.method === "HEAD" ? resolveFile(sample ? url.pathname.replace(/^\/data\/map\//, "/fixtures/map/") : url.pathname) : null;
  for (const [k, v] of headers) res.setHeader(k, v);
  if (!file) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }
  res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
  res.end(req.method === "HEAD" ? undefined : readFileSync(file));
});

server.listen(port, "127.0.0.1", () => console.log(`Serving dist/ at http://127.0.0.1:${port}/`));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => server.close(() => process.exit(0)));
