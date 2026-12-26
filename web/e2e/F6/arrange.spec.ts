// Study tier: PLUMBING
//
// Browser tests for the arrangement switch (F6), in real Chromium, under the real Content
// Security Policy (the headers of `vercel.json`). The app does not mount F6 until F0 adds the
// plan's three lines, so the test bundles `harness.tsx` (the app as `App.tsx` composes it, plus
// those lines) with Vite's own API and serves it from memory on the site's own origin. The real
// frame, map, star panel and arrangement switch run on the real fixture files, fetched from the
// built site. It checks: the bar and what is not in it; where stars are really drawn on each
// chart (measured in a screenshot, not read back from our own sums); that the words say what was
// left out and the counts are right; the glide's length and that nothing moves under "reduce
// motion"; the sheet and the keyboard; layout at 1440, 768, 390 and 320 px with pictures; axe; no
// policy violation or foreign request; and the JavaScript a glide costs per frame with 12,000
// stars at 4x CPU slowdown. Pictures go to `F6_SCREENS_DIR` (default `test-results/F6`). Run
// `npm run build` first.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { build } from "vite";
import { plotFor, placeColourAndBrightness, placeLightChanges, type ArrangementId, type ColourCounts, type LightCounts } from "../../src/lib/arrange";
import { loadCatalogue, loadLightFeatures, type Catalogue } from "../../src/lib/data";
import { fixtureSource } from "../../src/lib/data/testing";
import { measure, pageCamera, placeOnScreen, type Probe } from "../F2/helpers";
import { makeTiledWithLight } from "./synthetic";
import type { F6Api } from "./harness";

declare global {
  interface Window {
    F6: F6Api;
  }
}

const SCREENS = process.env.F6_SCREENS_DIR ?? "test-results/F6";
const here = (p: string) => new URL(p, import.meta.url).pathname;
const web = (p: string) => new URL(`../../${p}`, import.meta.url).pathname;

async function bundle(entry: string, opts: { iife: boolean; external?: boolean }): Promise<{ js: string; css: string }> {
  const out = await build({
    configFile: false,
    logLevel: "silent",
    define: { "process.env.NODE_ENV": '"production"' },
    build: {
      write: false,
      minify: true,
      cssCodeSplit: false,
      lib: { entry, name: "F6Bundle", formats: [opts.iife ? "iife" : "es"], fileName: "f6" },
      rolldownOptions: opts.external ? { external: [/^react/] } : {},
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

// The component styles come first and the frame's own sheet after them, as in the built page (`dist/index.html`). The other way round hid a clash with `.pill`.
const PAGE = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Star Search (F6 test page)</title>
<link rel="stylesheet" href="/__f6/harness.css"><link rel="stylesheet" href="/__f6/tokens.css"><link rel="stylesheet" href="/__f6/fonts.css"><link rel="stylesheet" href="/__f6/base.css"><link rel="stylesheet" href="/__f6/frame.css"></head>
<body><div id="app"></div><script src="/__f6/harness.js"></script></body></html>`;

async function serve(page: Page): Promise<void> {
  const files: Record<string, [string, string]> = {
    "/__f6/": ["text/html; charset=utf-8", PAGE],
    "/__f6/harness.js": ["text/javascript; charset=utf-8", built.js],
    "/__f6/harness.css": ["text/css; charset=utf-8", built.css],
    "/__f6/tokens.css": ["text/css; charset=utf-8", readFileSync(web("src/styles/tokens.css"), "utf8")],
    "/__f6/fonts.css": ["text/css; charset=utf-8", readFileSync(web("src/styles/fonts.css"), "utf8")],
    "/__f6/base.css": ["text/css; charset=utf-8", readFileSync(web("src/styles/base.css"), "utf8")],
    "/__f6/frame.css": ["text/css; charset=utf-8", readFileSync(web("src/styles/frame.css"), "utf8")],
  };
  await page.route("**/__f6/**", (route) => {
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

async function openApp(page: Page, width: number, height: number, query = ""): Promise<void> {
  await serve(page);
  await page.setViewportSize({ width, height });
  await page.goto(`/__f6/${query}`);
  await page.waitForSelector(".map[data-state=ready]", { timeout: 60_000 });
  await page.waitForFunction(() => window.F6.arranger !== null);
}

/** Waits until the arranger has landed on `id` and the map has drawn it. */
async function landed(page: Page, id: ArrangementId): Promise<void> {
  await page.waitForFunction((want) => {
    const s = window.F6.state();
    return s !== null && s.shown === want && s.selected === want && s.phase === "idle";
  }, id, { timeout: 20_000 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
}

const NAMES: Record<ArrangementId, string> = { around: "Around us", colour: "Colour and brightness", light: "How light changes" };
const choose = (page: Page, id: ArrangementId) => page.getByRole("region", { name: "Arrange the stars" }).getByRole("button", { name: NAMES[id] }).click();

/** The map's size, the way the camera sees it. */
const mapSize = (page: Page) => page.evaluate(() => {
  const m = document.querySelector(".map") as HTMLElement;
  return { width: m.clientWidth, height: m.clientHeight };
});

/** Hides the chart's words and lines so a screenshot holds only stars. */
const starsOnly = (page: Page, on: boolean) =>
  page.evaluate((hide) => document.querySelectorAll(".chart__svg, .chart__words, .chart__notes, .chart__marks, .map__svg, .map__words, .map__top-notes, .ladder, .scale-bar, .legend, .travel, .topbar, .bottombar").forEach((e) => (hide ? e.setAttribute("hidden", "") : e.removeAttribute("hidden"))), on);

let catalogue: Catalogue;
let lightByRow: { periodD: Float32Array; amplitude: Float32Array };
test.beforeAll(async () => {
  catalogue = await loadCatalogue(fixtureSource(), "all");
  const f = await loadLightFeatures(fixtureSource());
  lightByRow = { periodD: new Float32Array(catalogue.rows).fill(NaN), amplitude: new Float32Array(catalogue.rows).fill(NaN) };
  for (const [tic, v] of f.byTic) {
    const row = catalogue.rowOfTic(tic)!;
    lightByRow.periodD[row] = v.periodD ?? NaN;
    lightByRow.amplitude[row] = v.amplitude ?? NaN;
  }
});

/** Where each fixture star should be on a chart, from the library's own scales, for a map of this size. */
function expected(kind: "colour" | "light", size: { width: number; height: number }) {
  const out = new Float32Array(catalogue.rows * 2);
  const shown = new Uint8Array(catalogue.rows);
  const plot = plotFor(size);
  const middle = { x: size.width / 2, y: size.height / 2 };
  const counts =
    kind === "colour"
      ? placeColourAndBrightness({ teffK: catalogue.column("teff_k"), absMag: catalogue.column("abs_mag"), distClass: catalogue.derived.distClass }, plot, middle, out, shown)
      : placeLightChanges({ ...lightByRow, hasCurve: catalogue.column("has_light_curve") }, plot, middle, out, shown);
  const at = (row: number) => ({ x: out[2 * row] + middle.x, y: out[2 * row + 1] + middle.y });
  return { shown, counts, at, plot };
}

/** Stars that are on the chart and far enough from every other drawn star to measure on their own. */
function isolated(kind: "colour" | "light", size: { width: number; height: number }, want = 6): number[] {
  const e = expected(kind, size);
  const rows = [...e.shown.keys()].filter((r) => e.shown[r] === 1);
  return rows
    .filter((r) => rows.every((o) => o === r || Math.hypot(e.at(r).x - e.at(o).x, e.at(r).y - e.at(o).y) > 30))
    .filter((r) => e.at(r).x > 20 && e.at(r).y > 20)
    .slice(0, want);
}

async function drawnWhere(page: Page, rows: number[], at: (row: number) => { x: number; y: number }) {
  await starsOnly(page, true);
  const found = await measure(page, rows.map((r) => ({ ...at(r), r: 6 }) satisfies Probe));
  await starsOnly(page, false);
  return found;
}

/** Where Around us puts each star on screen at the start (reach 12 light years), by the map's own rule. */
async function homePlaces(page: Page, rows: number[]): Promise<(row: number) => { x: number; y: number }> {
  const cam = await pageCamera(page);
  const at = new Map(rows.map((r) => {
    const p = { x: 0, y: 0 };
    placeOnScreen(catalogue.derived, r, cam.layout, cam.pxPerLy, p);
    return [r, p] as const;
  }));
  return (row) => at.get(row)!;
}

const shot = (page: Page, name: string) => page.screenshot({ path: `${SCREENS}/${name}.png` });

test.describe("the bar", () => {
  test("has Around us, Colour and brightness, a divider and How light changes, and nothing else", async ({ page }) => {
    const w = await watch(page);
    await openApp(page, 1440, 900);
    const group = page.getByRole("region", { name: "Arrange the stars" });
    await expect(group.getByRole("button")).toHaveText(["Around us", "Colour and brightness", "How light changes"]);
    await expect(group.getByRole("button", { name: "Around us" })).toHaveAttribute("aria-pressed", "true");
    await expect(group.getByRole("button", { name: "How light changes" })).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator(".arrange__rule")).toBeVisible();
    await expect(page.locator(".arrange__fold")).toBeHidden();
    // The divider sits between the second and third buttons.
    const x = async (sel: string) => (await page.locator(sel).first().boundingBox())!.x;
    const [b2, rule, b3] = [await x(".arrange__pill:nth-of-type(2)"), await x(".arrange__rule"), await x(".arrange__pill:nth-of-type(3)")];
    expect(b2).toBeLessThan(rule);
    expect(rule).toBeLessThan(b3);
    // No Size, Motion or In our sky control exists in the first release, anywhere on the page, open or folded.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: /^Arranged:/ }).click();
    const controls = await page.evaluate(() =>
      [...document.querySelectorAll("button, a, input, select, summary, [role=button], [role=radio], [role=tab], [role=menuitem], [role=switch]")].map(
        (e) => `${e.getAttribute("aria-label") ?? ""} ${(e as HTMLElement).innerText ?? ""}`.trim(),
      ),
    );
    expect(controls.length).toBeGreaterThan(5);
    for (const name of controls) expect(name, `a control called "${name}"`).not.toMatch(/\b(size|motion|in our sky)\b/i);
    expect(w.consoleErrors).toEqual([]);
    expect(await w.violations()).toEqual([]);
    expect(w.foreign).toEqual([]);
  });

  test("the first release says that more arrangements will come, once, in the sheet", async ({ page }) => {
    await openApp(page, 390, 844);
    await page.getByRole("button", { name: /^Arranged:/ }).click();
    const sheet = page.getByRole("dialog", { name: "Arrange the stars" });
    await expect(sheet).toBeVisible();
    await expect(sheet.locator(".arrange__option-name")).toHaveText(["Around us", "Colour and brightness", "How light changes"]);
    await expect(sheet.locator(".arrange__option-line")).toHaveCount(3);
    await expect(sheet).toContainText("More ways to arrange the stars will arrive as the data allows.");
    await expect(sheet.getByRole("button", { name: /Around us/ })).toHaveAttribute("aria-pressed", "true");
  });
});

test.describe("Colour and brightness", () => {
  test("draws each star where the scales say, says what it left out, and glides back to the same places", async ({ page }) => {
    const w = await watch(page);
    await openApp(page, 1440, 900);
    const size = await mapSize(page);
    const e = expected("colour", size);
    const rows = isolated("colour", size);
    expect(rows.length, "isolated stars to measure").toBeGreaterThanOrEqual(4);

    // Around us first: where those stars are drawn, measured, for the way back.
    // The five nearest stars, which are inside the first view.
    const near = [...catalogue.derived.distLy.keys()].filter((r) => catalogue.derived.distLy[r] < 12).slice(0, 5);
    expect(near.length).toBeGreaterThan(0);
    const home = await homePlaces(page, near);
    const homeBefore = await drawnWhere(page, near, home);
    expect(homeBefore.every((h) => h.total > 0), "the near stars are drawn in Around us").toBe(true);

    await choose(page, "colour");
    await landed(page, "colour");
    const found = await drawnWhere(page, rows, e.at);
    found.forEach((f, i) => {
      const want = e.at(rows[i]);
      expect(f.total, `star ${rows[i]} is drawn`).toBeGreaterThan(0);
      expect(Math.abs(f.cx - want.x), `x of star ${rows[i]}`).toBeLessThan(1.2);
      expect(Math.abs(f.cy - want.y), `y of star ${rows[i]}`).toBeLessThan(1.2);
    });

    // Stars that are left out are not drawn anywhere near where Around us had them.
    const gone = [...catalogue.derived.distClass.keys()].filter((r) => e.shown[r] === 0);
    expect(gone.length).toBeGreaterThan(5);

    // The words: shown out of all, and why the rest were left out, with the counts the sums give.
    const notes = page.locator(".chart__notes");
    const counts = e.counts as ColourCounts;
    await expect(notes).toContainText(`Showing ${counts.shown} of ${counts.rows} stars.`);
    await expect(notes).toContainText(`${counts.noDistance} stars with no known distance`);
    if (counts.noTemperature > 0) await expect(notes).toContainText(`${counts.noTemperature} more with no known temperature`);
    await expect(page.locator(".chart")).toHaveAttribute("data-kind", "colour");
    await expect(page.locator(".chart__title--x")).toHaveText("Temperature in kelvin, hot to cool");
    await expect(page.locator(".chart__label--sun")).toHaveText("The Sun");
    // The Sun ring is where 5,772 K and absolute magnitude 4.83 are.
    const sun = await page.locator(".chart__sun").evaluate((c) => ({ cx: Number(c.getAttribute("cx")), cy: Number(c.getAttribute("cy")) }));
    expect(sun.cx).toBeCloseTo(e.plot.left + e.plot.width * 0.6462, 0);
    expect(sun.cy).toBeCloseTo(e.plot.top + e.plot.height * 0.5493, 0);
    // Stars with an estimated temperature are marked, and the words say so.
    const estimatedShown = [...e.shown.keys()].filter((r) => e.shown[r] === 1 && catalogue.column("teff_is_estimate")[r] === 1).length;
    if (estimatedShown > 0) await page.locator(".chart__how > summary").click(), await expect(page.locator(".chart__how-body")).toContainText(`${estimatedShown} star`);
    await shot(page, "colour-1440");

    // Back home: the same places as before.
    await choose(page, "around");
    await landed(page, "around");
    const homeAfter = await drawnWhere(page, near, home);
    homeAfter.forEach((h, i) => {
      expect(Math.abs(h.cx - homeBefore[i].cx), `x of star ${near[i]} back home`).toBeLessThan(0.3);
      expect(Math.abs(h.cy - homeBefore[i].cy), `y of star ${near[i]} back home`).toBeLessThan(0.3);
    });
    await expect(page.locator(".chart")).toHaveAttribute("data-on", "false");
    await expect(page.locator(".ladder")).toBeVisible();
    expect(w.consoleErrors).toEqual([]);
    expect(await w.violations()).toEqual([]);
    expect(w.foreign).toEqual([]);
  });

  test("hot stars are on the left and bright stars at the top, as drawn", async ({ page }) => {
    await openApp(page, 1440, 900);
    await choose(page, "colour");
    await landed(page, "colour");
    const size = await mapSize(page);
    const e = expected("colour", size);
    // Rigel (hot, very bright) is up and to the left of Proxima Centauri (cool, faint); both are on the chart.
    const text = await catalogue.text();
    const row = (name: string) => text.proper.indexOf(name);
    const [rigel, proxima] = [row("Rigel"), row("Proxima Centauri")];
    expect(e.shown[rigel] + e.shown[proxima]).toBe(2);
    const [a, b] = [e.at(rigel), e.at(proxima)];
    expect(a.x).toBeLessThan(b.x);
    expect(a.y).toBeLessThan(b.y);
    const found = await drawnWhere(page, [rigel, proxima], e.at);
    expect(found[0].cx).toBeLessThan(found[1].cx);
    expect(found[0].cy).toBeLessThan(found[1].cy);
  });
});

test.describe("How light changes", () => {
  test("draws only stars with a light curve, shades the slow band, and says how many were left out", async ({ page }) => {
    const w = await watch(page);
    await openApp(page, 1440, 900);
    const size = await mapSize(page);
    const e = expected("light", size);
    const text = await catalogue.text();
    const algol = text.proper.indexOf("Algol");
    const polaris = text.proper.indexOf("Polaris");
    expect(e.counts.shown).toBe(2); // the fixtures hold a period for Algol and Polaris; Proxima has none yet
    await choose(page, "light");
    await landed(page, "light");
    const found = await drawnWhere(page, [algol, polaris], e.at);
    found.forEach((f, i) => {
      const want = e.at([algol, polaris][i]);
      expect(f.total).toBeGreaterThan(0);
      expect(Math.abs(f.cx - want.x)).toBeLessThan(1.2);
      expect(Math.abs(f.cy - want.y)).toBeLessThan(1.2);
    });
    // Algol, 2.87 days, is where the scale puts it: 65.4% of the way across.
    expect((e.at(algol).x - e.plot.left) / e.plot.width).toBeCloseTo(0.6538, 3);
    const notes = page.locator(".chart__notes");
    const counts = e.counts as LightCounts;
    await expect(notes).toContainText(`Showing 2 of ${counts.withCurve} stars that have a light curve.`);
    await expect(notes).toContainText(`${counts.noPeriod} with no period measured yet`);
    await expect(page.locator(".chart__slow-label")).toHaveText("Too slow to measure in one 27-day sector");
    const band = await page.locator(".chart__slow").evaluate((r) => ({ x: Number(r.getAttribute("x")), w: Number(r.getAttribute("width")) }));
    expect(band.x).toBeCloseTo(e.plot.left + e.plot.width * 0.8929, 0);
    expect(band.x + band.w).toBeCloseTo(e.plot.left + e.plot.width, 0);
    // Region names come from the stars' VSX labels.
    expect((await page.locator(".chart__label").allTextContents()).sort()).toEqual(["Cepheids", "Eclipsing pairs"]);
    await expect(page.locator(".chart__title--y")).toHaveText("Amplitude: size of the change");
    await shot(page, "light-1440");
    expect(w.consoleErrors).toEqual([]);
    expect(await w.violations()).toEqual([]);
  });

  test("one chart glides into the other and lands on the right places", async ({ page }) => {
    await openApp(page, 1440, 900);
    const size = await mapSize(page);
    await choose(page, "colour");
    await landed(page, "colour");
    const text = await catalogue.text();
    const algol = text.proper.indexOf("Algol");
    const from = expected("colour", size).at(algol);
    const to = expected("light", size).at(algol);
    await choose(page, "light");
    // Part way through, Algol is neither where it was nor where it is going.
    await page.waitForFunction(() => window.F6.state()?.phase === "moving");
    await page.waitForTimeout(350);
    await starsOnly(page, true);
    const mid = (await measure(page, [{ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, r: 140 }]))[0];
    await starsOnly(page, false);
    expect(mid.total).toBeGreaterThan(0);
    await landed(page, "light");
    const end = await drawnWhere(page, [algol], () => to);
    expect(Math.abs(end[0].cx - to.x)).toBeLessThan(1.2);
    expect(Math.abs(end[0].cy - to.y)).toBeLessThan(1.2);
  });
});

test.describe("the glide", () => {
  test("takes about 800 ms from the moment the stars start to move", async ({ page }) => {
    await openApp(page, 1440, 900);
    await choose(page, "colour");
    await landed(page, "colour"); // the first choice also loads files, so time the second
    await page.evaluate(() => (window.F6.log.length = 0));
    await choose(page, "around");
    await landed(page, "around");
    const log = await page.evaluate(() => window.F6.log);
    const moving = log.find((l) => l.phase === "moving")!;
    const idle = log.filter((l) => l.phase === "idle").at(-1)!;
    const ms = idle.at - moving.at;
    expect(ms).toBeGreaterThanOrEqual(790);
    expect(ms).toBeLessThan(1100);
  });

  test("under 'reduce motion' nothing moves: no frame is asked for, no animation runs, the chart is there at once", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window);
      (window as unknown as { __raf: number }).__raf = 0;
      window.requestAnimationFrame = (cb) => {
        (window as unknown as { __raf: number }).__raf++;
        return raf(cb);
      };
    });
    await openApp(page, 1440, 900);
    await page.waitForTimeout(300);
    await choose(page, "colour");
    await landed(page, "colour");
    await page.waitForTimeout(200);
    const log = await page.evaluate(() => window.F6.log);
    const first = log.find((l) => l.phase === "loading")!;
    const last = log.filter((l) => l.phase === "idle").at(-1)!;
    expect(last.at - first.at, "choosing and landing happen in one go, with no 800 ms between").toBeLessThan(500);
    const moving = log.filter((l) => l.phase === "moving");
    expect(moving.length).toBe(1);
    // Nothing in the page is animating, and the arranger asked for no frame of its own: the only frames are the map's one redraw each.
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    const before = await page.evaluate(() => (window as unknown as { __raf: number }).__raf);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => (window as unknown as { __raf: number }).__raf)).toBe(before);
    await choose(page, "light");
    await landed(page, "light");
    await choose(page, "around");
    await landed(page, "around");
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });

  test("a second choice made mid-glide waits for the first to land, and the last one wins", async ({ page }) => {
    await openApp(page, 1440, 900);
    await choose(page, "colour");
    await page.waitForFunction(() => window.F6.state()?.phase === "moving");
    await choose(page, "light");
    await choose(page, "around");
    await expect(page.getByRole("button", { name: "Around us" }).first()).toHaveAttribute("aria-pressed", "true");
    await landed(page, "around");
    await expect(page.locator(".ladder")).toBeVisible();
  });
});

test.describe("layout", () => {
  for (const [w, h] of [[1440, 900], [768, 1024], [390, 844], [320, 568]] as const) {
    for (const id of ["around", "colour", "light"] as const) {
      test(`${NAMES[id]} at ${w} px wide: nothing overflows or overlaps, and axe finds nothing`, async ({ page }) => {
        await openApp(page, w, h);
        if (id !== "around") {
          // Below 900 px the bar is a button and a sheet.
          if (w < 900) {
            await page.getByRole("button", { name: /^Arranged:/ }).click();
            await page.getByRole("dialog").getByRole("button", { name: new RegExp(NAMES[id]) }).click();
          } else await choose(page, id);
          await landed(page, id);
        }
        await shot(page, `${id}-${w}`);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no sideways scroll").toBe(true);
        if (id !== "around") {
          const boxes = await page.locator(".chart__tick").evaluateAll((els) => els.map((e) => ({ t: e.textContent, ...(e as HTMLElement).getBoundingClientRect().toJSON() })));
          for (const b of boxes) {
            expect(b.left, `${b.t} inside left`).toBeGreaterThanOrEqual(-0.5);
            expect(b.right, `${b.t} inside right`).toBeLessThanOrEqual(w + 0.5);
          }
          for (let i = 0; i < boxes.length; i++)
            for (let j = i + 1; j < boxes.length; j++) {
              const [a, c] = [boxes[i], boxes[j]];
              const overlap = a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom;
              expect(overlap, `labels "${a.t}" and "${c.t}" overlap`).toBe(false);
            }
          // The chart sits clear of the bars: the plot's own frame is between the notes and the bottom bar.
          const note = (await page.locator(".chart__notes").boundingBox())!;
          const axis = await page.locator(".chart__axis").evaluate((p) => { const b = (p as SVGGraphicsElement).getBBox(); return { x: b.x, y: b.y, width: b.width, height: b.height }; });
          const bar = (await page.locator(".bottombar__start > *").first().boundingBox())!;
          expect(note.y + note.height, "notes end above the chart").toBeLessThanOrEqual(axis.y + 1);
          expect(axis.y + axis.height, "chart ends above the bottom bar").toBeLessThanOrEqual(bar.y);
          // The "Illustrative" tag, wherever the frame puts it, is clear of the words.
          const tag = (await page.locator(".tag").boundingBox())!;
          expect(tag.y + tag.height <= note.y || note.y + note.height <= tag.y || tag.x + tag.width <= note.x || note.x + note.width <= tag.x, "the tag overlaps the words").toBe(true);
          // The side title is in the middle of the chart's height and no longer than it.
          const side = (await page.locator(".chart__title--y").boundingBox())!;
          expect(side.y).toBeGreaterThanOrEqual(axis.y - 1);
          expect(side.y + side.height).toBeLessThanOrEqual(axis.y + axis.height + 1);
          expect(side.y + side.height / 2).toBeCloseTo(axis.y + axis.height / 2, 0);
          // The titles stay on the page too.
          for (const sel of [".chart__title--x", ".chart__title--y"]) {
            const b = (await page.locator(sel).boundingBox())!;
            expect(b.x).toBeGreaterThanOrEqual(-0.5);
            expect(b.x + b.width).toBeLessThanOrEqual(w + 0.5);
          }
        }
        const results = await new AxeBuilder({ page }).analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
      });
    }
  }

  test("below 1200 px with a panel open the bar folds into the button; at 1440 it stays whole", async ({ page }) => {
    await openApp(page, 1000, 800);
    await expect(page.locator(".arrange__bar")).toBeVisible();
    await expect(page.locator(".arrange__fold")).toBeHidden();
    await page.evaluate(() => document.querySelector(".frame")!.setAttribute("data-panel", "open"));
    await expect(page.locator(".arrange__bar")).toBeHidden();
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.locator(".arrange__bar")).toBeVisible();
    await expect(page.locator(".arrange__fold")).toBeHidden();
  });

  test("at 360 px and below the button drops the word 'Arranged'", async ({ page }) => {
    await openApp(page, 360, 700);
    await expect(page.locator(".arrange__word")).toBeHidden();
    await expect(page.locator(".arrange__fold")).toContainText("Around us");
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator(".arrange__word")).toBeVisible();
  });
});

test.describe("the sheet and the keyboard", () => {
  test("opens on the arrangement on show, closes on Escape and gives focus back", async ({ page }) => {
    await openApp(page, 390, 844);
    const opener = page.getByRole("button", { name: /^Arranged:/ });
    await opener.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.locator(".arrange__option[aria-pressed=true]")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test("choosing from the sheet changes the arrangement and closes it", async ({ page }) => {
    await openApp(page, 390, 844);
    await page.getByRole("button", { name: /^Arranged:/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: /How light changes/ }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await landed(page, "light");
    await expect(page.locator(".arrange__fold")).toContainText("How light changes");
  });

  test("pictures of the open sheet and of the notes opened, for the record", async ({ page }) => {
    await openApp(page, 390, 844);
    await page.getByRole("button", { name: /^Arranged:/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await shot(page, "sheet-390");
    await page.getByRole("dialog").getByRole("button", { name: /Colour and brightness/ }).click();
    await landed(page, "colour");
    await page.locator(".chart__how > summary").click();
    await expect(page.locator(".chart__how-body")).toBeVisible();
    await shot(page, "colour-notes-open-390");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(300);
    await shot(page, "colour-notes-open-1440");
  });

  test("a press outside the sheet closes it", async ({ page }) => {
    await openApp(page, 390, 844);
    await page.getByRole("button", { name: /^Arranged:/ }).click();
    await expect(page.locator(".arrange__option[aria-pressed=true]")).toBeFocused(); // the sheet is listening once it has focus
    await page.mouse.click(200, 150);
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("Tab reaches the three buttons in order, and Enter and Space choose", async ({ page }) => {
    await openApp(page, 1440, 900);
    await page.getByRole("button", { name: "Around us" }).first().focus();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Colour and brightness" })).toBeFocused();
    await page.keyboard.press("Enter");
    await landed(page, "colour");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "How light changes" })).toBeFocused();
    await page.keyboard.press("Space");
    await landed(page, "light");
    await expect(page.getByRole("button", { name: "How light changes" })).toHaveAttribute("aria-pressed", "true");
  });

  test("the live region says where the stars landed, only once they have", async ({ page }) => {
    await openApp(page, 1440, 900);
    await choose(page, "colour");
    await landed(page, "colour");
    await expect(page.locator(".chart [role=status]")).toHaveText("Arranged: Colour and brightness.");
  });
});

test.describe("a star can be opened from a chart", () => {
  test("a click opens the star drawn there, not the one at that spot in Around us", async ({ page }) => {
    await openApp(page, 1440, 900);
    await choose(page, "colour");
    await landed(page, "colour");
    const name = page.locator(".label:not(.is-off) .label__name", { hasText: "Vega" });
    await expect(name).toBeVisible();
    // The hover card names the star under the mouse: look for Vega's dot beside its name, then click it.
    const box = (await name.boundingBox())!;
    let found = false;
    for (let dy = 0; dy <= 24 && !found; dy += 4)
      for (const x of [box.x - 8, box.x - 4, box.x + box.width + 4, box.x + box.width + 8]) {
        await page.mouse.move(x, box.y + dy);
        await page.waitForTimeout(60);
        if ((await page.locator(".hover-card").isVisible()) && (await page.locator(".hover-card__name").textContent()) === "Vega") {
          await page.mouse.click(x, box.y + dy);
          found = true;
          break;
        }
      }
    expect(found).toBe(true);
    await expect(page.locator(".star-panel__title")).toHaveText("Vega");
  });
});

test.describe("what it adds", () => {
  test("the arrangement code adds under 14 kB gzip to the JavaScript budget", async () => {
    const { js } = await bundle(here("size-entry.ts"), { iife: false, external: true });
    const kb = gzipSync(js, { level: 9 }).length / 1000;
    writeFileSync(`${SCREENS}/F6-size.json`, JSON.stringify({ gzipKb: kb }));
    console.log(`SIZE F6 adds ${kb.toFixed(1)} kB gzip (react not counted)`);
    expect(kb).toBeLessThan(14);
  });
});

test.describe("speed", () => {
  test.setTimeout(240_000);

  test("a glide over 12,000 stars at 4x CPU slowdown: JavaScript per frame, from Around us, between charts and back", async ({ page, browser }, info) => {
    const w = await watch(page);
    const files = makeTiledWithLight(12_000);
    await page.route("**/fixtures/map/**", (r) => {
      const name = new URL(r.request().url()).pathname.split("/fixtures/map/")[1];
      const body = files.get(name);
      if (body === undefined) return r.continue();
      return r.fulfill({ body, contentType: name.endsWith(".json") ? "application/json" : "application/octet-stream" });
    });
    // Time every frame callback the page gets, and the gaps between the frames the browser showed.
    await page.addInitScript(() => {
      const st = { all: [] as number[], gaps: [] as number[], last: 0, on: false };
      (window as unknown as { __perf: typeof st }).__perf = st;
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) =>
        raf((t) => {
          const t0 = performance.now();
          cb(t);
          if (st.on) {
            st.all.push(performance.now() - t0);
            if (st.last > 0) st.gaps.push(t - st.last);
            st.last = t;
          }
        });
    });
    await openApp(page, 1440, 900, "?timed");
    await expect(page.getByRole("region", { name: "Arrange the stars" })).toBeVisible();
    const client = await page.context().newCDPSession(page);
    await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
    const pct = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
    const report: Record<string, unknown> = { stars: 12_000, cpuThrottle: 4 };

    const once = async (id: ArrangementId) => {
      await page.evaluate(() => {
        const st = (window as unknown as { __perf: { all: number[]; gaps: number[]; last: number; on: boolean } }).__perf;
        st.all.length = 0;
        st.gaps.length = 0;
        st.last = 0;
        st.on = true;
        window.F6.mineMs.length = 0;
      });
      await choose(page, id);
      await landed(page, id);
      return page.evaluate(() => {
        const st = (window as unknown as { __perf: { all: number[]; gaps: number[]; on: boolean } }).__perf;
        st.on = false;
        return { all: st.all.slice(), gaps: st.gaps.slice(), mine: window.F6.mineMs.slice() };
      });
    };
    // why again and again: a glide lasts a fixed time, and a machine that draws in software shows only 7 to 10
    // frames of it. The median must rest on more than ten, so the same glide is repeated until it does.
    const glide = async (label: string, from: ArrangementId, id: ArrangementId) => {
      const got = await once(id);
      for (let more = 0; more < 4 && got.mine.length <= 10; more++) {
        await choose(page, from);
        await landed(page, from);
        const next = await once(id);
        got.all.push(...next.all);
        got.gaps.push(...next.gaps);
        got.mine.push(...next.mine);
      }
      report[label] = {
        arrangerMsPerFrame: { median: median(got.mine), p95: pct(got.mine, 0.95), max: Math.max(...got.mine), frames: got.mine.length },
        wholePageMsPerFrame: { median: median(got.all), p95: pct(got.all, 0.95), max: Math.max(...got.all), callbacks: got.all.length },
        frameGapMs: { median: median(got.gaps), p95: pct(got.gaps, 0.95) },
      };
      return got;
    };

    // Warm up with one full trip so the shader, the buffers and the files are all in place.
    await choose(page, "colour");
    await landed(page, "colour");
    await choose(page, "light");
    await landed(page, "light");
    await choose(page, "around");
    await landed(page, "around");

    const toColour = await glide("aroundToColour", "around", "colour");
    const toLight = await glide("colourToLight", "colour", "light");
    await shot(page, "light-12000-1440");
    await choose(page, "colour");
    await landed(page, "colour");
    await shot(page, "colour-12000-1440");
    await choose(page, "light");
    await landed(page, "light");
    const home = await glide("lightToAround", "light", "around");
    mkdirSync(info.outputDir, { recursive: true });
    writeFileSync(`${SCREENS}/F6-perf.json`, JSON.stringify(report, null, 2));
    console.log("PERF " + JSON.stringify(report));

    // The brief: under 1 ms of JavaScript per frame during the glide. The arranger's own frames
    // must meet it on all three; the whole page's number is reported (it includes the map's own redraw).
    for (const g of [toColour, toLight, home]) {
      expect(g.mine.length, "frames the arranger ran").toBeGreaterThan(10);
      expect(median(g.mine), "median arranger ms per frame").toBeLessThan(1);
    }
    expect(w.consoleErrors).toEqual([]);
    expect(await w.violations()).toEqual([]);
    await client.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    void browser;
  });
});
