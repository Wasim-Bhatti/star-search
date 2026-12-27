// Study tier: PLUMBING
//
// Measures the JavaScript a built page loads: every module script in the page, every
// file those import (eagerly or lazily, from Vite's manifest), and any inline script.
// Each file is compressed alone, with gzip level 9 and brotli quality 11. Exits with an error when
// either limit is passed (1 kB = 1000 bytes, as in docs/architecture/stack.md).
//
// Several limits. The first is for what a page needs to work. It was 150 kB with Preact and is 200 kB
// since the move to React (2026-12-24), which weighs 66 kB more. The others are for what is fetched
// after the first picture is up, so that nobody waits for it: the guide (story, sky, sources,
// logbook), what only comes when somebody looks at a galaxy, a star or its worlds, or opens a table (2026-12-27), the measuring
// page, which counted among the first until its trial of 48 million stars came (2026-12-27), what draws the Milky Way, clouds, galaxies up close and voids, and Three.js, which only
// browsers with WebGPU ask for.
import { readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

export const LIMIT_BYTES = 200_000;
/** What comes after the first picture: which files, and how much they may weigh. */
export const LATER = [
  { name: "What lies over the picture", files: /^src\/components\/space\/Face\./, limit: 75_000 },
  { name: "The guide", files: /^src\/components\/guide\//, limit: 40_000 },
  { name: "For who asks: places inside a galaxy, a table of one's own, worlds of other stars, double stars, what lies in a star or world", files: /^src\/(?:components\/space\/(?:Places|OwnTable)|lib\/space\/(?:gl\/otherworlds|models\/doubles|interiors))\.|^_table-/, limit: 16_000 },
  { name: "The measuring page, at the address #measure", files: /^src\/lib\/space\/measure\./, limit: 12_000 },
  { name: "Deeper space", files: /^src\/lib\/space\/(?:galactic|farstars|galaxies|galaxytiles|crowding|feeding|gl\/(?:web|worn)|models\/(?:solid|clouds|worn|turned|heart|quasars|wrecks))\./, limit: 46_000 },
  { name: "Three.js, with WebGPU", files: /^src\/lib\/space\/three\//, limit: 260_000 },
];

/**
 * @param {string} distDir
 * @param {string} page path of the page inside distDir
 */
export function measure(distDir, page = "index.html") {
  const html = readFileSync(join(distDir, page), "utf8");
  const manifestPath = join(distDir, ".vite", "manifest.json");
  const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};
  const byFile = new Map(Object.values(manifest).map((e) => [e.file, e]));
  const byKey = new Map(Object.entries(manifest));

  /** @type {string[]} */
  const queue = [];
  for (const m of html.matchAll(/<(?:script|link)\b[^>]*>/gi)) {
    const tag = m[0];
    const isModule = /<script\b/i.test(tag) && /\ssrc=/i.test(tag);
    const isPreload = /<link\b/i.test(tag) && /rel=["']?modulepreload/i.test(tag);
    if (!isModule && !isPreload) continue;
    const url = /(?:src|href)=["']?([^"'\s>]+)/i.exec(tag)?.[1];
    if (url) queue.push(url.replace(/^\//, ""));
  }

  const seen = new Set();
  const later = LATER.map(() => []);
  while (queue.length) {
    const file = queue.shift();
    if (seen.has(file)) continue;
    seen.add(file);
    const entry = byFile.get(file);
    for (const key of [...(entry?.imports ?? []), ...(entry?.dynamicImports ?? [])]) {
      const next = byKey.get(key);
      const group = LATER.findIndex((g) => g.files.test(key));
      if (next && group >= 0) later[group].push(next.file);
      else if (next) queue.push(next.file);
    }
  }

  // Each group brings its own imports along. What an earlier group or the page itself has loaded already is not counted twice.
  const counted = new Set(seen);
  const groups = later.map(() => []);
  const open = later.map((files) => [...files]);
  // The groups load in this order, so a file that two of them need counts for the first.
  for (let i = open.findIndex((q) => q.length > 0); i >= 0; i = open.findIndex((q) => q.length > 0)) {
    const file = open[i].shift();
    if (counted.has(file)) continue;
    counted.add(file);
    groups[i].push(file);
    const entry = byFile.get(file);
    for (const key of [...(entry?.imports ?? []), ...(entry?.dynamicImports ?? [])]) {
      const next = byKey.get(key);
      const own = LATER.findIndex((g) => g.files.test(key));
      if (next) open[own < 0 ? i : own].push(next.file);
    }
  }

  const rows = [];
  for (const file of [...seen].sort()) {
    const body = readFileSync(join(distDir, file));
    rows.push({
      name: file,
      raw: body.length,
      gzip: gzipSync(body, { level: 9 }).length,
      brotli: brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
    });
  }
  let inline = 0;
  for (const m of html.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\ssrc=/i.test(m[1]) || !m[2].trim()) continue;
    const body = Buffer.from(m[2]);
    inline += 1;
    rows.push({
      name: `(inline script ${inline})`,
      raw: body.length,
      gzip: gzipSync(body, { level: 9 }).length,
      brotli: brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
    });
  }
  const total = rows.reduce(
    (t, r) => ({ raw: t.raw + r.raw, gzip: t.gzip + r.gzip, brotli: t.brotli + r.brotli }),
    { raw: 0, gzip: 0, brotli: 0 },
  );
  const after = groups.map((files) => files.map((f) => gzipSync(readFileSync(join(distDir, f)), { level: 9 }).length).reduce((a, b) => a + b, 0));
  return { rows, total, files: seen.size, inline, later: after };
}

const kb = (n) => (n / 1000).toFixed(1).padStart(7);

function main() {
  const dist = resolve(process.argv[2] ?? "dist");
  const page = process.argv[3] ?? "index.html";
  const { rows, total, later } = measure(dist, page);
  console.log(`JavaScript loaded by ${page} (kB = 1000 bytes)`);
  console.log("     raw    gzip-9  brotli-11  file");
  for (const r of rows) console.log(`${kb(r.raw)} ${kb(r.gzip)}  ${kb(r.brotli)}    ${r.name}`);
  console.log(`${kb(total.raw)} ${kb(total.gzip)}  ${kb(total.brotli)}    TOTAL (${rows.length} files)`);
  console.log(`Budget: ${LIMIT_BYTES / 1000} kB gzip. Used: ${((total.gzip / LIMIT_BYTES) * 100).toFixed(1)}%.`);
  LATER.forEach((g, i) => { if (later[i] > 0) console.log(`Later. ${g.name}: ${kb(later[i]).trim()} of ${g.limit / 1000} kB gzip.`); });
  if (total.gzip > LIMIT_BYTES || LATER.some((g, i) => later[i] > g.limit)) {
    console.error("Over budget.");
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
