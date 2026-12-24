// Study tier: PLUMBING
//
// The 3D page in a real browser: it draws, it can be steered by mouse, keyboard and buttons, the
// journeys run to their end, a bad address does no harm, and it fits a phone. Motion is off, so
// each flight is a jump and nothing here waits for an animation.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

test.use({ contextOptions: { reducedMotion: "reduce" }, launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } });

const line = (page: Page) => page.locator(".space__where");
async function open(page: Page, code = ""): Promise<string[]> {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`/space${code}`);
  await expect(line(page)).toContainText("You are", { timeout: 40_000 });
  return errors;
}

test("draws the nearest stars, and every step of the scale", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await open(page);
  await expect(page.getByRole("heading", { name: "The nearest stars" })).toBeVisible();
  for (const [button, heading, far] of [["Planets", "The Solar System", "times as far from the Sun"], ["Milky Way", "The Milky Way", "light years"], ["Galaxies", "Our nearest galaxies", "million"], ["Cosmic web", "The cosmic web", "billion"], ["Everything", "Everything we can see", "billion"]] as const) {
    await page.getByRole("button", { name: button, exact: true }).click();
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await expect(line(page)).toContainText(far);
    const shot = await page.locator(".space__picture").screenshot();
    expect(shot.length, `${button}: the picture is not blank`).toBeGreaterThan(20_000);
  }
  expect(errors).toEqual([]);
});

test("goes to a planet, looks at the sky from there, and steps back", async ({ page }) => {
  const errors = await open(page, "#body-Saturn");
  await expect(page.getByRole("heading", { name: "Saturn" })).toBeVisible();
  await page.getByRole("button", { name: "Look at the sky from here" }).click();
  await expect(page.getByText("Each star is where you would see it from here")).toBeVisible();
  await page.getByRole("button", { name: "Step back" }).click();
  await expect(page.getByRole("button", { name: "Look at the sky from here" })).toBeVisible();
  await page.getByRole("button", { name: "Home" }).click();
  await expect(page.getByRole("heading", { name: "Earth" })).toBeVisible();
  await expect(page).toHaveURL(/#body-Earth$/);
  expect(errors).toEqual([]);
});

test("the keyboard turns and zooms", async ({ page }) => {
  await open(page);
  await page.locator(".space__picture").focus();
  const before = await line(page).textContent();
  for (let i = 0; i < 5; i++) await page.keyboard.press("-");
  await expect(line(page)).not.toHaveText(before!);
  const first = await page.locator(".space__names").screenshot();
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => (await page.locator(".space__names").screenshot()).equals(first)).toBe(false);
});

test("every journey runs to its last stop", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = await open(page);
  for (const [name, stops] of [["From home to the edge", 8], ["The lives of stars", 5], ["Other people's skies", 4]] as const) {
    await page.getByRole("button", { name: "Journeys" }).click();
    await page.getByRole("button", { name }).click();
    for (let i = 1; i <= stops; i++) {
      await expect(page.getByText(`stop ${i} of ${stops}`)).toBeVisible();
      if (i < stops) await page.getByRole("button", { name: "Next" }).click();
    }
    await page.getByRole("button", { name: "Explore from here" }).click();
  }
  expect(errors).toEqual([]);
});

test("search finds a star, and Science opens its full record", async ({ page }) => {
  await open(page);
  const box = page.getByRole("combobox");
  await box.fill("Algol");
  await page.getByRole("option").first().click();
  await expect(page.getByRole("heading", { name: "Algol" })).toBeVisible();
  await page.getByRole("button", { name: "Science" }).click();
  await expect(page.locator(".star-panel table").first()).toBeVisible();
  await expect(page.locator(".star-panel")).toContainText("light years");
});

test("somebody who types before the page has loaded still gets an answer", async ({ page }) => {
  await page.goto("/space");
  await page.getByRole("combobox").fill("Algol");
  await expect(page.getByRole("option").first()).toContainText("Algol", { timeout: 30_000 });
});

test("a made-up address opens the ordinary view", async ({ page }) => {
  const errors = await open(page, "#star-<script>alert(1)</script>-99");
  await expect(page.getByRole("heading", { name: "The nearest stars" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a browser with no WebGL is told so and given the flat map", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/space");
  await expect(page.getByRole("alert")).toContainText("cannot draw the 3D view");
  await expect(page.getByRole("link", { name: "Open the flat map" })).toHaveAttribute("href", "/");
});

for (const [width, height] of [[1280, 800], [390, 844], [320, 640]] as const)
  test(`fits ${width} pixels and passes the accessibility check`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, "#sun");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  });
