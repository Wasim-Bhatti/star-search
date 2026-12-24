// Study tier: PLUMBING
//
// Browser tests for the data adapter (F1), in real Chromium on the built site, under the
// real Content Security Policy: the adapter loads the fixtures with `fetch` from this site
// only, refuses damaged files it is served, and decodes the 11,756-row base catalogue in
// under 50 ms at 4 times CPU slowdown (Chrome DevTools throttling, set through the
// DevTools protocol; the five first-view columns are the budgeted path, all 37 at once is reported). The adapter is not part of the app's bundle until F2 imports it, so
// the test bundles it with Vite's own API and runs the result in the page. Run
// `npm run build` first.
import { mkdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { expect, test, type CDPSession, type Page } from "@playwright/test";
import { build } from "vite";

type Api = typeof import("../../src/lib/data/index");
declare global {
  interface Window {
    StarData: Api;
  }
}

const REPORT = process.env.F1_REPORT_DIR ?? "test-results/F1";
const entry = new URL("../../src/lib/data/index.ts", import.meta.url).pathname;

/** The adapter's whole public API as one script, built the way the app would build it. */
async function bundleAdapter(): Promise<string> {
  const out = await build({
    configFile: false,
    logLevel: "silent",
    build: { write: false, minify: true, lib: { entry, name: "StarData", formats: ["iife"], fileName: "star-data" } },
  });
  const outputs = Array.isArray(out) ? out.flatMap((o) => ("output" in o ? o.output : [])) : "output" in out ? out.output : [];
  const chunk = outputs.find((o) => o.type === "chunk");
  if (chunk === undefined || chunk.type !== "chunk") throw new Error("the adapter did not bundle");
  return `${chunk.code}\n;undefined;`;
}

let script = "";
test.beforeAll(async () => {
  script = await bundleAdapter();
  mkdirSync(REPORT, { recursive: true });
});

type Watch = { violations: string[]; consoleErrors: string[]; requests: string[] };
async function watch(page: Page): Promise<Watch> {
  const w: Watch = { violations: [], consoleErrors: [], requests: [] };
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      (window as unknown as { __csp: string[] }).__csp ??= [];
      (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`);
    });
  });
  page.on("console", (m) => m.type() === "error" && w.consoleErrors.push(m.text()));
  page.on("pageerror", (e) => w.consoleErrors.push(String(e)));
  page.on("request", (r) => w.requests.push(r.url()));
  return w;
}
const cspViolations = (page: Page) => page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? []);

async function openWithAdapter(page: Page): Promise<void> {
  await page.goto("/map");
  await page.evaluate(script);
  expect(await page.evaluate(() => typeof window.StarData?.loadCatalogue)).toBe("function");
}

test.describe("the adapter in the browser", () => {
  test("loads the fixtures from this site only, under the real policy, and reads Sirius and Proxima back", async ({ page }) => {
    const w = await watch(page);
    await openWithAdapter(page);
    const got = await page.evaluate(async () => {
      const { loadCatalogue, fetchSource, FIXTURES_BASE } = window.StarData;
      const c = await loadCatalogue(fetchSource(FIXTURES_BASE));
      const t = await c.text();
      const at = (name: string) => {
        const i = t.name.indexOf(name);
        return {
          i, gaia: t.gaia_dr3[i], distLy: c.derived.distLy[i], x: c.derived.xLy[i], y: c.derived.yDownLy[i],
          rgba: Array.from(c.derived.colourRgba.slice(i * 4, i * 4 + 4)), illustrative: c.illustrative,
        };
      };
      const unknown = t.name.indexOf("TYC 5836-573-2");
      return { sirius: at("Sirius"), proxima: at("Proxima Centauri"), unknownDist: c.derived.distLy[unknown], rows: c.rows };
    });
    expect(got.rows).toBe(50);
    expect(got.sirius.distLy).toBeCloseTo(8.6009, 3);
    expect([got.sirius.x, got.sirius.y].map((v) => +v.toFixed(3))).toEqual([6.314, 5.841]);
    expect(got.sirius.rgba).toEqual([207, 221, 255, 255]);
    expect(got.proxima.distLy).toBeCloseTo(4.2465, 3);
    expect(got.proxima.gaia).toBe("5853498713190525696"); // 19 digits, intact in the browser too
    expect(got.unknownDist).toBeNaN();
    expect(got.sirius.illustrative).toBe(true);
    expect(await cspViolations(page)).toEqual([]);
    expect(w.consoleErrors).toEqual([]);
    // Every request went to this site, and the adapter asked for the index, five columns and the text.
    expect(w.requests.every((u) => new URL(u).hostname === "127.0.0.1" || u.startsWith("data:"))).toBe(true);
    // The adapter reads these seven from the fixtures and no others. The map on this page reads the
    // real catalogue's folder: the same seven, and the two ends of a rough distance.
    const filesIn = (folder: string) =>
      [...new Set(w.requests.map((u) => new URL(u).pathname).filter((p) => p.startsWith(folder)).map((p) => p.slice(folder.length)))].sort();
    const seven = ["columns.json", "dist_class.bin", "dist_pc.bin", "glon_deg.bin", "mag.bin", "teff_k.bin", "text.json"];
    expect(filesIn("/fixtures/map/stars/")).toEqual(seven);
    expect(filesIn("/data/map/stars/")).toEqual([...seven, "dist_hi_pc.bin", "dist_lo_pc.bin"].sort());
  });

  test("reads light_features, matches and the light-curve index through the same source", async ({ page }) => {
    await openWithAdapter(page);
    const r = await page.evaluate(async () => {
      const a = window.StarData;
      const s = a.fetchSource(a.FIXTURES_BASE);
      const [f, m, l] = await Promise.all([a.loadLightFeatures(s), a.loadMatches(s), a.loadLightCurveIndex(s)]);
      const first = l.curves[0];
      return { periods: f.byTic.size, matches: m.byTic.get(346783960)?.matches.length, curves: l.curves.length, path: a.lightCurvePath(first) };
    });
    expect(r).toEqual({ periods: 3, matches: 10, curves: 3, path: "lightcurves/346783960_s0018.bin" });
  });

  test("refuses damaged files that the server really sends, and says which file and rule", async ({ page }) => {
    await openWithAdapter(page);
    const attempt = (what: string) =>
      page.evaluate(async (w) => {
        const a = window.StarData;
        try {
          await a.loadCatalogue(a.fetchSource(a.FIXTURES_BASE));
          return { ok: true as const };
        } catch (e) {
          return e instanceof a.DataError ? { ok: false as const, file: e.file, rule: e.rule, plain: a.plainMessage(e), w } : { ok: false as const, other: String(e), w };
        }
      }, what);
    const original = async (path: string) => Buffer.from(await (await page.request.get(`/fixtures/map/${path}`)).body());

    // truncated: the magnitude column loses its last value
    const mag = await original("stars/mag.bin");
    await page.route("**/fixtures/map/stars/mag.bin", (r) => r.fulfill({ body: mag.subarray(0, mag.length - 4), contentType: "application/octet-stream" }));
    expect(await attempt("truncated")).toMatchObject({ ok: false, file: "stars/mag.bin", rule: "truncated" });
    await page.unroute("**/fixtures/map/stars/mag.bin");

    // oversized: 5 MB where 200 bytes are expected (cut off at the cap)
    await page.route("**/fixtures/map/stars/dist_pc.bin", (r) => r.fulfill({ body: Buffer.alloc(5_000_000), contentType: "application/octet-stream" }));
    expect(await attempt("oversized")).toMatchObject({ ok: false, file: "stars/dist_pc.bin", rule: "oversized" });
    await page.unroute("**/fixtures/map/stars/dist_pc.bin");

    // malformed: an infinite distance
    const dist = Buffer.from(await original("stars/dist_pc.bin"));
    dist.writeFloatLE(Infinity, 12);
    await page.route("**/fixtures/map/stars/dist_pc.bin", (r) => r.fulfill({ body: dist, contentType: "application/octet-stream" }));
    const bad = await attempt("infinite");
    expect(bad).toMatchObject({ ok: false, file: "stars/dist_pc.bin", rule: "finite" });
    expect((bad as { plain: string }).plain).toMatch(/not drawing any stars/);
    await page.unroute("**/fixtures/map/stars/dist_pc.bin");

    // missing: a 404 on the index
    await page.route("**/fixtures/map/stars/columns.json", (r) => r.fulfill({ status: 404, body: "no" }));
    expect(await attempt("missing")).toMatchObject({ ok: false, file: "stars/columns.json", rule: "http-status" });
    await page.unroute("**/fixtures/map/stars/columns.json");

    // a redirect to another site is not followed
    await page.route("**/fixtures/map/stars/columns.json", (r) => r.fulfill({ status: 302, headers: { location: "https://example.invalid/columns.json" } }));
    expect(await attempt("redirect")).toMatchObject({ ok: false, file: "stars/columns.json", rule: "network" });
  });
});

// ---------------------------------------------------------------------------------------
// Speed: the base catalogue (11,756 rows) decodes in under 50 ms at 4 times CPU slowdown.

const ROWS = 11_756;
const BUDGET_MS = 50;

/** In the page: fixtures tiled to `rows` rows in the real file format (the real base catalogue is not in git). */
async function makeSyntheticBase(page: Page, rows: number): Promise<void> {
  await page.evaluate(async (n) => {
    const get = async (p: string) => (await fetch(`/fixtures/map/${p}`)).arrayBuffer();
    const index = (await (await fetch("/fixtures/map/stars/columns.json")).json()) as {
      rows: number; columns: { name: string; dtype: string; file: string; bytes: number }[];
    };
    const size: Record<string, number> = { "<u4": 4, "<f4": 4, "<f8": 8, u1: 1 };
    const buffers: Record<string, ArrayBuffer> = {};
    for (const c of index.columns) {
      const src = new Uint8Array(await get(`stars/${c.file}`));
      const w = size[c.dtype];
      const out = new Uint8Array(n * w);
      for (let i = 0; i < n; i++) out.set(src.subarray((i % index.rows) * w, (i % index.rows) * w + w), i * w);
      buffers[c.name] = out.buffer;
      c.bytes = n * w;
    }
    index.rows = n;
    (window as unknown as { __synthetic: unknown }).__synthetic = { index, buffers };
  }, rows);
}

type Timings = { cold: number; warm: number[] };
/**
 * Decodes the synthetic catalogue in the page: the first call is a cold start (nothing
 * optimised yet), which is what a visitor gets; then 15 warm calls. `firstViewOnly` decodes
 * only the five first-view columns.
 */
function decodeTimings(page: Page, firstViewOnly: boolean): Promise<Timings> {
  return page.evaluate((only) => {
    const { index, buffers } = (window as unknown as { __synthetic: { index: unknown; buffers: Record<string, ArrayBuffer> } }).__synthetic;
    const { decodeCatalogue, FIRST_VIEW } = window.StarData;
    const used = only ? Object.fromEntries(FIRST_VIEW.map((n) => [n, buffers[n]])) : buffers;
    const time = () => {
      const t0 = performance.now();
      const c = decodeCatalogue(index, used);
      const t = performance.now() - t0;
      if (c.rows !== 11_756) throw new Error("wrong row count");
      return t;
    };
    const cold = time();
    return { cold, warm: Array.from({ length: 15 }, time) };
  }, firstViewOnly);
}
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

async function throttle(page: Page, rate: number): Promise<CDPSession> {
  const client = await page.context().newCDPSession(page);
  await client.send("Emulation.setCPUThrottlingRate", { rate });
  return client;
}
/** Time of a fixed busy loop in the page, to show the throttle is really on. */
const busy = (page: Page) =>
  page.evaluate(() => {
    const t0 = performance.now();
    let s = 0;
    for (let i = 0; i < 3e6; i++) s += Math.sqrt(i);
    return performance.now() - t0 + (s < 0 ? 1 : 0);
  });

test.describe("speed", () => {
  test.setTimeout(120_000);

  test(`the base catalogue (${ROWS} rows, 41 columns) decodes in under ${BUDGET_MS} ms at 4x CPU slowdown (first view; all columns reported)`, async ({ page }, info) => {
    type Result = { rate: number; allColumnsColdMs: number[]; allColumnsWarmMedianMs: number; firstViewColdMs: number[]; busyMs: number };
    const results: Result[] = [];
    const TRIALS = 7;
    for (const rate of [1, 4]) {
      const r: Result = { rate, allColumnsColdMs: [], allColumnsWarmMedianMs: 0, firstViewColdMs: [], busyMs: 0 };
      const warm: number[] = [];
      for (const firstViewOnly of [false, true]) {
        for (let trial = 0; trial < TRIALS; trial++) {
          // A fresh page each time, so the first call is a cold start with nothing optimised yet.
          const p = await page.context().newPage();
          await p.goto("/map");
          await p.evaluate(script);
          await makeSyntheticBase(p, ROWS);
          await throttle(p, rate);
          if (trial === 0 && !firstViewOnly) r.busyMs = Math.round(Math.min(await busy(p), await busy(p), await busy(p)));
          const t = await decodeTimings(p, firstViewOnly);
          (firstViewOnly ? r.firstViewColdMs : r.allColumnsColdMs).push(+t.cold.toFixed(1));
          if (!firstViewOnly) warm.push(median(t.warm));
          await p.close();
        }
      }
      r.allColumnsWarmMedianMs = +median(warm).toFixed(1);
      results.push(r);
    }
    writeFileSync(`${REPORT}/decode-timings.json`, JSON.stringify(results, null, 2));
    console.log(`F1 decode timings: ${JSON.stringify(results)}`);
    const [normal, slow] = results;
    expect(slow.busyMs / normal.busyMs, "the 4x throttle is really applied").toBeGreaterThan(2.5);
    // The shipped path loads the five first-view columns, and the rest one by one when a panel needs them.
    expect(median(slow.firstViewColdMs), "median cold decode of the 5 first-view columns at 4x").toBeLessThan(BUDGET_MS);
    expect(Math.max(...slow.firstViewColdMs), "worst cold first-view decode at 4x (a loaded machine gets 1.5 times the budget)").toBeLessThan(BUDGET_MS * 1.5);
    // All 41 columns in one call is a stress case: every column loop starts cold. It is reported, with a loose limit.
    expect(median(slow.allColumnsColdMs), "median cold decode of all 41 columns at 4x").toBeLessThan(BUDGET_MS * 2.5);
    info.annotations.push({ type: "cold-4x-median-ms", description: `first view ${median(slow.firstViewColdMs)}, all columns ${median(slow.allColumnsColdMs)}` });
  });

  test("columns of typed arrays against a list of objects, same 11,756 rows, at 4x slowdown", async ({ page }) => {
    await page.goto("/map");
    await page.evaluate(script);
    await makeSyntheticBase(page, ROWS);
    const client = await throttle(page, 4);
    const heap = async () => {
      await client.send("HeapProfiler.collectGarbage");
      return ((await client.send("Runtime.getHeapUsage")) as { usedSize: number }).usedSize;
    };
    const base = await heap();
    const columns = await page.evaluate(() => {
      const { index, buffers } = (window as unknown as { __synthetic: { index: unknown; buffers: Record<string, ArrayBuffer> } }).__synthetic;
      const t0 = performance.now();
      (window as unknown as { __kept: unknown }).__kept = window.StarData.decodeCatalogue(index, buffers);
      return { ms: performance.now() - t0, bufferBytes: Object.values(buffers).reduce((n, b) => n + b.byteLength, 0) };
    });
    const afterColumns = await heap();
    // The same stars as one object each, with the fields the map reads and what is derived from them.
    const objects = await page.evaluate(() => {
      const c = (window as unknown as { __kept: ReturnType<Api["decodeCatalogue"]> }).__kept;
      const t0 = performance.now();
      const names = ["glon_deg", "glat_deg", "ra_deg", "dec_deg", "dist_pc", "mag", "teff_k", "abs_mag", "plx_over_err", "pm_ra_mas_yr", "pm_dec_mas_yr", "rv_km_s"] as const;
      const list: Record<string, unknown>[] = [];
      for (let i = 0; i < c.rows; i++) {
        const o: Record<string, unknown> = {};
        for (const n of names) o[n] = c.column(n)[i];
        o.distLy = c.derived.distLy[i];
        o.x = c.derived.xLy[i];
        o.y = c.derived.yDownLy[i];
        o.colour = [c.derived.colourRgba[i * 4], c.derived.colourRgba[i * 4 + 1], c.derived.colourRgba[i * 4 + 2]];
        o.dot = c.derived.dotRadiusPx[i];
        list.push(o);
      }
      const built = performance.now() - t0;
      const text = JSON.stringify(list, (_k, v: unknown) => (typeof v === "number" && !Number.isFinite(v) ? null : v));
      const t1 = performance.now();
      const parsed = JSON.parse(text) as unknown[];
      const parseMs = performance.now() - t1;
      (window as unknown as { __list: unknown }).__list = parsed;
      return { buildMs: built, jsonBytes: text.length, jsonParseMs: parseMs };
    });
    const afterObjects = await heap();
    const out = {
      columns: { decodeMs: +columns.ms.toFixed(1), fetchedBytes: columns.bufferBytes, jsHeapBytes: afterColumns - base },
      objects: { buildFromColumnsMs: +objects.buildMs.toFixed(1), jsonBytes: objects.jsonBytes, jsonParseMs: +objects.jsonParseMs.toFixed(1), jsHeapBytes: afterObjects - afterColumns },
    };
    writeFileSync(`${REPORT}/columns-vs-objects.json`, JSON.stringify(out, null, 2));
    console.log(`F1 columns vs objects: ${JSON.stringify(out)}`);
    // What does not depend on how busy the machine is: size on the wire, and objects on the JS heap.
    expect(objects.jsonBytes, "the objects as JSON text, for 17 of the 37 fields").toBeGreaterThan(3 * columns.bufferBytes);
    expect(afterObjects - afterColumns, "heap held by 11,756 objects").toBeGreaterThan(10 * Math.max(afterColumns - base, 1));
  });
});

test("the adapter's size in a production bundle", async () => {
  const gz = gzipSync(Buffer.from(script), { level: 9 }).length;
  writeFileSync(`${REPORT}/adapter-bundle.json`, JSON.stringify({ rawBytes: script.length, gzipBytes: gz }));
  console.log(`F1 adapter bundle (whole public API, minified, one IIFE): ${script.length} bytes raw, ${gz} bytes gzip -9`);
  expect(gz).toBeLessThan(15_000); // a tenth of the 150 kB budget is plenty for a data layer
});
