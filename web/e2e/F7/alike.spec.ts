// Study tier: PLUMBING
//
// Browser tests for "Stars like this one" (F7), on the built site with the sample files: the ten are
// listed in the file's order, threads run to them on the map, one can be opened from the list, they
// can be seen on the chart, and a star with nothing to compare says so. Run `npm run build` first.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openMap, watch } from "../F2/helpers";

const LIKE = { name: "Find stars like this" };

async function open(page: Page, name: string): Promise<void> {
  const box = page.getByRole("combobox");
  if (!(await box.isVisible())) await page.getByRole("button", { name: "Find a star" }).click();
  await box.fill(name);
  await expect(page.getByRole("option").first()).toContainText(name);
  await box.press("Enter");
  await expect(page.locator(".star-panel__title")).toHaveText(name);
}

for (const [width, height] of [[1440, 900], [390, 844]] as const) {
  test(`lists the ten, draws threads to them and lets one be opened, at ${width} px`, async ({ page }) => {
    const w = await watch(page);
    await openMap(page, width, height);
    await open(page, "Algol");
    await page.getByRole("button", LIKE).click();
    const items = page.locator(".alike__star");
    await expect(items).toHaveCount(10);
    await expect(page.locator(".alike .tag")).toHaveText("Illustrative"); // the sample's matches are made up
    await expect(page.locator(".thread:not([hidden])").first()).toBeAttached();
    expect(await page.locator(".thread:not([hidden])").count()).toBeGreaterThanOrEqual(5);
    // Every thread ends inside the map, and one that leaves the screen carries a distance.
    const map = (await page.locator(".threads").boundingBox())!;
    for (const line of await page.locator(".thread:not([hidden])").all()) {
      const x = Number(await line.getAttribute("x2"));
      const y = Number(await line.getAttribute("y2"));
      expect(x >= 0 && x <= map.width && y >= 0 && y <= map.height).toBe(true);
    }
    // Both counted in the same moment: the map may still be settling, and then two questions get answers from two pictures.
    const [away, told] = await page.evaluate(() => [".thread--away", ".thread__far"].map((c) => document.querySelectorAll(`${c}:not([hidden])`).length));
    expect(away).toBe(told);
    const axe = await new AxeBuilder({ page }).include(".star-panel").analyze();
    expect(axe.violations.map((v) => v.id)).toEqual([]);
    const second = await items.nth(1).locator(".alike__name").textContent();
    await items.nth(1).click();
    await expect(page.locator(".star-panel__title")).toHaveText(second!);
    await expect(page.locator(".threads")).toHaveCount(0); // they were about the star before
    expect(w.consoleErrors).toEqual([]);
    expect(await w.violationsIn()).toEqual([]);
    expect(w.foreign).toEqual([]);
  });
}

test("the ten can be seen together in How light changes, and hidden again", async ({ page }) => {
  await openMap(page, 1440, 900);
  await open(page, "Algol");
  await page.getByRole("button", LIKE).click();
  await page.getByRole("button", { name: "See them in How light changes" }).click();
  await expect(page.locator(".chart")).toHaveAttribute("data-kind", "light");
  await expect(page.locator(".chart")).toHaveAttribute("data-moving", "false");
  await expect(page.locator(".threads")).toBeVisible();
  await page.getByRole("button", { name: "Hide them" }).click();
  await expect(page.locator(".threads")).toHaveCount(0);
  await expect(page.getByRole("button", LIKE)).toBeVisible();
});

test("a star whose light does not repeat says there is nothing to compare", async ({ page }) => {
  await openMap(page, 1440, 900);
  await open(page, "Vega");
  await page.getByRole("button", LIKE).click();
  await expect(page.locator(".star-panel__like")).toContainText("nothing to compare");
  await expect(page.locator(".thread")).toHaveCount(0);
});

test("if the list cannot be loaded, it says so and can be asked again", async ({ page }) => {
  await openMap(page, 1440, 900);
  await page.route("**/data/map/matches.json*", (r) => r.abort());
  await open(page, "Algol");
  await page.getByRole("button", LIKE).click();
  await expect(page.locator(".star-panel__like")).toContainText("could not be loaded");
  await page.unroute("**/data/map/matches.json*");
  await page.getByRole("button", LIKE).click();
  await expect(page.locator(".alike__star")).toHaveCount(10);
});
