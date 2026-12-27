// Study tier: PLUMBING
//
// The guide in a real browser: a card's story, sky, neighbours and sources; tonight's list for a
// chosen place; missions and the field guide that fill in as you go and are still there after a
// reload; and the game. The sums behind them are tested in `src/lib/guide`.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { sayWhatWasThere } from "../evidence";

sayWhatWasThere();
test.use({ timezoneId: "Asia/Karachi", permissions: ["clipboard-read", "clipboard-write"], contextOptions: { reducedMotion: "reduce" }, launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } });

// GitHub draws in software, where one page can take half a minute to settle, also while the page of the test before is being closed. Tests that need still longer say so.
test.describe.configure({ timeout: 120_000 });

async function open(page: Page, code: string, title: string): Promise<string[]> {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`/${code}`);
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible({ timeout: 40_000 });
  return errors;
}
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
/** Opens the lower half of the card, where the finer points and the guide's tabs are. */
const more = (page: Page) => page.getByRole("button", { name: "More about it" }).click();
const atlas = async (page: Page, part: string) => {
  await page.getByRole("button", { name: "Atlas" }).click({ timeout: 40_000 });
  await tab(page, part).click({ timeout: 20_000 });
};
const readable = async (page: Page, part: string): Promise<void> => {
  const { violations } = await new AxeBuilder({ page }).include(part).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
};

test("a card quotes its article, with a link to the very version that was read", async ({ page }) => {
  // Not a star: the sample stars have numbers of their own, so none of them has an article here.
  await open(page, "#body-Jupiter", "Jupiter");
  await more(page);
  await expect(page.locator(".space__card")).toContainText("fifth planet from the Sun", { timeout: 20_000 });
  await expect(page.locator('.space__card a[href*="oldid="]').first()).toHaveAttribute("href", /^https:\/\/en\.wikipedia\.org\/w\/index\.php\?.*oldid=\d+/);
});

test("a card says where to look for it, what is near it, and who measured it", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await open(page, "#star-586693", "Sirius");
  await more(page);
  await tab(page, "In your sky").click();
  await expect(page.locator(".space__card")).toContainText("It stands in the constellation Canis Major");
  await expect(page.locator(".space__card")).toContainText("Seen from Karachi");
  await tab(page, "Sources").click();
  await expect(page.getByRole("link", { name: /Hipparcos reduction/ })).toHaveAttribute("href", /^https:\/\/doi\.org\/10\./);
  await page.getByRole("button", { name: "Copy as BibTeX" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/@article\{[\s\S]*doi\s*=/);
  await readable(page, ".space__card");
  await tab(page, "Nearby").click();
  await page.locator(".space__card [role=tabpanel] ul button").first().click();
  await expect(page.getByRole("heading", { name: "Sirius", exact: true })).toHaveCount(0, { timeout: 20_000 });
  expect(errors).toEqual([]);
});

test("a nebula is found by its number, tells its story, and names its papers", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await open(page, "#body-Earth", "Earth");
  await more(page);
  await expect(tab(page, "Story")).toBeVisible({ timeout: 40_000 }); // the guide is here, and with it the names of nebulae
  const search = page.getByRole("combobox").first();
  await search.fill("M42");
  await page.getByRole("option", { name: /Orion Nebula/ }).first().click({ timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Orion Nebula", exact: true })).toBeVisible({ timeout: 20_000 });
  const card = page.locator(".space__card");
  await expect(card.getByRole("region", { name: "Did you know?" })).toContainText("Source: Wikipedia", { timeout: 20_000 });
  await more(page);
  await tab(page, "In your sky").click();
  await expect(card).toContainText("It stands in the constellation Orion");
  await expect(card).toContainText("with your own eyes");
  await tab(page, "Sources").click();
  await expect(card.getByRole("link", { name: /Parallax-based distances/ })).toHaveAttribute("href", "https://doi.org/10.1051/0004-6361/202452712");
  await readable(page, ".space__card");
  expect(errors).toEqual([]);
});

test("a famous star of another galaxy is found by its short name, tells its story, and names its paper", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await open(page, "#body-Earth", "Earth");
  await more(page);
  await expect(tab(page, "Story")).toBeVisible({ timeout: 40_000 });
  await page.getByRole("combobox").first().fill("S Dor");
  await page.getByRole("option", { name: /S Doradus/ }).first().click({ timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "S Doradus", exact: true })).toBeVisible({ timeout: 40_000 });
  await expect(page).toHaveURL(/#lmc-\d+$/);
  await more(page);
  const card = page.locator(".space__card");
  await expect(card).toContainText("It is in the Large Magellanic Cloud.");
  await tab(page, "Sources").click();
  await expect(card.getByRole("link", { name: /luminous blue variable R71/ })).toHaveAttribute("href", "https://doi.org/10.1051/0004-6361/201731829");
  await readable(page, ".space__card");
  expect(errors).toEqual([]);
});

test("a black hole that feeds has its story, its place in the sky and its own papers", async ({ page }) => {
  test.setTimeout(180_000);
  await open(page, "#mark-47", "Cygnus X-1");
  const card = page.locator(".space__card");
  await expect(card).toContainText("Stephen Hawking bet in 1975", { timeout: 20_000 });
  await expect(page.getByRole("status").filter({ hasText: "Mission done" })).toContainText("A hole at its meal", { timeout: 40_000 });
  await more(page);
  await tab(page, "In your sky").click();
  await expect(card).toContainText("It stands in the constellation Cygnus");
  await expect(card).toContainText("a small telescope shows the star it feeds on");
  await tab(page, "Nearby").click();
  await expect(card.getByRole("button", { name: /V404 Cygni/ })).toBeVisible();
  await tab(page, "Sources").click();
  await expect(card.getByRole("link", { name: /21–solar mass black hole/ })).toHaveAttribute("href", "https://doi.org/10.1126/science.abb3363");
  await expect(card).not.toContainText("Gaia DR4");
  await readable(page, ".space__card");
});

test("tonight's list goes by the place you choose, and remembers it", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, "#body-Earth", "Earth");
  await atlas(page, "Happening now");
  const box = page.locator("#tonight");
  await expect(box).toContainText(/Dark from \d\d:\d\d to \d\d:\d\d/, { timeout: 20_000 });
  await expect(box).toContainText("Seen from Karachi");
  await readable(page, "#atlas");
  await box.getByRole("region", { name: "Bright stars" }).getByRole("button").first().click();
  await expect(page.getByRole("heading", { name: "Earth", exact: true })).toHaveCount(0, { timeout: 20_000 });
});

test("a mission is done by going there, however you go, and stays done", async ({ page }) => {
  test.setTimeout(150_000);
  await open(page, "#star-1440825", "Proxima Centauri");
  await expect(page.getByRole("status").filter({ hasText: "Mission done" })).toContainText("The star next door", { timeout: 20_000 });
  await page.reload();
  await atlas(page, "Logbook");
  const book = page.locator("#atlas");
  await expect(book).toContainText("1 of 13 done", { timeout: 20_000 });
  await readable(page, "#atlas");
  // One slip must not empty it.
  await book.getByRole("button", { name: "Start again" }).click();
  await book.getByRole("button", { name: "Keep it" }).click();
  await expect(book).toContainText("1 of 13 done");
  await tab(page, "Field guide").click();
  await expect(book).toContainText("You have been to 1 of 30 kinds");
  await book.getByRole("button", { name: "Show me: Globular cluster" }).click();
  await expect(page.getByText("New in your field guide: Globular cluster.")).toBeVisible({ timeout: 40_000 });
});

test("the game asks, answers with the numbers and their source, and keeps the score", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, "#body-Earth", "Earth");
  await atlas(page, "Logbook");
  await tab(page, "Which one?").click();
  const game = page.locator("#atlas");
  const choices = game.locator(".guide__pair button");
  await expect(choices).toHaveCount(2, { timeout: 20_000 });
  await choices.first().click();
  await expect(game.getByText(/^(Right\.|No, it is)/).first()).toBeVisible();
  await expect(game.getByText("Source:")).toBeVisible();
  await expect(choices.first()).toContainText(/\d/);
  await game.getByRole("button", { name: "Next one" }).click();
  await expect(game.getByText("Both are known well enough to tell.")).toBeVisible();
});

test("a second chapter of the Atlas opens, with a few riddles and then all of them", async ({ page }) => {
  // Until 2026-12-27 the first chapter shut the Atlas's inside as it shut itself, and an empty panel was left.
  await page.goto("/#body-Earth");
  await page.getByRole("button", { name: "Atlas" }).click({ timeout: 40_000 });
  const chapter = page.locator(".chapter", { hasText: "Worlds of other suns" });
  await chapter.locator("summary").click({ timeout: 40_000 });
  await expect(chapter.locator("li")).toHaveCount(8);
  await chapter.getByRole("button", { name: /more to find/ }).click();
  expect(await chapter.locator("li").count()).toBeGreaterThan(20);
  await chapter.getByRole("button", { name: "Show fewer" }).click();
  await expect(chapter.locator("li")).toHaveCount(8);
});

test("the riddle of a black hole leads to its stars and then to the hole, and a quasar counts as a find", async ({ page }) => {
  // Until 2026-12-27 the trip ended in the fog of the galaxy's middle, with a line that said which button to press next.
  test.setTimeout(150_000);
  await page.goto("/#body-Earth");
  const atlas = page.getByRole("button", { name: "Atlas" });
  await atlas.click({ timeout: 40_000 });
  await page.locator(".chapter", { hasText: "What gives no light" }).locator("summary").click({ timeout: 40_000 });
  await page.getByRole("button", { name: /Its first picture was shown to the world/ }).click();
  const title = page.locator(".space__card h2");
  await expect(title).toHaveText("The stars round the black hole", { timeout: 40_000 });
  await page.getByRole("button", { name: "Go to its black hole" }).click();
  await expect(title).toHaveText("The black hole in the Milky Way", { timeout: 40_000 });
  await atlas.click();
  await page.locator(".chapter", { hasText: "Far galaxies that shine" }).locator("summary").click();
  await page.getByRole("button", { name: /It looks like a faint star/ }).click();
  await expect(title).toHaveText("3C 273", { timeout: 60_000 });
  await expect(page.locator(".space__find")).toContainText(/Your find number 3 of \d+ wonders/, { timeout: 20_000 }); // the Earth, where one began, is the first
});

test("everything fits a phone", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "#star-586693", "Sirius");
  for (const name of ["Next wonder", "Atlas", "Constellations"]) {
    const at = (await page.getByRole("button", { name, exact: true }).boundingBox())!;
    expect(at.x + at.width, `${name} is on the screen`).toBeLessThanOrEqual(382); // with room for letters that are a little wider elsewhere
  }
  for (const name of ["Wonders", "Journeys", "Happening now", "Logbook"]) {
    await atlas(page, name);
    const panel = page.locator("#atlas");
    await expect(panel.getByRole("tabpanel").first()).toBeVisible({ timeout: 20_000 });
    expect(await panel.evaluate((e) => e.scrollWidth <= e.clientWidth), `${name} has no sideways scroll`).toBe(true);
    await page.keyboard.press("Escape");
  }
});
