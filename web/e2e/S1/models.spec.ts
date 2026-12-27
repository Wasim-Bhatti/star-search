// Study tier: PLUMBING
//
// What has no photograph sharp enough for a close look: a galaxy, a ball of stars and a black hole stay
// solid on the way in, and their cards say where each fact comes from. Until 2026-12-25 a galaxy
// went out to a black dot when you came near it, and a link to one opened somewhere else.
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { sayWhatWasThere } from "../evidence";

test.use({ viewport: { width: 900, height: 600 }, contextOptions: { reducedMotion: "reduce" }, launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } });

// GitHub draws in software, where one page can take half a minute to settle. Tests that need still longer say so.
test.describe.configure({ timeout: 120_000 });

// A shader that does not compile leaves a page that works and a layer that is not drawn. All tests here once passed with one.
const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
});
test.afterEach(() => expect(errors).toEqual([]));

const open = async (page: Page, code: string, title: string): Promise<void> => {
  await page.goto(`/${code}`);
  await expect(page.locator(".space__where")).toContainText("You are", { timeout: 40_000 });
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible({ timeout: 20_000 });
  await page.waitForLoadState("networkidle");
};
/** Opens the lower half of the card, where the finer points are. */
const more = (page: Page) => page.getByRole("button", { name: "More about it" }).click();
/** Bytes of a picture of the middle of the view, between the card and the rail: a black one takes about 1,000. */
const seen = async (page: Page): Promise<number> => (await page.screenshot({ clip: { x: 400, y: 120, width: 380, height: 300 } })).length;

sayWhatWasThere();
test("a link to a galaxy opens there, and it never goes black on the way in", async ({ page }) => {
  // One picture took over 20 seconds on GitHub, which draws in software. Slow is allowed here; dark is not.
  test.setTimeout(360_000);
  await open(page, "#galaxies-14178", "IC 5119");
  await more(page);
  await expect(page.getByText("It is about 290 million light years away")).toBeVisible();
  await expect(page).toHaveURL(/#galaxies-14178$/);
  for (const steps of [0, 6, 6, 8]) {
    await page.locator(".space__picture").focus();
    for (let i = 0; i < steps; i++) await page.keyboard.press("+");
    await expect.poll(() => seen(page), { timeout: 60_000 }).toBeGreaterThan(25_000);
  }
  await page.getByRole("button", { name: "Go to its black hole" }).click();
  await expect(page.getByRole("heading", { name: "The black hole in IC 5119" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("We have no measured weight for this one")).toBeVisible();
  await page.getByRole("button", { name: "Back out" }).click();
  await expect(page.getByRole("heading", { name: "IC 5119", exact: true })).toBeVisible({ timeout: 20_000 });
});

test("on the way from the Earth to a galaxy its title is never that of its black hole", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" }); // without motion there is no trip
  await open(page, "#body-Earth", "Earth");
  await page.evaluate(() => {
    const seen: string[] = ((window as never as { __titles: string[] }).__titles = []);
    const note = () => document.querySelectorAll("h2").forEach((h) => seen.push(h.textContent ?? ""));
    new MutationObserver(note).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  await page.getByRole("combobox").fill("NGC 1600");
  await page.getByRole("option").first().click();
  await expect(page.getByRole("button", { name: "Go to its black hole" })).toBeVisible({ timeout: 30_000 });
  const titles = await page.evaluate(() => [...new Set((window as never as { __titles: string[] }).__titles)]);
  expect(titles).toContain("NGC 1600");
  expect(titles.filter((t) => t.includes("black hole"))).toEqual([]);
});

test("a galaxy without a black hole offers none", async ({ page }) => {
  await open(page, "#mark-11", "Triangulum Galaxy");
  await expect(page.getByRole("button", { name: "Go to its black hole" })).toHaveCount(0);
});

test("a dwarf galaxy can be found by name, is called one, and gets no invented black hole", async ({ page }) => {
  await open(page, "#scene-group", "Our nearest galaxies");
  await page.getByRole("combobox").fill("draco dwarf");
  await page.getByRole("option", { name: /Draco Dwarf/ }).click();
  await expect(page.getByRole("heading", { name: "Draco Dwarf", exact: true })).toBeVisible({ timeout: 40_000 });
  await more(page);
  await expect(page.getByText("A dwarf galaxy: round, very faint and with few stars.")).toBeVisible();
  await expect(page.getByRole("button", { name: /black hole/ })).toHaveCount(0);
});

test("a wonder tells facts with their source, is counted once, and is remembered", async ({ page }) => {
  await open(page, "#mark-5", "Omega Centauri");
  const box = page.getByRole("region", { name: "Did you know?" });
  await expect(box).toContainText("Your find number 1 of");
  const first = await box.locator("p").first().textContent();
  await box.getByRole("button", { name: "Another fact" }).click();
  await expect(box.locator("p").first()).not.toHaveText(first!);
  await box.getByText("Source: Wikipedia").click();
  await expect(box.locator("blockquote")).toBeVisible();
  await expect(box.getByRole("link", { name: /^Read "Omega Centauri"/ })).toHaveAttribute("href", "https://en.wikipedia.org/wiki/Omega_Centauri");
  await page.reload();
  await expect(box).toContainText("Your find number 1 of", { timeout: 40_000 });
  await page.getByRole("button", { name: "Next wonder" }).click();
  await expect(page.getByRole("heading", { name: "Omega Centauri", exact: true })).toHaveCount(0, { timeout: 20_000 });
  await expect(box).toContainText("Your find number 2 of", { timeout: 20_000 });
});

test("a sleeping black hole has its star beside it, and can be found by name", async ({ page }) => {
  test.setTimeout(240_000);
  await open(page, "#mark-23", "Gaia BH1");
  await more(page);
  await expect(page.getByText("A star goes round it once in 6.1 months.")).toBeVisible();
  // Its star and their names are painted, not text; where the star stands is tested in `measured.test.ts`.
  await expect.poll(() => seen(page), { timeout: 60_000 }).toBeGreaterThan(25_000);
  await expect(page.getByRole("region", { name: "Did you know?" })).toContainText("Source: Wikipedia");
  await page.getByRole("button", { name: "Go to its black hole" }).click();
  await expect(page.getByText("You see it only by what it does to the stars behind it")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("combobox").first().fill("BH3");
  await page.getByRole("option", { name: /Gaia BH3/ }).first().click();
  await expect(page.getByRole("heading", { name: "Gaia BH3", exact: true })).toBeVisible({ timeout: 40_000 });
});

test("a cluster shows its measured weight, and says what is not measured", async ({ page }) => {
  await open(page, "#mark-5", "Omega Centauri");
  await more(page);
  await expect(page.getByText("Together its stars weigh about 4 million times as much as the Sun.")).toBeVisible();
  await expect(page.getByText("For its age we use 12 billion years")).toBeVisible();
});

test("a weighed black hole names who weighed it", async ({ page }) => {
  await open(page, "#galaxies-3029", "NGC 1600");
  await page.getByRole("button", { name: "Go to its black hole" }).click();
  await more(page);
  await expect(page.getByText("Its weight is measured (Thomas and others 2016)")).toBeVisible({ timeout: 20_000 });
});

test("a famous galaxy near us wears its own photograph when a link opens there", async ({ page }) => {
  // Until 2026-12-26 the photograph was asked for only from farther out than the Large Cloud, which then stood there in an invented shape.
  // Since 2026-12-27 it has a file of its own, and the sheet of older photographs, which nobody wears now, is left where it is.
  const asked: string[] = [];
  page.on("request", (r) => asked.push(new URL(r.url()).pathname));
  const picture = page.waitForResponse((r) => new URL(r.url()).pathname === "/data/space/photos/3395.webp", { timeout: 60_000 });
  await open(page, "#mark-8", "Large Magellanic Cloud");
  expect((await picture).ok()).toBe(true);
  expect(asked).not.toContain("/data/pictures/famous.webp");
});

test("who flies into a galaxy before the list of galaxies has come is not thrown back out by it", async ({ page }) => {
  // Until 2026-12-27 the list gave the landmark its row, and with it a new trip to where one had started from.
  let bring = () => {};
  const asked = new Promise<void>((r) => (bring = r));
  await page.route(/\/data\/space\/galaxies\.bin/, async (route) => { await asked; await route.continue(); });
  await page.goto("/#mark-10"); // not by `open`, which waits until no file is on its way
  await expect(page.getByRole("heading", { name: "Andromeda Galaxy", exact: true })).toBeVisible({ timeout: 40_000 });
  await page.locator(".space__picture").focus();
  for (let i = 0; i < 9; i++) await page.keyboard.press("+");
  await expect(page).toHaveURL(/#mark-10$/);
  bring();
  await expect(page).toHaveURL(/#galaxies-\d+$/, { timeout: 40_000 });
  await expect(page.locator(".space__card h2")).toHaveText("Andromeda Galaxy");
  await expect(page.getByText("In the Andromeda Galaxy.")).toBeVisible({ timeout: 20_000 });
});

test("inside another galaxy a star can be picked, and one flies from star to star", async ({ page }) => {
  // Until 2026-12-26 every click in there meant the whole galaxy, which filled the picture, and never one of its stars.
  test.setTimeout(240_000);
  await open(page, "#mark-10", "Andromeda Galaxy");
  const picture = page.locator(".space__picture");
  await picture.focus();
  for (let i = 0; i < 9; i++) await page.keyboard.press("+");
  // why wait: a tap ends a zoom that is still under way. On GitHub the first click came before the first step in, met a galaxy far behind, and left the view outside.
  await expect(page.getByText("In the Andromeda Galaxy.")).toBeVisible({ timeout: 20_000 });
  const flyThere = page.getByRole("button", { name: "Fly there" });
  const title = page.locator(".space__card h2");
  let last = page.url();
  for (let trip = 0; trip < 2; trip++) {
    let round = 0;
    await expect(async () => {
      // Between the stars of Andromeda a click can meet one of its small neighbours or a galaxy far behind it. That is right, and no star, so the next spot is tried, and in each round others,
      // (the title tells: the text of a small galaxy's card speaks of stars as well),
      // all between the card and the rail (400 to 760 across): farther right a click presses a step of the rail and leaves for the planets.
      const off = 23 * round++;
      const starPicked = async () => (await flyThere.isVisible()) && /star/i.test(await title.innerText());
      for (let i = 0; i < 12 && !(await starPicked()); i++) await page.mouse.click(430 + (i % 4) * 90 + (off % 40), 170 + Math.floor(i / 4) * 80 + (off % 80));
      await expect(flyThere).toBeVisible({ timeout: 3000 });
      await expect(title).toContainText(/star/i, { timeout: 100 });
    }).toPass({ timeout: 90_000 });
    await flyThere.click();
    await expect(flyThere).toBeHidden({ timeout: 20_000 });
    await expect.poll(() => page.url(), { timeout: 20_000 }).not.toBe(last); // Gaia's number comes a moment later
    await expect(page).toHaveURL(/#(m31|invented)-/);
    last = page.url();
    for (let i = 0; i < 3; i++) await page.keyboard.press("-");
  }
});

test("a galaxy offers places inside it, and each leads on to the next and back out", async ({ page }) => {
  await open(page, "#galaxies-9951", "Whirlpool Galaxy");
  const places = page.getByRole("region", { name: "Places to visit in the Whirlpool Galaxy" });
  // Real places come first, and say what is real there and what is not.
  await places.getByRole("button", { name: /SN 1994I/ }).click({ timeout: 20_000 });
  await expect(page.locator(".space__card h2")).toHaveText("SN 1994I", { timeout: 20_000 });
  await expect(page.getByText("This place is real. The star in front of you is imagined")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".space__card")).not.toContainText("Width"); // the star's, and it would read as the place's
  await places.getByRole("button", { name: /^All \d+ places/ }).click();
  await places.getByRole("button", { name: /in one of its arms/ }).click({ timeout: 20_000 });
  await expect(page.locator(".space__card")).toContainText("nobody has listed", { timeout: 20_000 });
  await expect(page).toHaveURL(/#invented-9951-/);
  await places.getByRole("button", { name: /dark gap/ }).click();
  await expect(places.getByRole("button", { name: /At the edge/ })).toBeVisible();
  await places.getByRole("button", { name: /The whole galaxy/ }).click();
  await expect(page).toHaveURL(/#galaxies-9951$/, { timeout: 20_000 });
});

test("a link to an invented star opens beside it, and its card says first that we made it up", async ({ page }) => {
  await open(page, "#invented-9951-8-67-8-m3", "An imagined star");
  await expect(page.locator(".space__card")).toContainText("nobody has listed");
  await more(page);
  await expect(page.getByText("This star is invented.")).toBeVisible();
  await expect(page.getByText(/from the middle of the Whirlpool Galaxy/)).toBeVisible();
  await expect(page).toHaveURL(/#invented-9951-8-67-8-m3$/);
  await expect.poll(() => seen(page), { timeout: 60_000 }).toBeGreaterThan(25_000);
});

test("a star with planets opens with its planets in the picture, and each answers a tap", async ({ page }) => {
  // Until 2026-12-26 the first view stood five widths off the star, inside the orbit of its nearest planet, so that people met a bare star.
  await page.setViewportSize({ width: 1000, height: 640 });
  // The names are painted on the picture, so the marks are tapped where they stand in it at this size.
  for (const [planet, x, y] of [["h", 831, 307], ["e", 670, 376]] as const) {
    await open(page, "#host-359", "Kepler-90");
    await page.mouse.click(x, y);
    await expect(page.getByRole("heading", { name: `Kepler-90 ${planet}`, exact: true })).toBeVisible({ timeout: 20_000 });
    await page.goto("about:blank");
  }
});

test("a galaxy shows its photograph in its own colours and with its arms", async ({ page }) => {
  // Until 2026-12-27 its orange middle came out nearly white and its arms as smoke: it was spread through a thick disc with a quarter of the pixels, and went through a film curve twice.
  await open(page, "#galaxies-13412", "NGC 6744");
  await page.locator(".space__names").evaluate((e) => { (e as HTMLElement).style.visibility = "hidden"; });
  const warmth = async (): Promise<number> => {
    const png = (await page.screenshot({ clip: { x: 440, y: 180, width: 300, height: 240 } })).toString("base64");
    return page.evaluate(async (b64) => {
      const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "image/png" }));
      const c = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
      c.drawImage(bitmap, 0, 0);
      const { data } = c.getImageData(0, 0, bitmap.width, bitmap.height);
      // The brightest hundredth of the picture: how much more red than blue it has.
      const bright = Array.from({ length: data.length / 4 }, (_, i) => [data[4 * i], data[4 * i + 2]]).sort((p, q) => q[0] - p[0]).slice(0, data.length / 400);
      return bright.reduce((sum, [r]) => sum + r, 0) / bright.reduce((sum, [, b]) => sum + b, 0);
    }, png);
  };
  await expect.poll(warmth, { timeout: 30_000 }).toBeGreaterThan(1.24); // 1.30 now and 1.17 before, white stars in front of it included
});

test("a star keeps its bright core where it changes from a point into a sun", async ({ page }) => {
  // Until 2026-12-27 the core was 17 pixels wide as a point and 4 as a sun, so every star shrank at once on the way in.
  test.setTimeout(120_000);
  await open(page, "#star-586693", "Sirius");
  await page.locator(".space__names").evaluate((e) => { (e as HTMLElement).style.visibility = "hidden"; });
  const core = async (): Promise<number> => {
    const png = (await page.screenshot({ clip: { x: 400, y: 100, width: 380, height: 400 } })).toString("base64");
    return page.evaluate(async (b64) => {
      const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "image/png" }));
      const c = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
      c.drawImage(bitmap, 0, 0);
      const { data } = c.getImageData(0, 0, bitmap.width, bitmap.height);
      let white = 0;
      for (let i = 0; i < data.length; i += 4) if (Math.min(data[i], data[i + 1], data[i + 2]) > 225) white++;
      return white;
    }, png);
  };
  await page.mouse.move(590, 300);
  const sizes: number[] = [];
  for (let i = 0; i < 44; i++) {
    await page.mouse.wheel(0, 240);
    await page.waitForTimeout(180);
    sizes.push(await core());
  }
  // Close by one sees the star's own disc, with its colour. From there on out its middle is white all the way.
  expect(Math.min(...sizes.slice(3)), sizes.join(" ")).toBeGreaterThan(150);
});

test("the sky behind a star with planets sinks into the dark by degrees on the way in", async ({ page }) => {
  // Until 2026-12-27 it lost 40% of its light in one step, where the star's disc grew wider than a few pixels.
  await open(page, "#host-359", "Kepler-90");
  await page.locator(".space__names").evaluate((e) => { (e as HTMLElement).style.visibility = "hidden"; });
  const sky = async (): Promise<number> => {
    const png = (await page.screenshot({ clip: { x: 400, y: 70, width: 400, height: 90 } })).toString("base64");
    return page.evaluate(async (b64) => {
      const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "image/png" }));
      const c = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
      c.drawImage(bitmap, 0, 0);
      return c.getImageData(0, 0, bitmap.width, bitmap.height).data.reduce((sum, x, i) => sum + (i % 4 === 3 ? 0 : x), 0);
    }, png);
  };
  await page.mouse.move(590, 300);
  const light = [await sky()];
  for (let i = 0; i < 14; i++) {
    await page.mouse.wheel(0, -120);
    await page.waitForTimeout(250);
    light.push(await sky());
  }
  const least = Math.min(...light.slice(1).map((now, i) => now / light[i]));
  expect(least, light.map((x) => Math.round(x / 1000)).join(" ")).toBeGreaterThan(0.75);
});

test("a pair in another galaxy opens as two stars, and a star with a black hole opens at the hole", async ({ page }) => {
  // Until 2026-12-27 both stood there as one single star with a guessed width.
  await open(page, "#lmc-4657678216202797440", "VFTS 352");
  await expect(page.getByText("Two stars that touch, once round every 27 hours")).toBeVisible({ timeout: 30_000 });
  await page.goto("about:blank");
  await open(page, "#lmc-4657637156283982336", "LMC X-1");
  await expect(page.getByText("A black hole that pulls gas from a star.")).toBeVisible({ timeout: 20_000 });
});

test("where a star exploded its rings stand, and the card says which part of them is drawn", async ({ page }) => {
  await open(page, "#lmc-sanduleak69202", "Sanduleak -69 202");
  await expect(page.getByText("Their sizes and tilts are measured, the knots in them are drawn by us.")).toBeVisible({ timeout: 20_000 });
  // Until 2026-12-27 the place was empty. The rings are red, and the stars and the haze behind them are not.
  await expect.poll(async () => {
    const shot = await page.locator("canvas").first().screenshot();
    return page.evaluate(async (bytes) => {
      const image = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
      const ink = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
      ink.drawImage(image, 0, 0);
      const { data } = ink.getImageData(Math.round(image.width * 0.42), 0, Math.round(image.width * 0.4), image.height);
      let red = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i] > 90 && data[i] > 1.5 * data[i + 2]) red++;
      return red;
    }, [...shot]);
  }, { timeout: 40_000 }).toBeGreaterThan(400);
});

test("on the way to our own black hole one stops among the stars that go round it, and the clock runs there", async ({ page }) => {
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: "no-preference" }); // without motion the clock stands still
  await open(page, "#mark-0", "Centre of the Milky Way");
  await page.getByRole("button", { name: "Go to its black hole" }).click();
  await expect(page.getByRole("heading", { name: "The stars round the black hole" })).toBeVisible({ timeout: 60_000 });
  // It starts in January 2010, when S2 begins its fall, and runs a year a second.
  await expect(page.getByRole("group", { name: "Time" }).locator("input[type=date]")).toHaveValue(/^20[1-4]\d-/);
  await page.getByRole("button", { name: "Go to its black hole" }).click();
  await expect(page.getByRole("heading", { name: "The black hole in the Milky Way" })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Back out" }).click();
  await expect(page.getByRole("heading", { name: "Centre of the Milky Way", exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("group", { name: "Time" })).toHaveCount(0);
});

test("a famous quasar says what is measured of its beam, and what of its picture is ours", async ({ page }) => {
  const [quasar] = (JSON.parse(readFileSync("public/data/space/famous-quasars.json", "utf8")) as { quasars: { name: string; listed: { list: string; number: string; way?: string }[] }[] }).quasars.filter((q) => q.name === "3C 273");
  const { list, number, way } = quasar.listed[0];
  await open(page, `#${list}-${number}-${way}`, "3C 273");
  await more(page);
  await expect(page.locator(".space__honest").first()).toContainText("Homan and others 2021", { timeout: 20_000 });
});

test("the Tarantula Nebula is a glowing cloud inside the Large Magellanic Cloud, and its places are one press apart", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, "#site-3395-0", "Tarantula Nebula"); // the link waits for the names of the galaxies and for their lists
  const card = page.locator(".space__card");
  await expect(card).toContainText("920 light years");
  // Hydrogen glows red. Without the cloud there are only blue-white stars here.
  await expect.poll(async () => {
    const png = (await page.screenshot({ clip: { x: 440, y: 120, width: 320, height: 300 } })).toString("base64");
    return page.evaluate(async (b64) => {
      const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "image/png" }));
      const c = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
      c.drawImage(bitmap, 0, 0);
      const { data } = c.getImageData(0, 0, bitmap.width, bitmap.height);
      let red = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i] > 60 && data[i] > 1.5 * data[i + 2]) red++;
      return red / (data.length / 4);
    }, png);
  }, { timeout: 60_000 }).toBeGreaterThan(0.05);
  await card.getByRole("button", { name: "R136" }).click();
  await expect(card.getByRole("heading", { level: 2 })).toHaveText("R136");
  await expect(card).toContainText("The crowded heart of the Tarantula");
});

test("the Ring Nebula wears its photograph: blue inside, orange round it, and its card says what is a guess", async ({ page }) => {
  const list = JSON.parse(readFileSync("public/data/space/nebulae.json", "utf8")) as { list: { name: string }[] };
  await open(page, `#nebula-${list.list.findIndex((c) => c.name === "Ring Nebula")}`, "Ring Nebula");
  // How much more red than blue there is among the lit pixels: in the reddest tenth and in the bluest.
  const range = async (): Promise<number> => {
    const png = (await page.screenshot({ clip: { x: 400, y: 100, width: 380, height: 400 } })).toString("base64");
    return page.evaluate(async (b64) => {
      const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "image/png" }));
      const c = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
      c.drawImage(bitmap, 0, 0);
      const { data } = c.getImageData(0, 0, bitmap.width, bitmap.height);
      const red = Array.from({ length: data.length / 4 }, (_, i) => [data[4 * i], data[4 * i + 2]]).filter(([r, b]) => r + b > 160).map(([r, b]) => r - b).sort((p, q) => p - q);
      return red.length < 2000 ? 0 : Math.min(-red[Math.floor(red.length * 0.1)], red[Math.floor(red.length * 0.9)]);
    }, png);
  };
  await expect.poll(range, { timeout: 40_000 }).toBeGreaterThan(40);
  await more(page);
  await expect(page.getByText("From the Earth's side you see its photograph")).toBeVisible();
});
