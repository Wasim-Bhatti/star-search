// Study tier: PLUMBING
//
// Stars that change and clouds that glow: a link opens there, the picture is not dark, the light
// strip can be worked with the keyboard, and the cards say what is measured.
// The numbers in the addresses are those of the 50 sample stars, which these tests are served.
import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 900, height: 600 }, contextOptions: { reducedMotion: "reduce" }, launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } });

const open = async (page: Page, code: string, title: string): Promise<void> => {
  await page.goto(`/${code}`);
  await expect(page.locator(".space__where")).toContainText("You are", { timeout: 40_000 });
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible({ timeout: 20_000 });
  await page.waitForLoadState("networkidle");
};
const more = (page: Page) => page.getByRole("button", { name: "More about it" }).click();
const seen = async (page: Page): Promise<number> => (await page.screenshot({ clip: { x: 400, y: 120, width: 380, height: 300 } })).length;

test("Algol is two stars, and its light can be turned by hand", async ({ page }) => {
  test.setTimeout(240_000);
  await open(page, "#star-234034", "Algol");
  const strip = page.getByRole("region", { name: /light/i });
  await expect(strip).toContainText("Two stars, once round every 2.87 days", { timeout: 40_000 });
  await expect(strip).toContainText("one hides part of the other");
  await expect.poll(() => seen(page), { timeout: 60_000 }).toBeGreaterThan(25_000);
  const slider = strip.getByRole("slider");
  await slider.focus();
  await page.keyboard.press("Home");
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await expect.poll(() => slider.inputValue()).toBe("3");
  await strip.getByText("What is measured here?").click();
  await expect(strip).toContainText("Baron et al. 2012");
});

test("a double star stays a double star, in flight and with the card shut", async ({ browser }) => {
  // Until 2026-12-26 waking the pair began a flight, the flight hid the card, and the card put the pair to sleep: it blinked for ever.
  // Every other test here asks for calm, where nothing flies, so none of them saw it.
  test.setTimeout(240_000);
  const page = await (await browser.newContext({ reducedMotion: "no-preference", viewport: { width: 900, height: 600 } })).newPage();
  await open(page, "#star-234034", "Algol");
  const strip = page.getByRole("region", { name: /light/i });
  await expect(strip).toContainText("Two stars", { timeout: 60_000 });
  // The strip shows on arrival. Arriving again and again would take it away and bring it back.
  const gone = await strip.evaluate((el) => new Promise<boolean>((end) => {
    const see = new MutationObserver(() => { if (!el.isConnected) end(true); });
    see.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => end(false), 12_000);
  }));
  expect(gone).toBe(false);
});

test("a star with no known change has no strip", async ({ page }) => {
  await open(page, "#star-586693", "Sirius");
  await expect(page.getByText("What is measured here?")).toHaveCount(0);
});

test("a link to the Crab Nebula opens there, with its year and its sources", async ({ page }) => {
  test.setTimeout(240_000);
  await open(page, "#nebula-" + String(await crab(page)), "Crab Nebula");
  await more(page);
  await expect(page.getByText("People saw the star explode in the year 1054.")).toBeVisible();
  await expect(page.getByText(/From the Earth.s side you see its photograph/)).toBeVisible();
  await expect.poll(() => seen(page), { timeout: 60_000 }).toBeGreaterThan(20_000);
});
test("a black hole that feeds on a star shows both, and can be found by its second name", async ({ page }) => {
  test.setTimeout(240_000);
  await open(page, "#mark-47", "Cygnus X-1");
  await more(page);
  await expect(page.getByText("The star is hot and heavy and blows off a strong wind.")).toBeVisible();
  await expect.poll(() => seen(page), { timeout: 60_000 }).toBeGreaterThan(25_000);
  await page.getByRole("combobox").first().fill("V616 Mon");
  await page.getByRole("option", { name: /A0620-00/ }).first().click();
  await expect(page.getByRole("heading", { name: "A0620-00", exact: true })).toBeVisible({ timeout: 40_000 });
  await more(page);
  await expect(page.getByText("Gas spills over at its tip.")).toBeVisible();
  await page.getByRole("button", { name: "Go to its black hole" }).click();
  await expect(page.getByText("The hump over the dark middle is the far side of the disc.")).toBeVisible({ timeout: 20_000 });
});
const crab = async (page: Page): Promise<number> => {
  const { list } = (await (await page.request.get("/data/space/nebulae.json")).json()) as { list: { name: string }[] };
  return list.findIndex((c) => c.name === "Crab Nebula");
};
