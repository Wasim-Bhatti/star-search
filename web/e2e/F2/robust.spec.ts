// Study tier: PLUMBING
//
// What the map does when things go wrong, under the real security policy and with the
// console watched: the graphics context is lost and comes back (forced with
// `WEBGL_lose_context`), WebGL2 is missing (the Canvas 2D still frame), the star files are
// damaged (the plain message, nothing drawn), and the names fail to load (the map still works).
import { expect, test } from "@playwright/test";
import { hideWords, measure, openMap, travelTo, watch } from "./helpers";

test.use({ viewport: { width: 1440, height: 900 } });

// Sirius at a reach of 12 light years in a 1440 x 900 map, worked by hand in map.spec.ts.
const SIRIUS = { x: 898.89, y: 615.49, r: 6 };

test("a lost graphics context is rebuilt and the map is drawn again", async ({ page }) => {
  const w = await watch(page);
  await openMap(page, 1440, 900);
  await hideWords(page, true);
  const [before] = await measure(page, [SIRIUS]);
  expect(before.total).toBeGreaterThan(300);
  await hideWords(page, false);

  // Lose it, as a phone does when it sleeps.
  await page.evaluate(() => {
    const gl = document.querySelector("canvas")!.getContext("webgl2")!;
    (window as unknown as { __lose: WEBGL_lose_context }).__lose = gl.getExtension("WEBGL_lose_context")!;
    (window as unknown as { __lose: WEBGL_lose_context }).__lose.loseContext();
  });
  await page.waitForFunction(() => document.querySelector<HTMLElement>(".map")?.dataset.context === "lost");
  // While it is lost the visitor can still press the buttons: nothing throws.
  await page.getByRole("button", { name: "Zoom out" }).click();
  await page.waitForTimeout(150);

  await page.evaluate(() => (window as unknown as { __lose: WEBGL_lose_context }).__lose.restoreContext());
  await page.waitForFunction(() => document.querySelector<HTMLElement>(".map")?.dataset.context === "ok");
  // The view moved on while the context was lost (zoom out by two: reach 24); wait for it, then compare.
  await page.waitForFunction(() => document.querySelector<HTMLElement>(".map")?.dataset.reachLy === "24", undefined, { timeout: 10_000 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await hideWords(page, true);
  // Reach 24: 340 / 24 = 14.1667 px per light year. Sirius: 720 + 6.3136 x 14.1667 = 809.44, 450 + 5.8407 x 14.1667 = 532.75.
  const [after] = await measure(page, [{ x: 809.44, y: 532.75, r: 6 }]);
  expect(after.total).toBeGreaterThan(300);
  expect(Math.abs(after.cx - 809.44)).toBeLessThan(0.75);
  expect(Math.abs(after.cy - 532.75)).toBeLessThan(0.75);
  expect(w.consoleErrors).toEqual([]);
  expect(await w.violationsIn()).toEqual([]);
});

test("a lost context that comes back at once, with nothing changed, draws the same picture", async ({ page }) => {
  const w = await watch(page);
  await openMap(page, 1440, 900);
  await hideWords(page, true);
  const [before] = await measure(page, [SIRIUS]);
  await page.evaluate(async () => {
    const ext = document.querySelector("canvas")!.getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
    ext.loseContext();
    await new Promise((r) => setTimeout(r, 50));
    ext.restoreContext();
  });
  await page.waitForFunction(() => document.querySelector<HTMLElement>(".map")?.dataset.context === "ok");
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(100);
  const [after] = await measure(page, [SIRIUS]);
  expect(after.total).toBeCloseTo(before.total, -1);
  expect(Math.abs(after.cx - before.cx)).toBeLessThan(0.05);
  expect(w.consoleErrors).toEqual([]);
});

test("without WebGL2 the map is a Canvas 2D still frame, in the same places, with no glide", async ({ page }) => {
  const w = await watch(page);
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (type === "webgl2" || type === "webgl" || type === "experimental-webgl") return null;
      return (original as (t: string, ...r: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  await openMap(page, 1440, 900);
  expect(await page.locator(".map").getAttribute("data-renderer")).toBe("canvas2d");
  await hideWords(page, true);
  const [at] = await measure(page, [SIRIUS]);
  expect(at.total).toBeGreaterThan(300);
  expect(Math.abs(at.cx - SIRIUS.x)).toBeLessThan(0.75);
  expect(Math.abs(at.cy - SIRIUS.y)).toBeLessThan(0.75);
  await hideWords(page, false);
  // Travel outward: one jump, no glide (the next rest is reached in a couple of frames).
  await page.getByRole("button", { name: "Travel outward" }).click();
  await page.waitForFunction(() => document.querySelector<HTMLElement>(".map")?.dataset.reachLy === "120", undefined, { timeout: 1500 });
  await travelTo(page, 1200);
  expect(await page.getByRole("img", { name: /Map of the stars/ }).count()).toBe(1);
  expect(w.consoleErrors).toEqual([]);
  expect(await w.violationsIn()).toEqual([]);
  expect(w.foreign).toEqual([]);
});

test("a damaged star file gives the plain message and draws nothing", async ({ page }) => {
  const w = await watch(page);
  const mag = Buffer.from(await (await page.request.get("/fixtures/map/stars/mag.bin")).body());
  await page.route("**/fixtures/map/stars/mag.bin", (r) => r.fulfill({ body: mag.subarray(0, mag.length - 4), contentType: "application/octet-stream" }));
  await page.goto("/");
  const alert = page.getByRole("alert");
  await expect(alert).toBeVisible();
  await expect(alert).toHaveText(/not drawing any stars/);
  expect(await alert.textContent()).toBe("The star files did not pass their safety checks, so the map is not drawing any stars. Please try again later.");
  // Nothing is drawn: no canvas, no rings, no labels, no zoom buttons, and the tag is still on.
  expect(await page.locator("canvas").count()).toBe(0);
  expect(await page.locator(".ring, .label, .ladder, .scale-bar, .travel").count()).toBe(0);
  await expect(page.getByRole("button", { name: "Zoom in" })).toHaveCount(0);
  await expect(page.getByText("Illustrative", { exact: true })).toBeVisible();
  expect(w.consoleErrors).toEqual([]);
  expect(await w.violationsIn()).toEqual([]);
});

test("a missing names file leaves the map working, without labels", async ({ page }) => {
  const w = await watch(page);
  await page.route("**/fixtures/map/stars/text.json", (r) => r.fulfill({ body: "{ not json", contentType: "application/json" }));
  await openMap(page, 1440, 900);
  await travelTo(page, 120);
  expect(await page.locator(".label:not(.is-off)").count()).toBe(0);
  await hideWords(page, true);
  const [m] = await measure(page, [{ x: 720 + 6.3136 * 2.8333, y: 450 + 5.8407 * 2.8333, r: 6 }]); // Sirius at reach 120
  expect(m.total).toBeGreaterThan(100);
  expect(w.consoleErrors).toEqual([]);
});

test("the window can be resized and the map follows", async ({ page }) => {
  const w = await watch(page);
  await openMap(page, 1440, 900);
  await page.setViewportSize({ width: 800, height: 700 });
  await page.waitForTimeout(300);
  // New layout: centre (400, 350), radius min((400 - 8) / 1.14, 350 - 110) = min(343.9, 240) = 240; 240 / 12 = 20 px per light year.
  await hideWords(page, true);
  const [m] = await measure(page, [{ x: 400 + 6.3136 * 20, y: 350 + 5.8407 * 20, r: 6 }]);
  expect(m.total).toBeGreaterThan(300);
  expect(Math.abs(m.cx - (400 + 6.3136 * 20))).toBeLessThan(0.75);
  expect(Math.abs(m.cy - (350 + 5.8407 * 20))).toBeLessThan(0.75);
  expect(w.consoleErrors).toEqual([]);
});
