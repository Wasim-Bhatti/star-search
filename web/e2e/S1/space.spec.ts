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
  await page.goto(`/${code}`);
  await expect(line(page)).toContainText("You are", { timeout: 40_000 });
  return errors;
}

test("draws the nearest stars, and every step of the scale", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await open(page);
  await expect(page.getByRole("heading", { name: "The nearest stars" })).toBeVisible();
  for (const [button, heading, far] of [["Planets", "The Solar System", "times as far from the Sun"], ["Milky Way", "The Milky Way", "light years"], ["Galaxies", "Our nearest galaxies", "million"], ["Cosmic web", "The cosmic web", "billion"], ["Deep field", "The deep field", "through the telescope"], ["Everything", "Everything we can see", "billion"]] as const) {
    await page.getByRole("button", { name: button, exact: true }).click();
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await expect(line(page)).toContainText(far);
    await page.waitForLoadState("networkidle");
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
  // why 20 seconds: GitHub's machine draws in software, and one picture there can take longer than the usual five.
  await expect.poll(async () => (await page.locator(".space__names").screenshot()).equals(first), { timeout: 20_000 }).toBe(false);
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
  await page.goto("/");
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
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("cannot draw the 3D view");
  await expect(page.getByRole("link", { name: "Open the flat map" })).toHaveAttribute("href", "/map");
});

for (const [width, height] of [[1280, 800], [390, 844], [320, 640]] as const)
  test(`fits ${width} pixels and passes the accessibility check`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, "#sun");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  });

test("showing the last step on a phone slides the row of steps and not the page", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, "#scene-deep");
  const chosen = page.getByRole("button", { name: "Deep field" });
  await expect(chosen).toHaveAttribute("aria-pressed", "true");
  const box = (await chosen.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(360);
  expect((await page.locator(".space__top").boundingBox())!.x).toBe(0);
});

test("a tap picks a thing without going there, and a second goes", async ({ page }) => {
  const errors = await open(page);
  await page.locator(".space__picture").focus();
  await page.keyboard.press("Enter"); // picks what is nearest the middle

  await expect(page.getByRole("button", { name: "Fly there" })).toBeVisible();
  const name = await page.locator(".space__card h2").textContent();
  expect(name).not.toBe("The nearest stars");
  await expect(page).toHaveURL(/#scene-neighbours$/); // still here
  await page.getByRole("button", { name: "Fly there" }).click();
  await expect(page.getByRole("button", { name: "Fly there" })).toBeHidden();
  await expect(page.locator(".space__card h2")).toHaveText(name!);
  await expect(page).not.toHaveURL(/#scene-neighbours$/);
  expect(errors).toEqual([]);
});

test("a world opens to show its layers, and shuts", async ({ page }) => {
  const errors = await open(page, "#body-Earth");
  await page.getByRole("button", { name: "Look inside" }).click();
  await expect(page.getByRole("heading", { name: "Inside Earth" })).toBeVisible();
  await expect(page.locator(".space__layers li")).toHaveCount(5);
  await page.getByRole("button", { name: "Science" }).click();
  await expect(page.locator(".space__layers")).toContainText("1,220 km from the middle to its top");
  await page.getByRole("button", { name: "Close it" }).click();
  await expect(page.getByRole("heading", { name: "Earth", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("the deep field is flown through, and a galaxy in it can be picked", async ({ page }) => {
  const errors = await open(page, "#scene-deep");
  await expect(page.getByRole("heading", { name: "The deep field" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.locator(".space__picture").focus();
  for (let i = 0; i < 12; i++) await page.keyboard.press("+");
  await expect(line(page)).toContainText(/billion light years/);
  await page.keyboard.press("Enter");
  await expect(page.locator(".space__card h2")).toHaveText(/^Galaxy \d+$/);
  await expect(page.locator(".space__card")).toContainText("billion years ago");
  expect(errors).toEqual([]);
});

test("a visitor's own table opens in space, and nothing is sent", async ({ page }) => {
  await open(page);
  const sent: string[] = [];
  page.on("request", (r) => r.method() !== "GET" && sent.push(r.url()));
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Open your own table" }).click();
  await page.getByLabel("Choose a table").setInputFiles("src/lib/open/fixtures/stars.fits");
  await expect(page.getByText("3 of 5 rows are in the picture")).toBeVisible();
  await expect(page.getByText("2 are left out")).toBeVisible();
  await page.getByText("What the columns mean").click();
  expect((await new AxeBuilder({ page }).include("#own-table").analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  await page.getByLabel("Choose a table").setInputFiles({ name: "x.csv", mimeType: "text/csv", buffer: Buffer.from("not a table") });
  await expect(page.locator(".own__problem")).toContainText("does not look like a table");
  expect(sent).toEqual([]);
});

test("the star goes along between the 3D view and the flat map, and old links still work", async ({ page }) => {
  await open(page);
  await page.getByRole("combobox").fill("Algol");
  await page.getByRole("option").first().click();
  await expect(page).toHaveURL(/\/#star-\d+$/);
  const star = page.url().split("-").at(-1)!;
  await page.getByRole("link", { name: "See it in 2D" }).click();
  await expect(page).toHaveURL(new RegExp(`/map#.*star=${star}`));
  await expect(page.getByRole("heading", { name: "Algol" }).first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("link", { name: "See it in 3D" }).click();
  await expect(page).toHaveURL(new RegExp(`/#star-${star}$`));
  await page.goto("/how-it-works");
  await page.goto(`/#star=${star}`);
  await expect(page).toHaveURL(new RegExp(`/map#.*star=${star}`));
});

test("what is locked stays locked, wherever the pointer is while the wheel turns", async ({ page }) => {
  const errors = await open(page, "#body-Mars");
  const lock = page.locator(".space__aids");
  await expect(lock).toContainText("Locked on Mars");
  const start = await line(page).textContent();
  const wheel = async (times: number, by: number, x: number, y: number) => {
    await page.mouse.move(x, y);
    for (let i = 0; i < times; i++) await page.mouse.wheel(0, by);
    await page.waitForTimeout(150);
  };
  for (const [x, y] of [[450, 120], [1150, 520], [640, 400]]) await wheel(12, 90, x, y);
  await expect(line(page)).not.toHaveText(start!); // far out
  for (const [x, y] of [[900, 150], [430, 300], [1100, 500]]) await wheel(12, -90, x, y);
  await expect(lock).toContainText("Locked on Mars");
  await expect(page.locator(".space__card h2")).toHaveText("Mars");
  await expect(line(page)).toHaveText(start!);
  // Sliding the view lets go, and one press takes hold again.
  await page.mouse.move(700, 350);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(820, 420, { steps: 4 });
  await page.mouse.up({ button: "right" });
  await page.getByRole("button", { name: "Lock on Mars again" }).click();
  await expect(lock).toContainText("Locked on Mars");
  expect(errors).toEqual([]);
});

test("the clock runs, stops, goes to any day and comes back to now", async ({ page }) => {
  const errors = await open(page, "#scene-solar");
  const time = page.getByRole("group", { name: "Time" });
  const day = time.getByLabel("Day");
  const today = await day.inputValue();
  await time.getByRole("slider", { name: "Speed of time" }).focus();
  for (let i = 0; i < 7; i++) await page.keyboard.press("ArrowRight");
  await expect(time.getByRole("slider")).toHaveAttribute("aria-valuetext", "a year every second");
  await expect.poll(() => day.inputValue()).not.toBe(today);
  await time.getByRole("button", { name: "Stop time" }).click();
  await day.fill("1969-07-20");
  await expect(day).toHaveValue("1969-07-20");
  await time.getByRole("button", { name: "Now" }).click();
  await expect(day).toHaveValue(today);
  const { violations } = await new AxeBuilder({ page }).include("[aria-label=Time]").analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  expect(errors).toEqual([]);
});

test("the card and the clock never cover each other, whatever the width", async ({ page }) => {
  test.setTimeout(180_000); // eight pages are opened, each with its worlds and clouds
  for (const [width, height] of [[390, 844], [700, 900], [919, 768], [920, 768], [1024, 768], [1100, 768], [1280, 720], [1600, 900]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/map"); // away and back, so that each width is opened afresh
    await page.goto("/#body-Earth");
    const clock = page.getByRole("group", { name: "Time" });
    await expect(clock).toBeVisible();
    await expect(async () => {
      const [a, b] = [(await page.locator(".space__card").boundingBox())!, (await clock.boundingBox())!];
      const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
      expect(apart, `${width} wide: card ${JSON.stringify(a)}, clock ${JSON.stringify(b)}`).toBe(true);
      expect(b.x + b.width, `${width} wide: the clock is on the screen`).toBeLessThanOrEqual(width);
    }).toPass({ timeout: 20_000 }); // this is about places, not speed: GitHub's machine needs over 5 seconds for a first picture
  }
});
