// Study tier: PLUMBING
//
// What has no photograph sharp enough for a close look: a galaxy, a ball of stars and a black hole stay
// solid on the way in, and their cards say where each fact comes from. Until 2026-12-25 a galaxy
// went out to a black dot when you came near it, and a link to one opened somewhere else.
import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 900, height: 600 }, contextOptions: { reducedMotion: "reduce" }, launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } });

const open = async (page: Page, code: string, title: string): Promise<void> => {
  await page.goto(`/${code}`);
  await expect(page.locator(".space__where")).toContainText("You are", { timeout: 40_000 });
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible({ timeout: 20_000 });
  await page.waitForLoadState("networkidle");
};
/** Bytes of a picture of the right of the view, where no card lies: a black one takes about 1,000. */
const seen = async (page: Page): Promise<number> => (await page.screenshot({ clip: { x: 480, y: 120, width: 380, height: 300 } })).length;

test("a link to a galaxy opens there, and it never goes black on the way in", async ({ page }) => {
  test.setTimeout(150_000);
  await open(page, "#galaxies-14178", "IC 5119");
  await expect(page.getByText("It is about 290 million light years away")).toBeVisible();
  await expect(page).toHaveURL(/#galaxies-14178$/);
  for (const steps of [0, 6, 6, 8]) {
    await page.locator(".space__picture").focus();
    for (let i = 0; i < steps; i++) await page.keyboard.press("+");
    await expect.poll(() => seen(page), { timeout: 20_000 }).toBeGreaterThan(25_000);
  }
  await page.getByRole("button", { name: "Go to its black hole" }).click();
  await expect(page.getByRole("heading", { name: "The black hole in IC 5119" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("We have no measured weight for this one")).toBeVisible();
  await page.getByRole("button", { name: "Back out" }).click();
  await expect(page.getByRole("heading", { name: "IC 5119", exact: true })).toBeVisible({ timeout: 20_000 });
});

test("a galaxy without a black hole offers none", async ({ page }) => {
  await open(page, "#mark-11", "Triangulum Galaxy");
  await expect(page.getByRole("button", { name: "Go to its black hole" })).toHaveCount(0);
});

test("a wonder tells facts with their source, is counted once, and is remembered", async ({ page }) => {
  await open(page, "#mark-5", "Omega Centauri");
  const box = page.getByRole("region", { name: "Did you know?" });
  await expect(box).toContainText("You have found 1 of");
  const first = await box.locator("p").first().textContent();
  await box.getByRole("button", { name: "Another fact" }).click();
  await expect(box.locator("p").first()).not.toHaveText(first!);
  await box.getByText("Source: Wikipedia, Omega Centauri").click();
  await expect(box.locator("blockquote")).toBeVisible();
  await expect(box.getByRole("link", { name: "Read the article" })).toHaveAttribute("href", "https://en.wikipedia.org/wiki/Omega_Centauri");
  await page.reload();
  await expect(box).toContainText("You have found 1 of", { timeout: 40_000 });
  await box.getByRole("button", { name: "Next wonder" }).click();
  await expect(page.getByRole("heading", { name: "Omega Centauri", exact: true })).toHaveCount(0, { timeout: 20_000 });
  await expect(box).toContainText("You have found 2 of", { timeout: 20_000 });
});
