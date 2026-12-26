// Study tier: PLUMBING
//
// Helpers for F2's browser tests: watching the console and the security policy, opening the
// map, moving the camera by the buttons the visitor has, hiding the words so only the
// stars are left, and measuring where stars were really drawn by decoding a screenshot
// (no image library: the browser decodes the picture and does the sums).
import { expect, type Page } from "@playwright/test";
import { loadCatalogue, type Catalogue } from "../../src/lib/data";
import { fixtureSource } from "../../src/lib/data/testing";
import { Camera, layoutFor, MAX_REACH_LY, markFor, placeOnScreen, type Layout } from "../../src/lib/render";

export type Watch = { consoleErrors: string[]; consoleWarnings: string[]; foreign: string[]; violationsIn: () => Promise<string[]> };

/** Records console errors and warnings, requests that leave this site, and policy violations. */
export async function watch(page: Page): Promise<Watch> {
  const w: Watch = {
    consoleErrors: [],
    consoleWarnings: [],
    foreign: [],
    violationsIn: () => page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? []),
  };
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      (window as unknown as { __csp: string[] }).__csp ??= [];
      (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`);
    });
  });
  page.on("console", (m) => {
    if (m.type() === "error") w.consoleErrors.push(m.text());
    // The software graphics driver in this sandbox warns about read-backs in every picture it takes; not ours.
    else if (m.type() === "warning" && !m.text().includes("GPU stall due to ReadPixels")) w.consoleWarnings.push(m.text());
  });
  page.on("pageerror", (e) => w.consoleErrors.push(String(e)));
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.protocol !== "data:" && u.hostname !== "127.0.0.1") w.foreign.push(r.url());
  });
  return w;
}

/** The 50 fixture stars, loaded in Node the way the page loads them. */
let cached: { stars: Catalogue; names: readonly string[]; proper: readonly string[] } | null = null;
export async function fixtureStars() {
  if (cached === null) {
    const stars = await loadCatalogue(fixtureSource());
    const t = await stars.text();
    cached = { stars, names: t.name, proper: t.proper };
  }
  return cached;
}

/** Leaves only the stars on the map, for tests that measure where a single star was drawn. */
export async function starsOnly(page: Page): Promise<void> {
  await page.route("**/data/deep/deep.json*", (r) => r.fulfill({ body: "{}", contentType: "application/json" }));
}

export async function openMap(page: Page, width: number, height: number, path = "/map"): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto(path);
  await page.waitForSelector(".map[data-state=ready]");
  await settled(page, "12");
}

/** Waits until the map is at rest at this reach (as the map reports it, in light years). */
export async function settled(page: Page, reach: string): Promise<void> {
  await page.waitForFunction((r) => document.querySelector<HTMLElement>(".map")?.dataset.reachLy === r, reach, { timeout: 10_000 });
  // One more frame, so the labels and the picture have caught up.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

/** Presses Travel outward until the view reaches `reach` light years. */
export async function travelTo(page: Page, reach: number): Promise<void> {
  for (let i = 0; i < 6; i++) {
    const now = Number(await page.locator(".map").getAttribute("data-reach-ly"));
    if (Math.abs(now - reach) < 1e-6 * reach) break;
    await page.getByRole("button", { name: "Travel outward" }).click();
    const next = Math.min(now * 10, MAX_REACH_LY);
    await settled(page, String(next));
  }
  expect(Number(await page.locator(".map").getAttribute("data-reach-ly"))).toBeCloseTo(reach, 6);
}

const OVERLAY = ".map__svg, .map__words, .ladder, .scale-bar, .legend, .travel, .map__top-notes, .topbar, .bottombar";
export async function hideWords(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate(([sel, on]) => document.querySelectorAll(sel as string).forEach((e) => (on ? e.setAttribute("hidden", "") : e.removeAttribute("hidden"))), [OVERLAY, hidden] as const);
}

export type Probe = { x: number; y: number; r: number };
export type Measured = { total: number; cx: number; cy: number; peak: number; centre: number };

/**
 * Where light was really drawn: for each probe (a window of radius `r` round x, y), the
 * total brightness above the background, its centre of mass in CSS pixels, the brightest
 * pixel and the brightness of the pixel at the window's middle. The picture is a real screenshot.
 */
export async function measure(page: Page, probes: Probe[]): Promise<Measured[]> {
  const png = (await page.screenshot()).toString("base64");
  const decoder = await page.context().newPage();
  try {
    return await decoder.evaluate(
      async ([b64, ps]) => {
        const blob = await (await fetch(`data:image/png;base64,${b64 as string}`)).blob();
        const bmp = await createImageBitmap(blob);
        const c = new OffscreenCanvas(bmp.width, bmp.height);
        const ctx = c.getContext("2d");
        if (ctx === null) throw new Error("no 2d context");
        ctx.drawImage(bmp, 0, 0);
        const img = ctx.getImageData(0, 0, bmp.width, bmp.height);
        const lum = (x: number, y: number) => {
          if (x < 0 || y < 0 || x >= img.width || y >= img.height) return 0;
          const i = (y * img.width + x) * 4;
          return Math.max(0, Math.max(img.data[i], img.data[i + 1], img.data[i + 2]) - 14); // the sky is 12
        };
        return (ps as Probe[]).map((p) => {
          let total = 0, sx = 0, sy = 0, peak = 0;
          for (let y = Math.floor(p.y - p.r); y <= Math.ceil(p.y + p.r); y++)
            for (let x = Math.floor(p.x - p.r); x <= Math.ceil(p.x + p.r); x++) {
              const l = lum(x, y);
              total += l;
              sx += l * (x + 0.5);
              sy += l * (y + 0.5);
              if (l > peak) peak = l;
            }
          return { total, cx: total > 0 ? sx / total : NaN, cy: total > 0 ? sy / total : NaN, peak, centre: lum(Math.floor(p.x), Math.floor(p.y)) };
        });
      },
      [png, probes] as const,
    );
  } finally {
    await decoder.close();
  }
}

/** The camera and layout the page should be using, from the numbers the map reports. */
export async function pageCamera(page: Page): Promise<{ layout: Layout; pxPerLy: number; reach: number; width: number; height: number }> {
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  const reach = Number(await page.locator(".map").getAttribute("data-reach-ly"));
  const cam = new Camera({ width, height }, reach);
  return { layout: cam.layout, pxPerLy: cam.pxPerLy, reach, width, height };
}

export { layoutFor, markFor, placeOnScreen };
