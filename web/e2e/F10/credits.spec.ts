// Study tier: PLUMBING
//
// Browser tests for F10, the three text pages. Each at four widths: nothing scrolls sideways
// at 320, no policy violation, no console error, no request that leaves the site, headings in
// order, axe clean. On "About the data", every source named in `manifest.json` is in the list;
// with script off the plain facts are still there; if the manifest cannot be loaded the page says so.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { watch } from "../F2/helpers";

const manifest = JSON.parse(readFileSync(new URL("../../public/fixtures/map/stars/manifest.json", import.meta.url), "utf8")) as { sources: { name: string }[] };
const shots = process.env.SCREENSHOT_DIR ?? "test-results/F10-screens";
mkdirSync(shots, { recursive: true });

const WIDTHS = [1440, 768, 390, 320] as const;
const PAGES = [
  { path: "/how-it-works", h1: "How it works", slug: "how-it-works" },
  { path: "/about-the-data", h1: "About the data", slug: "about-the-data" },
  { path: "/how-accurate", h1: "How accurate is it?", slug: "how-accurate" },
] as const;
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

async function ready(page: Page, path: string) {
  await page.goto(path);
  if (path === "/about-the-data") await page.waitForSelector("#credits [data-state=ready]");
  if (path === "/how-accurate") await page.waitForSelector("#scores [data-state=ready]");
}

for (const p of PAGES) {
  for (const w of WIDTHS) {
    test(`${p.path} at ${w}: no sideways scroll, no violation, no foreign request, headings in order`, async ({ page }) => {
      const seen = await watch(page);
      await page.setViewportSize({ width: w, height: 900 });
      await ready(page, p.path);
      await expect(page.locator("h1")).toHaveText(p.h1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      expect(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth)).toBe(true);
      const levels = await page.$$eval("h1, h2, h3", (hs) => hs.map((h) => Number(h.tagName.slice(1))));
      expect(levels[0]).toBe(1);
      expect(levels.filter((l) => l === 1)).toHaveLength(1);
      levels.forEach((l, i) => i > 0 && expect(l - levels[i - 1]).toBeLessThanOrEqual(1));
      expect(await seen.violationsIn()).toEqual([]);
      expect(seen.consoleErrors).toEqual([]);
      expect(seen.consoleWarnings).toEqual([]);
      expect(seen.foreign).toEqual([]);
      if (w === 1440 || w === 390) await page.screenshot({ path: `${shots}/${p.slug}-${w}.png`, fullPage: true });
    });
  }
  for (const w of [1440, 390]) {
    test(`${p.path} at ${w}: axe finds nothing`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await ready(page, p.path);
      const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }
  test(`${p.path}: every link says where it goes and stays on the site or is https`, async ({ page }) => {
    await ready(page, p.path);
    const links = await page.$$eval("main a, header a", (as) => as.map((a) => ({ text: (a.textContent ?? "").trim(), href: (a as HTMLAnchorElement).href })));
    expect(links.length).toBeGreaterThan(0);
    for (const l of links) {
      expect(l.text.length).toBeGreaterThan(2);
      expect(l.text.toLowerCase()).not.toMatch(/^(here|click here|link|more)$/);
      expect(l.href).toMatch(/^(https:\/\/|http:\/\/127\.0\.0\.1:\d+\/)/);
    }
  });
}

for (const w of WIDTHS) {
  test(`about-the-data at ${w}: every source named in manifest.json is in the list`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await ready(page, "/about-the-data");
    const items = page.locator("#credits [data-source]");
    await expect(items).toHaveCount(manifest.sources.length);
    for (const s of manifest.sources) {
      const item = page.locator("#credits [data-source]").filter({ hasText: s.name });
      await expect(item.first()).toBeVisible();
      await expect(item.first()).toHaveAttribute("data-source", s.name);
    }
    await expect(page.locator("#credits")).toContainText("CC BY-SA 4.0");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test("about-the-data: the notice text is shown, with https links only", async ({ page }) => {
  await ready(page, "/about-the-data");
  await expect(page.locator("#credits [data-part=notice]")).toContainText("Mamajek");
  const hrefs = await page.$$eval("#credits a", (as) => as.map((a) => (a as HTMLAnchorElement).href));
  expect(hrefs.length).toBeGreaterThan(0);
  hrefs.forEach((h) => expect(h).toMatch(/^https:\/\//));
});

test("about-the-data: with script off, the plain facts and a plain sentence about the list are there", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
  const page = await ctx.newPage();
  await page.goto("/about-the-data");
  await expect(page.locator("main")).toContainText("Gaia Catalogue of Nearby Stars");
  await expect(page.locator("main")).toContainText("CC BY-NC 3.0 IGO");
  await expect(page.locator("main")).toContainText("TESS");
  await expect(page.locator("main")).toContainText("Lawrence Berkeley National Laboratory"); // DESI asks for these words
  await expect(page.locator("#credits")).toContainText("need JavaScript");
  await ctx.close();
});

test("how-it-works: with script off, the page reads in full and says what the site cannot tell you", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
  const page = await ctx.newPage();
  await page.goto("/how-it-works");
  await expect(page.locator("main")).toContainText("Find stars like this");
  await expect(page.locator("main")).toContainText("What it cannot tell you");
  await expect(page.locator("main")).toContainText("a place to start looking, not an answer");
  await ctx.close();
});

test("about-the-data: if the manifest cannot be loaded, the page says so in plain words", async ({ page }) => {
  await page.route("**/stars/manifest.json*", (r) => r.abort());
  await page.goto("/about-the-data");
  await expect(page.locator("#credits")).toContainText("could not be loaded");
  await expect(page.locator("main")).toContainText("Gaia Catalogue of Nearby Stars");
});

test("about-the-data: a damaged manifest is refused, not shown", async ({ page }) => {
  await page.route("**/stars/manifest.json*", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ product: "x", built_at: "never", sources: [{ name: "Invented source" }] }) }));
  await page.goto("/about-the-data");
  await expect(page.locator("#credits")).toContainText("could not be loaded");
  await expect(page.locator("main")).not.toContainText("Invented source");
});

test("how-accurate: every result is shown, the weakest one and the failures too", async ({ page }) => {
  const card = JSON.parse(readFileSync(new URL("../../public/data/scorecard.json", import.meta.url), "utf8")) as { checks: { question: string; answer: string }[] };
  await ready(page, "/how-accurate");
  await expect(page.locator(".scores li")).toHaveCount(card.checks.length);
  for (const c of card.checks) {
    await expect(page.getByRole("heading", { name: c.question })).toBeVisible();
    await expect(page.locator(".scores")).toContainText(c.answer);
  }
});

test("how-accurate: a damaged or missing result file is refused in plain words", async ({ page }) => {
  await page.route("**/data/scorecard.json", (r) => r.fulfill({ json: { format: "star-search-scorecard", version: 1, data_built: "2026-12-24", checks: [{ id: "x" }] } }));
  await page.goto("/how-accurate");
  await expect(page.locator("#scores [data-state=failed]")).toContainText("could not be loaded");
});
