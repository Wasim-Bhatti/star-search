// Study tier: PLUMBING
//
// The outer universe in a real browser: every scale from the nearest star to the oldest light,
// the search, and choosing a cluster or a galaxy. The stars are the 50-star sample; everything
// beyond them is the real data the site ships.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openMap, settled, watch } from "../F2/helpers";

/** Turns the wheel, as a visitor does, until the view aims at this many light years. */
async function wheelTo(page: Page, reach: number): Promise<void> {
  const size = page.viewportSize()!;
  await page.mouse.move(size.width / 2, size.height / 2);
  let left = Math.log(reach / Number(await page.locator(".map").getAttribute("data-reach-ly"))) / 0.0015;
  while (Math.abs(left) > 0.5) {
    const tick = Math.max(-300, Math.min(300, left));
    await page.mouse.wheel(0, tick);
    left -= tick;
  }
  await page.waitForFunction((r) => Math.abs(Number(document.querySelector<HTMLElement>(".map")?.dataset.reachLy) / r - 1) < 0.02, reach, { timeout: 15_000 });
}
const layersDrawn = (page: Page, ids: string) => page.waitForFunction((s) => s.split(" ").every((id) => document.querySelector<HTMLElement>(".map")?.dataset.layers?.split(" ").includes(id)), ids, { timeout: 20_000 });

/** How much light there is in a square of the picture, 0 to 255 on average. */
async function light(page: Page, x: number, y: number, size: number): Promise<number> {
  const png = (await page.screenshot({ clip: { x, y, width: size, height: size } })).toString("base64");
  return page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const c = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
    c.drawImage(bitmap, 0, 0);
    const d = c.getImageData(0, 0, bitmap.width, bitmap.height).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += d[i];
    return sum / (d.length / 4);
  }, png);
}

const SCALES = [
  [100_000, "The Milky Way", "clusters globulars", "Centre of the Milky Way"],
  [20_000_000, "The galaxies near us", "galaxies", "Andromeda Galaxy"],
  [400_000_000 / 1.05, "Clusters of galaxies", "galaxies web", "Coma Cluster"],
  [1_500_000_000, "The cosmic web", "web", null],
  [48_000_000_000, "The edge of what we can see", "web web_far quasars", "The oldest light"],
] as const;

for (const width of [1440, 390]) {
  test(`every scale draws, says what it is and stays readable, at ${width} px`, async ({ page }) => {
    test.setTimeout(150_000);
    const w = await watch(page);
    await openMap(page, width, width === 1440 ? 900 : 844);
    for (const [reach, title, layers, landmark] of SCALES) {
      await wheelTo(page, reach);
      await layersDrawn(page, layers);
      await expect(page.locator(".scene__title")).toHaveText(title);
      if (landmark !== null) await expect(page.locator(".label:not(.is-off) .label__name", { hasText: landmark })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
      const labels = await page.locator(".label:not(.is-off)").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect));
      for (let i = 0; i < labels.length; i++)
        for (let j = i + 1; j < labels.length; j++) {
          const [a, b] = [labels[i], labels[j]];
          expect(a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom, "two names overlap").toBe(false);
        }
    }
    expect(w.consoleErrors).toEqual([]);
    expect(w.foreign).toEqual([]);
    expect(await w.violationsIn()).toEqual([]);
  });
}

test("no direction of the web is blank, and no circle of our own is drawn in it", async ({ page }) => {
  await openMap(page, 1440, 900);
  await wheelTo(page, 1_500_000_000);
  await layersDrawn(page, "web");
  await page.waitForTimeout(500);
  // Longitude 90 to 120 is to the left of us. DESI's first release has a hole there, and until
  // 2026-12-24 this test asked for it to be dark. SDSS had looked: it must not be.
  expect(await light(page, 560, 455, 40)).toBeGreaterThan(12);
  // Just inside and just outside 2.6 billion light years, where one file hands over to the next.
  await wheelTo(page, 4_000_000_000);
  await layersDrawn(page, "web_far");
  await page.waitForTimeout(500);
  const [inside, outside] = [await light(page, 885, 400, 24), await light(page, 965, 400, 24)];
  expect(outside).toBeGreaterThan(inside / 4);
});

test("a click on Andromeda opens its panel with its distance and its source", async ({ page }) => {
  const w = await watch(page);
  await openMap(page, 1440, 900);
  await page.getByRole("combobox").fill("andromeda gal");
  await expect(page.getByRole("option").first()).toContainText("Andromeda Galaxy");
  await page.keyboard.press("Enter");
  await expect(page.locator(".scene__title")).toHaveText("The galaxies near us", { timeout: 15_000 });
  await layersDrawn(page, "galaxies");
  await page.waitForFunction(() => document.querySelector<HTMLElement>(".map")?.dataset.state === "ready");
  await page.waitForTimeout(800);
  const label = (await page.locator(".label:not(.is-off)", { hasText: "Andromeda Galaxy" }).boundingBox())!;
  const left = await page.locator(".label:not(.is-off)", { hasText: "Andromeda Galaxy" }).evaluate((e) => e.classList.contains("label--left"));
  await page.mouse.click(left ? label.x + label.width + 8 : label.x - 8, label.y + 11);
  const panel = page.getByRole("complementary");
  await expect(panel).toContainText("light years");
  await expect(panel).toContainText("Cosmicflows-4");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  expect(w.consoleErrors).toEqual([]);
});

test("the search finds a star by name, by number and by a word, and says when it finds nothing", async ({ page }) => {
  await openMap(page, 1440, 900);
  const box = page.getByRole("combobox");
  for (const [typed, answer] of [["algol", "Algol"], ["HIP 32349", "Sirius"], ["hip70890", "Proxima Centauri"], ["barnards", "Barnard's Star"], ["pleiades", "Pleiades"], ["M31", "Messier 31"]] as const) {
    await box.fill(typed);
    await expect(page.getByRole("option").first(), typed).toContainText(answer, { timeout: 15_000 });
  }
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await box.fill("zzzzqq");
  await expect(page.locator(".answers__message")).toHaveText("Nothing here has that name.");
  await box.fill("algol");
  await page.keyboard.press("Enter");
  await expect(page.locator(".star-panel__title")).toHaveText("Algol");
});

test("without the outer universe's files the stars still work", async ({ page }) => {
  const w = await watch(page);
  await page.route("**/data/deep/**", (r) => r.abort());
  await openMap(page, 1440, 900);
  await page.getByRole("button", { name: "Travel outward" }).click();
  await settled(page, "120");
  expect(await page.locator(".label:not(.is-off)").count()).toBeGreaterThan(3);
  expect(w.consoleErrors.filter((e) => !e.includes("Failed to load resource"))).toEqual([]);
});
