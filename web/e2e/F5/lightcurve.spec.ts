// Study tier: PLUMBING
//
// Browser tests for the light curve chart (F5), in real Chromium, under the real Content
// Security Policy (the headers of `vercel.json`). The chart is not in the app's bundle until
// F3 mounts it, so the test bundles the component with Vite's own API and serves a small page,
// and its script and styles, from memory on the site's own origin (so `script-src 'self'` and
// `style-src 'self'` really apply). The three real fixture curves are fetched by the page
// through the real data adapter. It checks: every point is a dot in the real canvas (a
// one-point dip survives, a gap is empty), the words, the axes, the playhead (shared clock,
// transform only, absent under reduced motion), layout at 1440, 768, 390 and 320 px, axe, no
// policy violation or foreign request, the time to draw the largest curve at 4x CPU slowdown,
// and the JavaScript the chart adds. Pictures go to `F5_SCREENS_DIR` (default
// `test-results/F5`). Run `npm run build` first.
import { mkdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { build } from "vite";
import { parseLightCurveIndex } from "../../src/lib/data";
import { fixtureBytes, fixtureJson } from "../../src/lib/data/testing";
import { decodeLightCurve, describeCurve, extentOf, makeScales, sourceLine, summarise, type LightCurve } from "../../src/lib/lightcurve";
import type { Card, F5Api, Kind } from "./harness";

declare global {
  interface Window {
    F5: F5Api;
  }
}

const SCREENS = process.env.F5_SCREENS_DIR ?? "test-results/F5";
const here = (p: string) => new URL(p, import.meta.url).pathname;
const web = (p: string) => new URL(`../../${p}`, import.meta.url).pathname;

const ALGOL = 346783960;
const POLARIS = 303256075;
const PROXIMA = 388857263;
const index = parseLightCurveIndex(fixtureJson("lightcurves/index.json"));
const nodeCurve = (tic: number): LightCurve => {
  const e = index.byTic.get(tic)![0]!;
  return decodeLightCurve(fixtureBytes(`lightcurves/${e.file}`), e);
};

async function bundle(entry: string, opts: { iife: boolean; external?: boolean }): Promise<{ js: string; css: string }> {
  const out = await build({
    configFile: false,
    logLevel: "silent",
    define: { "process.env.NODE_ENV": '"production"' },
    build: {
      write: false,
      minify: true,
      cssCodeSplit: false,
      lib: { entry, name: "F5Bundle", formats: [opts.iife ? "iife" : "es"], fileName: "f5" },
      rolldownOptions: opts.external ? { external: [/^preact/] } : {},
    },
  });
  const outputs = Array.isArray(out) ? out.flatMap((o) => ("output" in o ? o.output : [])) : "output" in out ? out.output : [];
  const chunk = outputs.find((o) => o.type === "chunk");
  const css = outputs.find((o) => o.type === "asset" && o.fileName.endsWith(".css"));
  if (chunk === undefined || chunk.type !== "chunk") throw new Error("the entry did not bundle");
  return { js: chunk.code, css: css !== undefined && css.type === "asset" ? String(css.source) : "" };
}

const config = JSON.parse(readFileSync(web("vercel.json"), "utf8")) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
const policy: Record<string, string> = Object.fromEntries(
  config.headers.filter((h) => h.source === "/(.*)").flatMap((h) => h.headers.map((x) => [x.key, x.value] as const)),
);

let built = { js: "", css: "" };
test.beforeAll(async () => {
  built = await bundle(here("harness.tsx"), { iife: true });
  mkdirSync(SCREENS, { recursive: true });
});

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Light curves (F5 test page)</title>
<link rel="stylesheet" href="/__f5/tokens.css"><link rel="stylesheet" href="/__f5/fonts.css"><link rel="stylesheet" href="/__f5/base.css"><link rel="stylesheet" href="/__f5/harness.css"></head>
<body><div id="root"></div><script src="/__f5/harness.js"></script></body></html>`;

async function serve(page: Page): Promise<void> {
  const files: Record<string, [string, string]> = {
    "/__f5/": ["text/html; charset=utf-8", PAGE],
    "/__f5/harness.js": ["text/javascript; charset=utf-8", built.js],
    "/__f5/harness.css": ["text/css; charset=utf-8", built.css],
    "/__f5/tokens.css": ["text/css; charset=utf-8", readFileSync(web("src/styles/tokens.css"), "utf8")],
    "/__f5/fonts.css": ["text/css; charset=utf-8", readFileSync(web("src/styles/fonts.css"), "utf8")],
    "/__f5/base.css": ["text/css; charset=utf-8", readFileSync(web("src/styles/base.css"), "utf8")],
  };
  await page.route("**/__f5/**", (route) => {
    const hit = files[new URL(route.request().url()).pathname];
    if (hit === undefined) return route.fulfill({ status: 404, body: "not found" });
    return route.fulfill({ status: 200, contentType: hit[0], headers: policy, body: hit[1] });
  });
}

type Watch = { violations: () => Promise<string[]>; consoleErrors: string[]; foreign: string[] };
async function watch(page: Page): Promise<Watch> {
  const w: Watch = { consoleErrors: [], foreign: [], violations: () => page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? []) };
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      (window as unknown as { __csp: string[] }).__csp ??= [];
      (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`);
    });
  });
  page.on("console", (m) => m.type() === "error" && w.consoleErrors.push(m.text()));
  page.on("pageerror", (e) => w.consoleErrors.push(String(e)));
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.protocol !== "data:" && u.hostname !== "127.0.0.1") w.foreign.push(r.url());
  });
  return w;
}

/** The six pictures: three real curves, three synthetic ones (said so on the page). */
const KINDS: { name: string; note: string; tic?: number; kind?: Kind }[] = [
  { name: "Algol", note: "Real TESS curve: deep dips about every 3 days, and gaps", tic: ALGOL },
  { name: "Polaris", note: "Real TESS curve: the longest, 24.8 days; small slow changes", tic: POLARIS },
  { name: "Proxima Centauri", note: "Real TESS curve: noisy, one bright spike, a gap of 5 days", tic: PROXIMA },
  { name: "Clean periodic", note: "SYNTHETIC test curve, not a star: a steady 3% wave", kind: "periodic" },
  { name: "Single deep dip", note: "SYNTHETIC test curve, not a star: flat, with one dip of six points", kind: "single-dip" },
  { name: "Most points", note: "SYNTHETIC test curve, not a star: 2,000 noisy points, the most a file may hold", kind: "most-points" },
];

async function open(page: Page, width: number, height: number, kinds = KINDS, options: { still?: boolean } = {}): Promise<void> {
  await page.setViewportSize({ width, height });
  await serve(page);
  await page.goto("/__f5/");
  await page.waitForFunction(() => typeof window.F5?.show === "function");
  await page.evaluate(
    async ([list, opts]) => {
      const out: Card[] = [];
      for (const k of list) out.push({ name: k.name, note: k.note, curve: k.tic !== undefined ? await window.F5.fixture(k.tic) : window.F5.synthetic(k.kind as Kind) });
      window.F5.show(out, opts);
    },
    [kinds, options] as const,
  );
  await page.waitForFunction((n) => document.querySelectorAll(".lc__chart[data-dots]").length === n, kinds.length);
}

test.describe("every point is a dot, in the real canvas", () => {
  test("the three fixture curves draw one dot for every point (the count the chart reports), and the words are the ones Node writes", async ({ page }) => {
    const w = await watch(page);
    await open(page, 1440, 900);
    for (const [i, tic] of [ALGOL, POLARIS, PROXIMA].entries()) {
      const c = nodeCurve(tic);
      await expect(page.locator(".lc__chart").nth(i)).toHaveAttribute("data-dots", String(summarise(c)!.usable));
      const name = KINDS[i]!.name;
      expect(await page.locator(".lc__chart").nth(i).locator(".visually-hidden").textContent()).toBe(describeCurve(name, c));
      await expect(page.locator(".lc__source").nth(i)).toContainText(sourceLine(c));
    }
    expect(await w.violations()).toEqual([]);
    expect(w.consoleErrors).toEqual([]);
    expect(w.foreign).toEqual([]);
  });

  test("a dip of one point survives: the canvas has pixels at its dot, and none where no point is", async ({ page }) => {
    await open(page, 1440, 900, [{ name: "One point", note: "SYNTHETIC test curve, not a star: a flat curve with one point at 40%", kind: "one-point-dip" }]);
    const r = await page.evaluate(() => {
      const c = window.F5.synthetic("one-point-dip");
      const s = window.F5.scalesOf(0, c);
      const dip = window.F5.alphaAtPoint(0, c, 700);
      const neighbour = window.F5.alphaAtPoint(0, c, 699);
      // The strip of the chart between the dip and the line of dots at 100%: nothing there.
      const x = s.x(c.time[700] as number);
      const between = window.F5.alphaIn(0, x - 3, s.y(0.45) + 3, x + 3, s.y(1) - 6);
      // Under the dip's column but below it: nothing.
      const below = window.F5.alphaIn(0, x - 3, s.y(0.4) + 4, x + 3, s.plot.y1);
      return { dip, neighbour, between, below, depth: s.y(0.4) - s.y(1) };
    });
    expect(r.dip).toBeGreaterThan(150);
    expect(r.neighbour).toBeGreaterThan(150);
    expect(r.between).toBe(0); // no line is drawn down to the dip, and no dot between
    expect(r.below).toBe(0);
    expect(r.depth).toBeGreaterThan(30); // 30 or more px below the rest: far from the band of dots
  });

  test("Proxima Centauri's 5-day gap is empty: no dot, no line across it", async ({ page }) => {
    await open(page, 1440, 900);
    const c = nodeCurve(PROXIMA);
    const gap = summarise(c)!.gaps[0]!;
    expect(gap.to - gap.from).toBeGreaterThan(5);
    const real = await page.evaluate(async ([from, to]) => window.F5.alphaBetweenDays(2, await window.F5.fixture(388857263), from!, to!), [gap.from, gap.to]);
    expect(real).toBe(0);
    // and the dots either side of the gap are there
    const either = await page.evaluate(async ([from, to]) => {
      const c2 = await window.F5.fixture(388857263);
      const s = window.F5.scalesOf(2, c2);
      return [window.F5.alphaIn(2, s.x(from!) - 12, 0, s.x(from!) + 1, s.height), window.F5.alphaIn(2, s.x(to!) - 1, 0, s.x(to!) + 12, s.height)];
    }, [gap.from, gap.to]);
    expect(either[0]).toBeGreaterThan(150);
    expect(either[1]).toBeGreaterThan(150);
  });

  test("a curve with no usable point says so in words and draws no chart", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await serve(page);
    await page.goto("/__f5/");
    await page.waitForFunction(() => typeof window.F5?.show === "function");
    await page.evaluate(() => window.F5.show([{ name: "Empty", note: "SYNTHETIC test curve, not a star: every point missing", curve: window.F5.synthetic("all-missing") }]));
    await expect(page.locator(".lc__empty")).toHaveText("Empty has no usable measurements in this light curve, so nothing is drawn.");
    expect(await page.locator("canvas").count()).toBe(0);
  });
});

test.describe("the axes", () => {
  test("the labels on the page are the ones the scales give, for the chart's own size", async ({ page }) => {
    await open(page, 1440, 900);
    for (const [i, tic] of [ALGOL, POLARIS, PROXIMA].entries()) {
      const box = (await page.locator(".lc__chart").nth(i).boundingBox())!;
      const s = makeScales(extentOf(nodeCurve(tic))!, box.width, box.height);
      expect(await page.locator(".lc__chart").nth(i).locator(".lc__label--x").allTextContents()).toEqual(s.xTicks.map((t) => t.label));
      expect(await page.locator(".lc__chart").nth(i).locator(".lc__label--y").allTextContents()).toEqual(s.yTicks.map((t) => t.label));
      expect(s.yTicks.map((t) => t.label)).toContain("100%");
    }
  });
  test("the x labels are fewer on the narrowest screen, and none overlap", async ({ page }) => {
    await open(page, 1440, 900);
    const wide = await page.locator(".lc__chart").nth(0).locator(".lc__label--x").count();
    await open(page, 320, 700);
    const narrow = await page.locator(".lc__chart").nth(0).locator(".lc__label--x").count();
    expect(narrow).toBeLessThan(wide);
    const boxes = await page.locator(".lc__chart").nth(0).locator(".lc__label--x").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()));
    for (let i = 1; i < boxes.length; i++) expect(boxes[i]!.left).toBeGreaterThanOrEqual(boxes[i - 1]!.right);
  });
});

test.describe("the playhead", () => {
  test("is placed from the shared clock: the same time gives the same place, and a later time a later place", async ({ page }) => {
    await open(page, 1440, 900, KINDS.slice(0, 1), {});
    // A clock of our own that says 6 seconds, in a 24 second sweep: a quarter of the way along.
    await page.evaluate(async () => {
      const curve = await window.F5.fixture(346783960);
      window.F5.show([{ name: "Algol", note: "", curve }], { clock: { now: () => 6 }, sweepSeconds: 24 });
    });
    await page.waitForSelector(".lc__playhead");
    const place = async () => page.evaluate(() => {
      const chart = document.querySelector(".lc__chart") as HTMLElement;
      const head = document.querySelector(".lc__playhead") as HTMLElement;
      const c = chart.getBoundingClientRect();
      const h = head.getBoundingClientRect();
      return { x: h.left + h.width / 2 - c.left, width: c.width };
    });
    const a = await place();
    const plotW = a.width - 40 - 6;
    expect(a.x).toBeCloseTo(40 + 0.25 * plotW, 0);
    await page.waitForTimeout(200);
    expect((await place()).x).toBeCloseTo(a.x, 5); // the clock did not move, so neither did the playhead
    await page.evaluate(async () => {
      const curve = await window.F5.fixture(346783960);
      window.F5.show([{ name: "Algol", note: "", curve }], { clock: { now: () => 18 }, sweepSeconds: 24 });
    });
    await page.waitForTimeout(100);
    expect((await place()).x).toBeCloseTo(40 + 0.75 * plotW, 0);
  });

  test("with the clock of our own it moves, and only by transform: its left, top and size never change", async ({ page }) => {
    await open(page, 1440, 900, KINDS.slice(0, 1));
    const sample = () => page.evaluate(() => {
      const head = document.querySelector(".lc__playhead") as HTMLElement;
      const s = getComputedStyle(head);
      return { left: s.left, top: s.top, width: s.width, height: s.height, transform: s.transform, x: head.getBoundingClientRect().left };
    });
    const first = await sample();
    await page.waitForTimeout(600);
    const second = await sample();
    expect(second.x).not.toBe(first.x);
    expect(second.transform).not.toBe(first.transform);
    expect([second.left, second.top, second.width, second.height]).toEqual([first.left, first.top, first.width, first.height]);
    expect(first.transform).toMatch(/^matrix\(1, 0, 0, 1, [\d.]+, 0\)$/);
  });

  test("is gold, from the accent token, and 2 px wide", async ({ page }) => {
    await open(page, 1440, 900, KINDS.slice(0, 1));
    const s = await page.locator(".lc__playhead").evaluate((e) => ({ bg: getComputedStyle(e).backgroundColor, w: getComputedStyle(e).width, transition: getComputedStyle(e).transitionDuration, anim: getComputedStyle(e).animationName }));
    expect(s.bg).toBe("rgb(227, 197, 138)"); // #e3c58a
    expect(s.w).toBe("2px");
    expect(s.transition).toBe("0s");
    expect(s.anim).toBe("none");
  });

  test("under prefers-reduced-motion there is no playhead and nothing animates", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, 1440, 900, KINDS.slice(0, 2));
    expect(await page.locator(".lc__playhead").count()).toBe(0);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    await page.waitForTimeout(300);
    expect(await page.locator(".lc__chart[data-dots]").count()).toBe(2); // the dots are still drawn
  });

  test("is held when `still` is set, whatever the visitor's setting", async ({ page }) => {
    await open(page, 1440, 900, KINDS.slice(0, 1), { still: true });
    expect(await page.locator(".lc__playhead").count()).toBe(0);
  });

  test("dots, axes and words do not move: nothing but the playhead has a transition or an animation", async ({ page }) => {
    await open(page, 1440, 900);
    const moving = await page.evaluate(() => Array.from(document.querySelectorAll(".lc, .lc *")).filter((e) => {
      if (e.classList.contains("lc__playhead")) return false;
      const s = getComputedStyle(e);
      return s.animationName !== "none" || parseFloat(s.transitionDuration) > 0;
    }).length);
    expect(moving).toBe(0);
  });
});

test.describe("on the page", () => {
  test("each chart is a named image with its words attached, and axe finds nothing (WCAG 2.2 AA) at 1440 and 390", async ({ page }) => {
    for (const width of [1440, 390]) {
      await open(page, width, 900);
      const named = page.getByRole("img", { name: /^Brightness of Algol over 23\.6 days, from TESS\.$/ });
      await expect(named).toHaveCount(1);
      const describedBy = await named.getAttribute("aria-describedby");
      expect(await page.locator(`[id="${describedBy}"]`).textContent()).toBe(describeCurve("Algol", nodeCurve(ALGOL)));
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`), `width ${width}`).toEqual([]);
    }
  });
});

test.describe("at each width", () => {
  const sizes = [
    { width: 1440, height: 900, chart: [424, 96] },
    { width: 768, height: 1024, chart: [424, 96] },
    { width: 390, height: 844, chart: [358, 96] },
    { width: 320, height: 700, chart: [288, 88] },
  ] as const;
  for (const { width, height, chart } of sizes) {
    test(`${width} px: charts are ${chart[0]} by ${chart[1]} px, nothing wider than the screen, pictures saved`, async ({ page }) => {
      const w = await watch(page);
      await open(page, width, height);
      const m = await page.evaluate(() => ({
        boxes: Array.from(document.querySelectorAll(".lc__chart")).map((e) => [Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)]),
        canvases: Array.from(document.querySelectorAll<HTMLCanvasElement>(".lc__dots")).map((c) => [c.width, c.height, c.getBoundingClientRect().width, window.devicePixelRatio]),
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        offenders: Array.from(document.querySelectorAll("body *")).filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).map((e) => `${e.tagName}.${e.className}`),
      }));
      for (const b of m.boxes) expect(b).toEqual(chart);
      for (const [cw, , cssW, dpr] of m.canvases) expect(cw).toBe(Math.round(cssW! * dpr!));
      expect(m.offenders).toEqual([]);
      expect(m.overflowX).toBeLessThanOrEqual(0);
      await page.screenshot({ path: `${SCREENS}/curves-${width}.png`, fullPage: true });
      expect(await w.violations()).toEqual([]);
      expect(w.consoleErrors).toEqual([]);
    });
  }
});

test.describe("cost", () => {
  test("drawing the largest curve takes under 8 ms, also at 4x CPU slowdown", async ({ page }, info) => {
    await open(page, 1440, 900, KINDS.slice(2, 3));
    const run = () => page.evaluate(async () => {
      const real = await window.F5.fixture(388857263); // 1,949 points, the most of the three
      const most = window.F5.synthetic("most-points"); // 2,000, the most a file may hold
      return { proxima1949: window.F5.timeDraw(real, 424, 96, 200), most2000: window.F5.timeDraw(most, 424, 96, 200), most2000Narrow: window.F5.timeDraw(most, 288, 88, 200) };
    });
    const normal = await run();
    const client = await page.context().newCDPSession(page);
    await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const slow = await run();
    await client.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    const report = JSON.stringify({ normalMs: normal, slow4xMs: slow });
    info.annotations.push({ type: "ms per redraw", description: report });
    console.log(`F5 ms per redraw: ${report}`);
    for (const v of [...Object.values(normal), ...Object.values(slow)]) expect(v).toBeLessThan(8);
  });

  test("the chart adds under 8 kB of gzipped JavaScript to the app (Preact and the data adapter's small parts are already in it)", async () => {
    const b = await bundle(here("size-entry.ts"), { iife: false, external: true });
    const js = gzipSync(b.js, { level: 9 }).length;
    const css = gzipSync(b.css, { level: 9 }).length;
    console.log(`F5 adds ${js} bytes gzip of JavaScript (${b.js.length} raw) and ${css} bytes gzip of CSS`);
    expect(js).toBeLessThan(8000);
  });
});
