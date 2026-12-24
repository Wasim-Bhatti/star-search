// Study tier: PLUMBING
//
// Browser tests for the filter, the download and links to a view, on the built site with the sample
// files. Run `npm run build` first.
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fixtureStars, openMap, watch } from "../F2/helpers";

const filterButton = (page: Page) => page.locator(".tool--words:not(.tool--quiet), .tool--icon").locator("visible=true").last();

for (const [width, height] of [[1440, 900], [390, 844], [320, 568]] as const) {
  test(`asks which stars fit, says how many and can be cleared, at ${width} px`, async ({ page }) => {
    const w = await watch(page);
    await openMap(page, width, height);
    await filterButton(page).click();
    await expect(page.getByRole("heading", { name: "Which stars?" })).toBeFocused();
    await expect(page.locator(".filter__count")).toContainText("All 50 stars");
    await page.locator('input[name="distance-to"]').fill("20");
    const { stars } = await fixtureStars();
    const want = [...stars.derived.distLy].filter((ly) => ly <= 20).length;
    await expect(page.locator(".filter__count")).toContainText(`${want} stars fit`);
    await expect(page).toHaveURL(/#distance=/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    const axe = await new AxeBuilder({ page }).include(".filter").analyze();
    expect(axe.violations.map((v) => v.id)).toEqual([]);
    await page.getByRole("button", { name: "Clear" }).click();
    await expect(page.locator(".filter__count")).toContainText("All 50 stars");
    await expect.poll(() => new URL(page.url()).hash).toBe("");
    await page.keyboard.press("Escape");
    await expect(page.locator(".filter")).toHaveCount(0);
    expect(w.consoleErrors).toEqual([]);
    expect(await w.violationsIn()).toEqual([]);
    expect(w.foreign).toEqual([]);
  });
}

test("stars that do not fit lose their names and cannot be chosen; the filter outlives its panel", async ({ page }) => {
  await openMap(page, 1440, 900);
  const names = page.locator(".label:not(.is-off) .label__name");
  await expect(names.filter({ hasText: "Sirius" })).toBeVisible();
  await filterButton(page).click();
  await page.locator('input[name="temperature-to"]').fill("4000");
  await expect(names.filter({ hasText: "Sirius" })).toHaveCount(0);
  await expect(names.filter({ hasText: "Proxima Centauri" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(names.filter({ hasText: "Sirius" })).toHaveCount(0);
  await expect(page.locator(".tool--words[aria-pressed=true]")).toHaveText(/^Filter: \d+ fit$/);
  await page.getByRole("button", { name: "Show all" }).click();
  await expect(names.filter({ hasText: "Sirius" })).toBeVisible();
});

test("the download holds the stars that fit, and says where the numbers came from", async ({ page }) => {
  await openMap(page, 1440, 900);
  await filterButton(page).click();
  await page.locator('input[name="distance-to"]').fill("10");
  await expect(page.locator(".filter__count")).toContainText("fit");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download these stars" }).click()]);
  const csv = readFileSync((await file.path())!, "utf8");
  expect(file.suggestedFilename()).toMatch(/^star-search-\d+-stars\.csv$/);
  expect(csv).toContain("distance up to 10 light years");
  expect(csv).toMatch(/Gaia DR3 \(ESA\/Gaia\/DPAC\)/);
  expect(csv).toContain("Proxima Centauri");
  expect(csv).not.toContain("Betelgeuse");
});

test("a link opens the same star, chart and filter; a broken one opens the plain map", async ({ page }) => {
  await openMap(page, 1440, 900);
  const { stars, proper } = await fixtureStars();
  await stars.loadColumns(["star_id"]);
  const vega = stars.column("star_id")[proper.indexOf("Vega")];
  await page.goto("about:blank");
  await page.goto(`/map#star=${vega}&view=colour&eye=1`);
  await expect(page.locator(".star-panel__title")).toHaveText("Vega");
  await expect(page.locator(".chart")).toHaveAttribute("data-kind", "colour");
  await expect(page.locator(".tool--words[aria-pressed=true]")).toContainText("fit");
  await page.goto("about:blank");
  await page.goto("/map#star=<img>&view=nowhere&distance=lots");
  await expect(page.locator(".map")).toHaveAttribute("data-state", "ready");
  await expect(page.locator(".frame")).toHaveAttribute("data-panel", "closed");
  await expect(page.locator(".tool--words[aria-pressed=true]")).toHaveCount(0);
});

test("after hovering the map, a click on a chart still opens the star drawn there", async ({ page }) => {
  // The picking grid was once kept from before the stars moved to their places on the chart.
  await openMap(page, 1440, 900);
  await page.mouse.move(700, 400);
  await page.mouse.move(720, 420);
  await page.getByRole("button", { name: "Colour and brightness" }).first().click();
  await expect(page.locator(".chart")).toHaveAttribute("data-moving", "false");
  const name = (await page.locator(".label:not(.is-off) .label__name", { hasText: "Vega" }).boundingBox())!;
  await page.mouse.move(name.x - 8, name.y + 8);
  await expect(page.locator(".hover-card__name")).toHaveText("Vega");
});
