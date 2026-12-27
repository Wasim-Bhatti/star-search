// Study tier: PLUMBING
//
// The far end of the map in a real browser: every point of light among the galaxies answers a tap, one can be
// flown to, zooming goes where the pointer is, a tap on nothing says so, and a number finds a far galaxy.
import { expect, test, type Page } from "@playwright/test";
import { sayWhatWasThere } from "../evidence";

sayWhatWasThere();
test.use({ contextOptions: { reducedMotion: "reduce" }, launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } });

const line = (page: Page) => page.locator(".space__where");
const card = (page: Page) => page.locator(".space__card h2");
async function open(page: Page, code: string): Promise<string[]> {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`/${code}`);
  await expect(line(page)).toContainText("You are", { timeout: 40_000 });
  return errors;
}
/** Places in the picture itself, with no name or button over them: the brightest single points, the brightest patches, or the darkest. */
async function places(page: Page, what: "points" | "patches" | "nothing"): Promise<{ x: number; y: number; light: number }[]> {
  const show = (v: string) => page.locator(".space__names").evaluate((e, to) => { (e as HTMLElement).style.visibility = to; }, v);
  await show("hidden");
  const png = (await page.screenshot()).toString("base64");
  await show("");
  return page.evaluate(async ({ b64, what }) => {
    const dark = what === "nothing";
    const step = what === "points" ? 1 : 12;
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "image/png" }));
    const [w, h] = [bitmap.width, bitmap.height];
    const c = new OffscreenCanvas(w, h).getContext("2d")!;
    c.drawImage(bitmap, 0, 0);
    const d = c.getImageData(0, 0, w, h).data;
    // In the widest view the quasars are blue-white before the brown map of the oldest light.
    const light = (x: number, y: number) => (what === "patches" ? 3 * d[4 * (y * w + x) + 2] : d[4 * (y * w + x)] + d[4 * (y * w + x) + 1] + d[4 * (y * w + x) + 2]);
    const found: { x: number; y: number; light: number }[] = [];
    for (let y = 80; y < h - 80; y += step) for (let x = 60; x < w - 60; x += step) {
      let [most, sum] = [0, 0];
      const r = { points: 2, patches: 8, nothing: 40 }[what];
      for (let j = -r; j <= r; j += dark ? 2 : 1) for (let i = -r; i <= r; i += dark ? 2 : 1) { most = Math.max(most, light(x + i, y + j)); sum += light(x + i, y + j); }
      const own = light(x, y);
      if (what === "patches" || (dark ? most < 30 : own === most && own > 240)) found.push({ x, y, light: dark ? -sum : what === "patches" ? sum : own });
    }
    const free = found.filter((p) => document.elementFromPoint(p.x, p.y)?.classList.contains("space__picture"));
    const apart: typeof free = [];
    for (const p of free.sort((a, b) => b.light - a.light)) if (apart.length < 6 && apart.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > 60)) apart.push(p);
    return apart;
  }, { b64: png, what });
}

for (const [code, scale, what] of [["#scene-web", "the web", "points"], ["#scene-all", "the widest view", "patches"]] as const) test(`every point of light in ${scale} answers a tap, and a second tap goes there`, async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await open(page, code);
  await page.waitForLoadState("networkidle");
  const name = (await card(page).textContent())!;
  for (let i = 0; i < 3; i++) {
    let at = { x: 0, y: 0, light: 0 };
    // why waited for: a file that has come is drawn a moment later, and until the quasars are there the brightest patch is one of the oldest light.
    await expect.poll(async () => (at = (await places(page, what))[i] ?? at).light, "a point to tap").toBeGreaterThan(what === "patches" ? 100_000 : 240);
    await page.mouse.click(at.x, at.y);
    await expect(card(page)).not.toHaveText(name);
    if (i < 2) await page.goto(`/${code}`).then(() => page.reload());
    if (i < 2) await expect(card(page)).toHaveText(name, { timeout: 40_000 });
    if (i < 2) await page.waitForLoadState("networkidle");
  }
  await page.getByRole("button", { name: "Fly there" }).click();
  await expect(line(page)).toContainText(/billion|million/);
  expect(errors).toEqual([]);
});

test("a tap on empty space says so", async ({ page }) => {
  const errors = await open(page, "#scene-all");
  await page.waitForLoadState("networkidle");
  const [at] = await places(page, "nothing");
  expect(at, "an empty place").toBeDefined();
  await page.mouse.click(at.x, at.y);
  await expect(line(page)).toContainText("Nothing we know of is there");
  await expect(line(page)).toContainText("You are", { timeout: 10_000 }); // and then goes back to where one is
  expect(errors).toEqual([]);
});

test("the wheel goes to the galaxy under the pointer, and not to the empty space beside it", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await open(page, "#scene-web");
  await page.waitForLoadState("networkidle");
  const [at] = await places(page, "points");
  await page.mouse.move(at.x, at.y);
  for (let i = 0; i < 60 && (await line(page).textContent())!.includes("The cosmic web") === false && (await card(page).textContent()) === "The cosmic web"; i++) await page.mouse.wheel(0, -300);
  await expect(card(page)).not.toHaveText("The cosmic web", { timeout: 20_000 }); // close by, the view locks on to it and the card is about it
  expect(errors).toEqual([]);
});

test("a far galaxy is found by its number in the PGC catalogue", async ({ page }) => {
  const errors = await open(page, "#scene-web");
  const box = page.getByRole("combobox");
  // PGC 14993 stood here until 2026-12-27, when it got its name, NGC 1572. This is about one without.
  await box.fill("PGC 14992");
  await expect(page.getByRole("option").first()).toContainText("PGC 14992", { timeout: 30_000 });
  await box.press("Enter");
  await expect(card(page)).toHaveText("PGC 14992");
  await expect(page).toHaveURL(/#pgc-14992$/);
  await box.fill("PGC 99999999");
  await expect(page.getByText("Nothing here has that name.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a link by number leads to its galaxy, under its name where it has one, and with every digit of a long number", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await open(page, "#pgc-12412");
  await expect(card(page)).toHaveText("NGC 1300", { timeout: 60_000 });
  await expect(page).toHaveURL(/#galaxies-\d+$/); // why waited for: the page writes the address a moment later, and would write over ours
  await page.goto("/#quaia-2119505646919139328-q720457111307"); await page.reload();
  await expect(card(page)).toHaveText("A quasar", { timeout: 60_000 });
  await expect(page).toHaveURL(/#quaia-2119505646919139328-q720457111307$/);
  expect(errors).toEqual([]);
});

test("a number that is not on our map gets an answer, and no endless wait", async ({ page }) => {
  const errors = await open(page, "#pgc-99999999");
  await expect(page.locator(".space__card")).toContainText("This number is not on our map", { timeout: 60_000 });
  expect(errors).toEqual([]);
});
