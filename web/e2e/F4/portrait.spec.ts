// Study tier: PLUMBING
//
// Browser tests for the portrait (F4), in real Chromium, under the real Content Security
// Policy (the headers of `vercel.json`, which the test server adds). The portrait is not in
// the app's bundle until F3 mounts it, so the test bundles the component with Vite's own API
// and serves a small page, and that page's script and styles, from memory on the site's own
// origin (so the policy `script-src 'self'; style-src 'self'` really applies). It checks:
// the browser (and WebKit, where it launches) draws the same characters as Node (the golden strings and the 50 fixture
// stars), the text alternative and the caption, the colour, layout at 1440, 768, 390 and 320
// px wide, no motion, no policy violation or request that leaves the site, axe, the time per
// portrait at 4x CPU slowdown, and the JavaScript the portrait adds. Pictures go to
// `F4_SCREENS_DIR` (default `test-results/F4`). Run `npm run build` first.
import { mkdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, webkit, type Page } from "@playwright/test";
import { build } from "vite";
import { DIST_ROUGH, loadCatalogue } from "../../src/lib/data";
import { fixtureSource } from "../../src/lib/data/testing";
import { colourOf, portrait, portraitWords } from "../../src/lib/portrait";
import { FIXTURE_STARS, starNamed } from "../../src/lib/portrait/testing";
import type { F4Api, Card } from "./harness";

declare global {
  interface Window {
    F4: F4Api;
  }
}

type Golden = { name: string; figures: { teff: number | null; radius: number | null; luminosity: number | null; id: number }; cols: number; rows: number; expected: ReturnType<typeof portrait> };
const golden = JSON.parse(readFileSync(new URL("../../src/lib/portrait/golden.json", import.meta.url), "utf8")) as Golden[];

const SCREENS = process.env.F4_SCREENS_DIR ?? "test-results/F4";
const here = (p: string) => new URL(p, import.meta.url).pathname;
const web = (p: string) => new URL(`../../${p}`, import.meta.url).pathname;

type Built = { js: string; css: string };
async function bundle(entry: string, opts: { iife: boolean; external?: boolean }): Promise<{ js: string; css: string }> {
  const out = await build({
    configFile: false,
    logLevel: "silent",
    define: { "process.env.NODE_ENV": '"production"' },
    build: {
      write: false,
      minify: true,
      cssCodeSplit: false,
      lib: { entry, name: "F4Bundle", formats: [opts.iife ? "iife" : "es"], fileName: "f4" },
      rolldownOptions: opts.external ? { external: [/^preact/] } : {},
    },
  });
  const outputs = Array.isArray(out) ? out.flatMap((o) => ("output" in o ? o.output : [])) : "output" in out ? out.output : [];
  const chunk = outputs.find((o) => o.type === "chunk");
  const css = outputs.find((o) => o.type === "asset" && o.fileName.endsWith(".css"));
  if (chunk === undefined || chunk.type !== "chunk") throw new Error("the entry did not bundle");
  return { js: chunk.code, css: css !== undefined && css.type === "asset" ? String(css.source) : "" };
}

// The policy headers the real site sends, read from vercel.json the way `serve-dist.mjs` does.
const config = JSON.parse(readFileSync(web("vercel.json"), "utf8")) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
const policy: Record<string, string> = Object.fromEntries(
  config.headers.filter((h) => h.source === "/(.*)").flatMap((h) => h.headers.map((x) => [x.key, x.value] as const)),
);

let built: Built = { js: "", css: "" };
test.beforeAll(async () => {
  built = await bundle(here("harness.tsx"), { iife: true });
  mkdirSync(SCREENS, { recursive: true });
});

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Portraits (F4 test page)</title>
<link rel="stylesheet" href="/__f4/tokens.css"><link rel="stylesheet" href="/__f4/fonts.css"><link rel="stylesheet" href="/__f4/base.css"><link rel="stylesheet" href="/__f4/harness.css"></head>
<body><div id="root"></div><script src="/__f4/harness.js"></script></body></html>`;

/** Serves the test page from memory, same origin, with the site's headers. */
async function serve(page: Page): Promise<void> {
  const files: Record<string, [string, string]> = {
    "/__f4/": ["text/html; charset=utf-8", PAGE],
    "/__f4/harness.js": ["text/javascript; charset=utf-8", built.js],
    "/__f4/harness.css": ["text/css; charset=utf-8", built.css],
    "/__f4/tokens.css": ["text/css; charset=utf-8", readFileSync(web("src/styles/tokens.css"), "utf8")],
    "/__f4/fonts.css": ["text/css; charset=utf-8", readFileSync(web("src/styles/fonts.css"), "utf8")],
    "/__f4/base.css": ["text/css; charset=utf-8", readFileSync(web("src/styles/base.css"), "utf8")],
  };
  await page.route("**/__f4/**", (route) => {
    const hit = files[new URL(route.request().url()).pathname];
    if (hit === undefined) return route.fulfill({ status: 404, body: "not found" });
    return route.fulfill({ status: 200, contentType: hit[0], headers: policy, body: hit[1] });
  });
}

type Watch = { violations: () => Promise<string[]>; consoleErrors: string[]; foreign: string[] };
async function watch(page: Page): Promise<Watch> {
  const w: Watch = {
    consoleErrors: [],
    foreign: [],
    violations: () => page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? []),
  };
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

// The stars shown: bright, faint, hot, cool, rough distance, estimated temperature, missing figures.
const SHOWN: { name: string; note: string }[] = [
  { name: "Sirius", note: "Brightest in the sky; width known, true brightness not" },
  { name: "Beid", note: "Bright and hot enough to glow; every figure known" },
  { name: "HIP 24313", note: "Hot and truly bright; every figure known" },
  { name: "HIP 10321", note: "Close to the Sun in size and colour" },
  { name: "Barnard's Star", note: "Faint and cool; every figure known" },
  { name: "HIP 86527", note: "A giant, about 100 Suns wide: drawn larger than a Sun-sized star" },
  { name: "Proxima Centauri", note: "Cool and small; true brightness is 0 in the file, so not known" },
  { name: "Algol", note: "Hot; width not known" },
  { name: "Betelgeuse", note: "Rough distance; width not known" },
  { name: "HIP 36773", note: "Rough distance; about 360 Suns wide, drawn nearly as large as the picture holds" },
  { name: "Toliman", note: "Temperature is an estimate" },
  { name: "Gl 490B", note: "No temperature, width or brightness" },
];
const cards = (): Card[] =>
  SHOWN.map(({ name, note }) => {
    const s = starNamed(name);
    return { name: s.name, teff: s.teff, radius: s.radius, luminosity: s.luminosity, id: s.id, tempEstimated: s.tempEstimated, note };
  });

async function openCards(page: Page, width: number, height: number, list: Card[] = cards()): Promise<void> {
  await page.setViewportSize({ width, height });
  await serve(page);
  await page.goto("/__f4/");
  await page.waitForFunction(() => typeof window.F4?.show === "function");
  await page.evaluate((c) => window.F4.show(c), list);
  if (list.length > 0) await page.waitForSelector(".portrait__art");
}

test.describe("the stars chosen for the pictures are what the notes say", () => {
  test("Betelgeuse and HIP 36773 have rough distances; the temperatures and figures are as noted", async () => {
    const stars = await loadCatalogue(fixtureSource());
    const names = (await stars.text()).name;
    for (const n of ["Betelgeuse", "HIP 36773"]) expect(stars.derived.distClass[names.indexOf(n)]).toBe(DIST_ROUGH);
    expect(starNamed("Toliman").tempEstimated).toBe(true);
    expect(starNamed("Gl 490B").teff).toBeNull();
    expect(starNamed("Algol").radius).toBeNull();
    expect(starNamed("Sirius").luminosity).toBeNull();
    expect(starNamed("HIP 36773").radius).toBeGreaterThan(300);
    expect(starNamed("HIP 86527").radius).toBeGreaterThan(90);
    expect(starNamed("HIP 86527").radius).toBeLessThan(110);
  });
});

test.describe("the browser draws what Node draws", () => {
  test("the golden strings from the slow version, character for character", async ({ page }) => {
    await openCards(page, 1440, 900, []);
    const results = await page.evaluate(
      (g) => g.map((x) => window.F4.portrait(x.figures, { cols: x.cols, rows: x.rows })),
      golden,
    );
    expect(results).toHaveLength(golden.length);
    golden.forEach((g, i) => expect(results[i], `${g.name} ${g.cols} by ${g.rows}`).toEqual(g.expected));
  });

  test("all 50 fixture stars, at 21 by 11 and 33 by 20, and the same words", async ({ page }) => {
    await openCards(page, 1440, 900, []);
    const input = FIXTURE_STARS.map((s) => ({ name: s.name, teff: s.teff, radius: s.radius, luminosity: s.luminosity, id: s.id, tempEstimated: s.tempEstimated }));
    const fromBrowser = await page.evaluate(
      (stars) => stars.map((s) => ({ a: window.F4.portrait(s, { cols: 21, rows: 11 }), b: window.F4.portrait(s, { cols: 33, rows: 20 }), w: window.F4.portraitWords(s, { cols: 21, rows: 11 }) })),
      input,
    );
    input.forEach((s, i) => {
      expect(fromBrowser[i]?.a, s.name).toEqual(portrait(s, { cols: 21, rows: 11 }));
      expect(fromBrowser[i]?.b, s.name).toEqual(portrait(s, { cols: 33, rows: 20 }));
      expect(fromBrowser[i]?.w, s.name).toEqual(portraitWords(s, { cols: 21, rows: 11 }));
    });
  });

  test("the same star drawn twice, and after a reload, is the same picture", async ({ page }) => {
    await openCards(page, 1440, 900);
    const first = await page.locator(".portrait__art").allTextContents();
    await page.reload();
    await page.waitForFunction(() => typeof window.F4?.show === "function");
    await page.evaluate((c) => window.F4.show(c), cards());
    await page.waitForSelector(".portrait__art");
    expect(await page.locator(".portrait__art").allTextContents()).toEqual(first);
    await page.evaluate((c) => window.F4.show(c), cards()); // drawn again over the first
    expect(await page.locator(".portrait__art").allTextContents()).toEqual(first);
  });
});

test.describe("the same pictures in WebKit", () => {
  test("the golden strings and all 50 fixture stars at two grids are the same in WebKit as in Node", async () => {
    let browser;
    try {
      browser = await webkit.launch(process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {}); // set WEBKIT_PATH when the installed WebKit is not the one this Playwright expects
    } catch (e) {
      test.skip(true, `WebKit does not launch here: ${String(e).split("\n")[0]}`);
      return;
    }
    try {
      const page = await browser.newPage();
      await page.setContent("<!doctype html><title>x</title>");
      await page.addScriptTag({ content: built.js });
      const input = FIXTURE_STARS.map((s) => ({ name: s.name, teff: s.teff, radius: s.radius, luminosity: s.luminosity, id: s.id, tempEstimated: s.tempEstimated }));
      const out = await page.evaluate(
        ({ g, stars }) => ({
          golden: g.map((x) => window.F4.portrait(x.figures, { cols: x.cols, rows: x.rows })),
          stars: stars.map((s) => [window.F4.portrait(s, { cols: 21, rows: 11 }), window.F4.portrait(s, { cols: 33, rows: 20 })]),
          engine: navigator.userAgent,
        }),
        { g: golden, stars: input },
      );
      console.log(`F4 WebKit run: ${out.engine}`);
      golden.forEach((g, i) => expect(out.golden[i], `${g.name} ${g.cols} by ${g.rows}`).toEqual(g.expected));
      input.forEach((s, i) => {
        expect(out.stars[i]?.[0], s.name).toEqual(portrait(s, { cols: 21, rows: 11 }));
        expect(out.stars[i]?.[1], s.name).toEqual(portrait(s, { cols: 33, rows: 20 }));
      });
    } finally {
      await browser.close();
    }
  });
});

test.describe("on the page", () => {
  test("each portrait is a named image whose name is the text alternative, in the star's colour, with its caption", async ({ page }) => {
    const w = await watch(page);
    await openCards(page, 1440, 900);
    for (const { name } of SHOWN) {
      const s = starNamed(name);
      const star = { name: s.name, teff: s.teff, radius: s.radius, luminosity: s.luminosity, id: s.id, tempEstimated: s.tempEstimated };
      const words = portraitWords(star, { cols: 21, rows: 11 });
      const drawing = portrait(star, { cols: 21, rows: 11 });
      const img = page.getByRole("img", { name: words.alt, exact: true });
      await expect(img, name).toHaveCount(1);
      expect(await img.evaluate((e) => e.tagName)).toBe("PRE");
      expect(await img.textContent()).toBe(drawing.text);
      const rgb = await img.evaluate((e) => getComputedStyle(e).color);
      const hex = colourOf(star.teff);
      expect(rgb, name).toBe(`rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`);
      const figure = page.locator("figure.portrait", { has: img });
      await expect(figure.locator("figcaption")).toHaveText(words.caption);
      expect(await figure.getAttribute("data-form")).toBe(drawing.form);
    }
    expect(await w.violations()).toEqual([]);
    expect(w.consoleErrors).toEqual([]);
    expect(w.foreign).toEqual([]);
  });

  test("each missing or rough figure is said in words a visitor can see", async ({ page }) => {
    await openCards(page, 1440, 900);
    const caption = (name: string) => page.locator("li", { hasText: name }).locator("figcaption");
    await expect(caption("Algol")).toHaveText("Drawn by rule. Its width is not known, so this is an outline.");
    await expect(caption("Sirius")).toHaveText("Drawn by rule. Its true brightness is not known, so there is no glow.");
    await expect(caption("Toliman")).toContainText("Its temperature is an estimate.");
    await expect(caption("Gl 490B")).toHaveText("Drawn by rule. Its temperature is not known, so it is grey. Its width is not known, so this is an outline.");
    await expect(caption("Beid")).toHaveText("Drawn by rule from its temperature, width and true brightness.");
    // 360 Suns is inside the range the picture spans (0.1 to 1,000 Suns): drawn, and not called too big.
    const big = page.getByRole("img", { name: /^Portrait of HIP 36773/ });
    expect(await big.getAttribute("aria-label")).not.toContain("too big");
    expect(await page.getByRole("img", { name: /^Portrait of Gl 490B/ }).evaluate((e) => getComputedStyle(e).color)).toBe("rgb(169, 165, 157)");
  });

  test("only a star beyond 1,000 Suns is said to be too big to draw to scale", async ({ page }) => {
    const star = { name: "Test giant", teff: 3500, radius: 1500, luminosity: 100000, id: 4 };
    await openCards(page, 1440, 900, [{ ...star }]);
    expect(await page.getByRole("img", { name: /^Portrait of Test giant/ }).getAttribute("aria-label")).toContain("too big to draw to scale");
  });

  test("Algol-sized, Arcturus-sized and Betelgeuse-sized stars are drawn at three different sizes in the panel's picture", async ({ page }) => {
    const sized = [{ name: "Algol-sized (2.7 Suns)", radius: 2.7 }, { name: "Arcturus-sized (25 Suns)", radius: 25 }, { name: "Betelgeuse-sized (760 Suns)", radius: 760 }].map((s, i) => ({ ...s, teff: 4500, luminosity: null, id: 50 + i }));
    await openCards(page, 1440, 900, sized);
    const counts = (await page.locator(".portrait__art").allTextContents()).map((t) => t.replace(/[ \n]/g, "").length);
    expect(new Set(counts).size).toBe(3);
    expect(counts[0]).toBeLessThan(counts[1]!);
    expect(counts[1]).toBeLessThan(counts[2]!);
    await page.screenshot({ path: `${SCREENS}/portrait-sizes-1440.png`, fullPage: true });
  });

  test("nothing moves: no animation, no transition, and the same under reduced motion", async ({ page }) => {
    await openCards(page, 1440, 900);
    const probe = () =>
      page.evaluate(() => {
        const all = Array.from(document.querySelectorAll(".portrait, .portrait *"));
        return {
          animations: document.getAnimations().length,
          moving: all.filter((e) => {
            const s = getComputedStyle(e);
            return s.animationName !== "none" || parseFloat(s.transitionDuration) > 0;
          }).length,
          text: Array.from(document.querySelectorAll(".portrait__art")).map((e) => e.textContent),
        };
      });
    const normal = await probe();
    expect(normal.animations).toBe(0);
    expect(normal.moving).toBe(0);
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await probe()).toEqual(normal);
  });

  test("has no accessibility violations (axe, WCAG 2.2 AA) at 1440 and 390", async ({ page }) => {
    for (const width of [1440, 390]) {
      await openCards(page, width, 900);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`), `width ${width}`).toEqual([]);
    }
  });
});

test.describe("at each width", () => {
  const sizes = [
    { width: 1440, height: 900, px: 14 },
    { width: 768, height: 1024, px: 14 },
    { width: 390, height: 844, px: 12 },
    { width: 320, height: 700, px: 10 },
  ];
  for (const { width, height, px } of sizes) {
    test(`${width} px: ${px} px characters, nothing wider than the screen, pictures saved`, async ({ page }) => {
      const w = await watch(page);
      await openCards(page, width, height);
      const m = await page.evaluate(() => {
        const pres = Array.from(document.querySelectorAll<HTMLElement>(".portrait__art"));
        return {
          fontSizes: [...new Set(pres.map((p) => getComputedStyle(p).fontSize))],
          lineHeights: [...new Set(pres.map((p) => getComputedStyle(p).lineHeight))],
          overflowX: document.documentElement.scrollWidth - window.innerWidth,
          rightEdge: Math.max(...pres.map((p) => p.getBoundingClientRect().right)),
          inner: window.innerWidth,
          heights: pres.map((p) => p.getBoundingClientRect().height),
          widths: pres.map((p) => p.getBoundingClientRect().width),
          offenders: Array.from(document.querySelectorAll("body *"))
            .filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5)
            .map((e) => `${e.tagName}.${e.className} right=${Math.round(e.getBoundingClientRect().right)}`),
        };
      });
      expect(m.fontSizes).toEqual([`${px}px`]);
      expect(m.lineHeights).toEqual([`${px}px`]);
      expect(m.offenders).toEqual([]);
      expect(m.overflowX).toBeLessThanOrEqual(0);
      expect(m.rightEdge).toBeLessThanOrEqual(m.inner);
      // Every portrait is the same box: 11 lines tall, 21 characters wide (a character is 0.5 to 0.65 of the size).
      for (const h of m.heights) expect(h).toBeCloseTo(11 * px, 0);
      expect(new Set(m.widths.map((x) => Math.round(x * 10))).size).toBe(1);
      expect(m.widths[0]).toBeGreaterThan(21 * 0.5 * px);
      expect(m.widths[0]).toBeLessThan(21 * 0.65 * px);
      await page.screenshot({ path: `${SCREENS}/portraits-${width}.png`, fullPage: true });
      expect(await w.violations()).toEqual([]);
      expect(w.consoleErrors).toEqual([]);
    });
  }

  test("one portrait on its own, large, at 1440 and 390 (33 by 20 on the design's board)", async ({ page }) => {
    for (const [width, height] of [[1440, 900], [390, 844]] as const) {
      await openCards(page, width, height, [{ ...cards()[2]!, cols: 33, rows: 20, note: "33 by 20, as on the design's board" }]);
      await page.screenshot({ path: `${SCREENS}/portrait-large-${width}.png`, fullPage: true });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    }
  });
});

test.describe("cost", () => {
  test("a portrait takes well under 1 ms in the browser, also at 4x CPU slowdown", async ({ page }, info) => {
    await openCards(page, 1440, 900, []);
    const normal = await page.evaluate(() => ({ small: window.F4.bench(21, 11, 2000), large: window.F4.bench(33, 20, 2000) }));
    const client = await page.context().newCDPSession(page);
    await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const slow = await page.evaluate(() => ({ small: window.F4.bench(21, 11, 2000), large: window.F4.bench(33, 20, 2000) }));
    await client.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    info.annotations.push({ type: "ms per portrait", description: JSON.stringify({ normal, slow4x: slow }) });
    console.log(`F4 ms per portrait: ${JSON.stringify({ normal, slow4x: slow })}`);
    for (const v of [normal.small, normal.large, slow.small, slow.large]) expect(v).toBeLessThan(1);
  });

  test("the portrait adds under 4 kB of gzipped JavaScript to the app (Preact and the colour ramp are already in it)", async () => {
    const b = await bundle(here("size-entry.ts"), { iife: false, external: true });
    const js = gzipSync(b.js, { level: 9 }).length;
    const css = gzipSync(b.css, { level: 9 }).length;
    console.log(`F4 adds ${js} bytes gzip of JavaScript (${b.js.length} raw) and ${css} bytes gzip of CSS`);
    expect(js).toBeLessThan(4000);
  });
});
