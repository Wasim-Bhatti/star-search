// Study tier: PLUMBING
//
// The 3D page in a real browser: it draws, it can be steered by mouse, keyboard and buttons, the
// journeys run to their end, a bad address does no harm, and it fits a phone. Motion is off, so
// each flight is a jump and nothing here waits for an animation.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { sayWhatWasThere } from "../evidence";

test.use({ contextOptions: { reducedMotion: "reduce" }, launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } });

// GitHub draws in software, where one page can take half a minute to settle, also while the page of the test before is being closed. Tests that need still longer say so.
test.describe.configure({ timeout: 120_000 });

const HOME = "#scene-neighbours";
/** Opens the lower half of the card, where the finer points are. */
const more = (page: Page) => page.getByRole("button", { name: "More about it" }).click();
const line = (page: Page) => page.locator(".space__where");
async function open(page: Page, code = HOME): Promise<string[]> {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`/${code}`);
  await expect(line(page)).toContainText("You are", { timeout: 40_000 });
  return errors;
}

sayWhatWasThere();
test("a first visit begins at home, and the way to the edge starts with one press", async ({ page }) => {
  const errors = await open(page, "");
  await expect(page.getByRole("heading", { name: "This is home." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Next wonder" })).toHaveCount(0); // one thing is asked at a time
  await page.getByRole("button", { name: "Take me to the edge" }).click();
  await expect(page.getByRole("heading", { name: "From home to the edge" })).toBeVisible();
  await page.getByRole("button", { name: "Set off" }).click();
  await expect(page.getByText("Stop 1 of 8")).toBeVisible();
  await page.getByRole("button", { name: "Leave this journey" }).click();
  await expect(page.getByRole("heading", { name: "Earth", exact: true })).toBeVisible();
  await page.goto("/map"); // away and back
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Earth", exact: true })).toBeVisible({ timeout: 40_000 }); // greeted once
  expect(errors).toEqual([]);
});

test("the next wonder leads outward, and the rail shows how far one has come", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await open(page, "#body-Earth");
  const card = page.locator(".space__card h2");
  const here = page.locator(".rail__here");
  await expect(card).toHaveText("Earth");
  const height = (await here.boundingBox())!.y;
  for (let i = 0; i < 4; i++) {
    const before = (await card.textContent())!;
    await page.getByRole("button", { name: "Next wonder" }).click();
    await expect(card).not.toHaveText(before);
    await expect(page.locator(".space__card:not([data-flying]) .space__find")).toBeVisible({ timeout: 20_000 });
  }
  expect((await here.boundingBox())!.y, "the mark has gone up").toBeLessThan(height);
  expect(errors).toEqual([]);
});

test("draws the nearest stars, and every step of the scale", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await open(page);
  const rail = page.getByRole("navigation", { name: "How far from home" });
  await expect(page.getByRole("heading", { name: "The nearest stars" })).toBeVisible();
  for (const [button, heading, far] of [["Planets", "The Solar System", "times as far from the Sun"], ["Milky Way", "The Milky Way", "light years"], ["Galaxies", "Our nearest galaxies", "million"], ["Cosmic web", "The cosmic web", "billion"], ["Everything", "Everything we can see", "billion"]] as const) {
    await rail.getByRole("button", { name: button, exact: true }).click();
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await expect(rail.getByRole("button", { name: button, exact: true })).toHaveAttribute("aria-current", "location");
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
  await page.getByRole("button", { name: "See the sky from here" }).click();
  await expect(page.getByText("Each star is where you would see it from here")).toBeVisible();
  await page.getByRole("button", { name: "Step back" }).click();
  await expect(page.getByRole("button", { name: "See the sky from here" })).toBeVisible();
  await page.getByRole("button", { name: "Earth", exact: true }).click();
  // why 20 seconds: on GitHub the first picture of the Earth twice held the page for over five, once before its name came and once before its address.
  await expect(page.getByRole("heading", { name: "Earth" })).toBeVisible({ timeout: 20_000 });
  await expect(page).toHaveURL(/#body-Earth$/, { timeout: 20_000 });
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
    await page.getByRole("button", { name: "Atlas" }).click();
    await page.getByRole("tab", { name: "Journeys" }).click();
    await page.getByRole("dialog").getByRole("button", { name }).click();
    await expect(page.getByRole("heading", { name })).toBeVisible();
    await page.getByRole("button", { name: "Set off" }).click();
    for (let i = 1; i <= stops; i++) {
      await expect(page.getByText(`Stop ${i} of ${stops}`)).toBeVisible();
      if (i < stops) await page.getByRole("button", { name: "Next" }).click();
    }
    await page.getByRole("button", { name: "Finish" }).click();
    await expect(page.getByRole("heading", { name })).toBeVisible(); // the end has a page of its own
    await page.getByRole("button", { name: "Explore from here" }).click();
    await expect(page.locator(".space__card")).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("search finds a star, and Science opens its full record", async ({ page }) => {
  await open(page);
  const box = page.getByRole("combobox");
  await box.fill("Algol");
  await page.getByRole("option").first().click();
  await expect(page.getByRole("heading", { name: "Algol" })).toBeVisible();
  await more(page);
  await page.getByRole("button", { name: "All its numbers" }).click();
  await expect(page.locator(".star-panel table").first()).toBeVisible({ timeout: 20_000 }); // Algol's light runs behind it, at about one picture a second in software
  await expect(page.locator(".star-panel")).toContainText("light years");
});

test("somebody who types before the page has loaded still gets an answer", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("combobox").fill("Algol");
  await expect(page.getByRole("option").first()).toContainText("Algol", { timeout: 30_000 });
});

test("an answer in the search stays while more names arrive", async ({ page }) => {
  let release = (): void => undefined;
  const held = new Promise<void>((go) => (release = go));
  await page.route("**/data/guide/papers.json*", async (route) => { await held; await route.continue(); }); // the guide, and its nicknames, come late
  await page.goto("/");
  await page.getByRole("combobox").fill("Algol");
  const first = page.getByRole("option").first();
  await expect(first).toContainText("Algol", { timeout: 30_000 });
  await page.evaluate(() => {
    const list = document.querySelector(".answers__list")!;
    new MutationObserver(() => { if (list.children.length === 0) document.body.dataset.gone = "yes"; }).observe(list, { childList: true });
  });
  const more = page.waitForResponse("**/data/guide/names.json*");
  release();
  await more;
  await expect(first).toContainText("Algol");
  expect(await page.evaluate(() => document.body.dataset.gone)).toBeUndefined();
});

test("the measuring page waits for a press, and says that nothing is sent", async ({ page }) => {
  await page.goto("/#measure");
  const panel = page.getByRole("region", { name: "Measure this computer" });
  await expect(panel).toContainText("Nothing is sent.");
  await panel.getByRole("button", { name: "Measure" }).click();
  await expect(panel.getByRole("status")).toContainText("1 of 11: The Earth");
});

test("a made-up address opens at home", async ({ page }) => {
  const errors = await open(page, "#star-<script>alert(1)</script>-99");
  await expect(page.getByRole("heading", { name: "This is home." })).toBeVisible();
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
    const check = async (what: string) => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), what).toBe(true);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${what}: ${v.id}: ${v.nodes[0].html}`)).toEqual([]);
    };
    await open(page, "");
    await check("the welcome");
    await page.getByRole("button", { name: "Take me to the edge" }).click();
    await page.getByRole("button", { name: "Set off" }).click();
    await check("a journey");
    await page.getByRole("button", { name: "Leave this journey" }).click();
    await check("the card");
    await more(page);
    await check("the open card");
  });

test("every step of the rail is on a phone's screen and big enough for a thumb", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, "#scene-all");
  const steps = page.getByRole("navigation", { name: "How far from home" }).getByRole("button");
  await expect(steps).toHaveCount(8);
  for (const step of await steps.all()) {
    const at = (await step.boundingBox())!;
    expect(at.x).toBeGreaterThanOrEqual(0);
    expect(at.x + at.width).toBeLessThanOrEqual(360);
    expect(at.height).toBeGreaterThanOrEqual(44);
    expect(at.width).toBeGreaterThanOrEqual(40);
  }
  const chosen = steps.last();
  await expect(chosen).toHaveAttribute("aria-current", "location");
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
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Science view" }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".space__layers")).toContainText("1,220 km from the middle to its top");
  await page.getByRole("button", { name: "Close it" }).click();
  await expect(page.getByRole("heading", { name: "Earth", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("the deep field is flown through, and a galaxy in it can be picked", async ({ page }) => {
  const errors = await open(page, "#scene-deep");
  await expect(page.getByRole("heading", { name: "The deep field" })).toBeVisible();
  await expect(line(page)).toContainText("through the telescope");
  await page.waitForLoadState("networkidle");
  expect((await page.locator(".space__picture").screenshot()).length, "the picture is not blank").toBeGreaterThan(20_000);
  await page.locator(".space__picture").focus();
  for (let i = 0; i < 12; i++) await page.keyboard.press("+");
  await expect(line(page)).toContainText(/billion light years/);
  await page.keyboard.press("Enter");
  await expect(page.locator(".space__card h2")).toHaveText(/^Galaxy \d+$/);
  await more(page);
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
  await expect(page).toHaveURL(/\/#star-\d+$/, { timeout: 20_000 }); // the address follows the first picture there, which a machine without a graphics card draws in seconds
  const star = page.url().split("-").at(-1)!;
  await page.getByRole("button", { name: "Menu" }).click();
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
  const lost = page.getByRole("button", { name: "Lock on Mars again" }); // there only when the hold is lost
  await expect(page.locator(".space__card h2")).toHaveText("Mars");
  await expect(lost).toHaveCount(0);
  const start = await line(page).textContent();
  const wheel = async (times: number, by: number, x: number, y: number) => {
    await page.mouse.move(x, y);
    for (let i = 0; i < times; i++) await page.mouse.wheel(0, by);
    await page.waitForTimeout(150);
  };
  for (const [x, y] of [[450, 120], [1150, 520], [640, 400]]) await wheel(12, 90, x, y);
  await expect(line(page)).not.toHaveText(start!); // far out
  for (const [x, y] of [[900, 150], [430, 300], [1100, 500]]) await wheel(12, -90, x, y);
  await expect(lost).toHaveCount(0);
  await expect(page.locator(".space__card h2")).toHaveText("Mars");
  await expect(line(page)).toHaveText(start!);
  // Sliding the view lets go, and one press takes hold again.
  await page.mouse.move(700, 350);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(820, 420, { steps: 4 });
  await page.mouse.up({ button: "right" });
  await lost.click();
  await expect(lost).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the clock runs, stops, goes to any day and comes back to now", async ({ page }) => {
  const errors = await open(page, "#scene-solar");
  await page.getByRole("button", { name: /^Time:/ }).click();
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
    await page.getByRole("button", { name: /^Time:/ }).click();
    await expect(clock).toBeVisible();
    await expect(async () => {
      const [a, b] = [(await page.locator(".space__card").boundingBox())!, (await clock.boundingBox())!];
      const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
      expect(apart, `${width} wide: card ${JSON.stringify(a)}, clock ${JSON.stringify(b)}`).toBe(true);
      expect(b.x + b.width, `${width} wide: the clock is on the screen`).toBeLessThanOrEqual(width);
    }).toPass({ timeout: 20_000 }); // this is about places, not speed: GitHub's machine needs over 5 seconds for a first picture
  }
});
