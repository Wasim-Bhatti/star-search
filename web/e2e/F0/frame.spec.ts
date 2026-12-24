// Study tier: PLUMBING
//
// Browser tests for the frame (F0): layout at four widths, the security policy, fonts,
// accessibility (axe), keyboard and the narrow-screen buttons. Runs against `dist/`.
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { findProblems } from "../../scripts/html-rules.mjs";

const WIDTHS = [1440, 768, 390, 320];
const SHOTS = process.env.SCREENSHOT_DIR ?? "test-results/F0-screens";
const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));
const headerValue = (key: string): string =>
  vercel.headers[0].headers.find((h: { key: string }) => h.key === key).value;

type Watch = { violations: string[]; consoleErrors: string[]; foreign: string[] };

/** Records CSP violations, console errors and any request that leaves this site. */
async function watch(page: Page): Promise<Watch> {
  const w: Watch = { violations: [], consoleErrors: [], foreign: [] };
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      (window as unknown as { __csp: string[] }).__csp ??= [];
      (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`);
    });
  });
  page.on("console", (m) => {
    if (m.type() === "error") w.consoleErrors.push(m.text());
  });
  page.on("pageerror", (e) => w.consoleErrors.push(String(e)));
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.protocol !== "data:" && u.hostname !== "127.0.0.1") w.foreign.push(r.url());
  });
  return w;
}

async function violations(page: Page, w: Watch) {
  const fromPage = await page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? []);
  return [...w.violations, ...fromPage];
}

for (const width of WIDTHS) {
  test.describe(`at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("draws the frame with no policy violation, no outside request, no sideways scroll", async ({ page }) => {
      const w = await watch(page);
      await page.goto("/map");
      await page.waitForSelector(".topbar");
      await page.evaluate(() => document.fonts.ready);
      expect(await violations(page, w)).toEqual([]);
      expect(w.consoleErrors).toEqual([]);
      expect(w.foreign).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      mkdirSync(SHOTS, { recursive: true });
      await page.screenshot({ path: join(SHOTS, `frame-${width}.png`) });
    });

    test("name, tag and buttons fit, and every control is at least 44 px", async ({ page }) => {
      await page.goto("/map");
      await expect(page.getByRole("heading", { name: "Star Search" })).toBeVisible();
      await expect(page.getByText("Illustrative", { exact: true })).toBeVisible();
      const boxes = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>(".topbar button, .topbar a, .topbar input")]
          .filter((e) => e.offsetParent !== null)
          .map((e) => ({ cls: e.className || e.tagName, h: e.getBoundingClientRect().height, w: e.getBoundingClientRect().width, r: e.getBoundingClientRect().right })),
      );
      expect(boxes.length).toBeGreaterThan(0);
      for (const b of boxes) {
        expect(b.h, b.cls).toBeGreaterThanOrEqual(43.5);
        expect(b.r, b.cls).toBeLessThanOrEqual(width);
      }
      // name and the buttons share one line
      const name = await page.locator(".name").boundingBox();
      const buttons = await page.locator(".topbar button:visible").all();
      for (const b of buttons) {
        const bb = (await b.boundingBox())!;
        expect(Math.abs(bb.y + bb.height / 2 - (name!.y + name!.height / 2))).toBeLessThan(6);
      }
    });

    test("has no accessibility violations (axe, WCAG 2.2 AA)", async ({ page }) => {
      await page.goto("/map");
      await page.waitForSelector(".topbar");
      const r = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
        .analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
    });
  });
}

test.describe("wide screen", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("search field is centred and the two links are text", async ({ page }) => {
    await page.goto("/map");
    const field = (await page.locator(".search__field").boundingBox())!;
    expect(Math.abs(field.x + field.width / 2 - 720)).toBeLessThan(2);
    await expect(page.getByRole("link", { name: "How it works" })).toBeVisible();
    await expect(page.getByRole("link", { name: "About the data" })).toBeVisible();
    await expect(page.locator(".search__open")).toBeHidden();
  });

  test("the panel is 500 px wide at the right and the map makes room", async ({ page }) => {
    await page.goto("/map");
    await page.evaluate(() => {
      // F3 will open a real panel; here the same classes are put in place by hand.
      const frame = document.querySelector(".frame")!;
      frame.setAttribute("data-panel", "open");
      frame.insertAdjacentHTML("beforeend", '<aside class="panel"><div class="panel__head"><h2 class="panel__title">Algol</h2></div></aside>');
    });
    const panel = (await page.locator(".panel").boundingBox())!;
    expect(panel.width).toBe(500);
    expect(panel.x + panel.width).toBe(1440);
    const stage = (await page.locator(".stage").boundingBox())!;
    expect(stage.width).toBe(940);
    await page.screenshot({ path: join(SHOTS, "frame-panel-1440.png") });
  });

  test("the pill and round buttons are at least 44 px high and the tab order starts at the search", async ({ page }) => {
    await page.goto("/map");
    await page.evaluate(() => {
      document.querySelector(".bottombar__start")!.innerHTML = '<button class="pill" type="button">Arranged Around us</button>';
      document.querySelector(".bottombar__end")!.innerHTML = '<button class="round" aria-label="Zoom in" type="button">+</button>';
    });
    for (const sel of [".pill:visible", ".bottombar .round:visible"]) {
      const boxes = await page.locator(sel).evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
      expect(boxes.length).toBeGreaterThan(0);
      for (const height of boxes) expect(height).toBeGreaterThanOrEqual(44);
    }
    await page.keyboard.press("Tab");
    await expect(page.locator(".search__input")).toBeFocused();
    const ring = await page.locator(".search__field").evaluate((e) => getComputedStyle(e).borderColor);
    expect(ring).toBe("rgb(227, 197, 138)"); // the accent shows focus
  });
});

test.describe("medium and narrow screens", () => {
  test("at 768 the search is a round button that opens the field, and the links stay as text", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto("/map");
    await expect(page.locator(".search__field")).toBeHidden();
    await expect(page.getByRole("link", { name: "How it works" })).toBeVisible();
    await page.getByRole("button", { name: "Find a star" }).click();
    await expect(page.locator(".search__field")).toBeVisible();
    await expect(page.locator(".search__input")).toBeFocused();
    const b = (await page.locator(".search__field").boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(768);
    await page.screenshot({ path: join(SHOTS, "frame-search-open-768.png") });
    await page.keyboard.press("Escape");
    await expect(page.locator(".search__field")).toBeHidden();
  });

  test("at 390 the links fold into a menu button", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/map");
    await expect(page.getByRole("link", { name: "How it works" })).toBeHidden();
    await page.getByRole("button", { name: "More about Star Search" }).click();
    await expect(page.getByRole("link", { name: "How it works" })).toBeVisible();
    await expect(page.getByRole("link", { name: "About the data" })).toBeVisible();
    await page.screenshot({ path: join(SHOTS, "frame-menu-open-390.png") });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("link", { name: "How it works" })).toBeHidden();
  });

  test("at 320 the tag sits under the name and the name and three buttons share a line", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/map");
    const name = (await page.locator(".name").boundingBox())!;
    const tag = (await page.locator(".tag").boundingBox())!;
    expect(tag.y).toBeGreaterThan(name.y + name.height - 2);
    const buttons = await page.locator(".topbar button:visible").all(); // search, filter, menu
    expect(buttons).toHaveLength(3);
    for (const b of buttons) expect((await b.boundingBox())!.y).toBeLessThan(name.y + name.height);
  });

  test("at 390 a panel is a bottom sheet, half the height at most", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/map");
    await page.evaluate(() => {
      document.querySelector(".frame")!.insertAdjacentHTML("beforeend", '<aside class="panel"><span class="panel__grip"></span><div class="panel__head"><h2 class="panel__title">Algol</h2></div><div class="panel__body"></div></aside>');
      (document.querySelector(".panel__body") as HTMLElement).style.height = "900px"; // set from script, which the policy allows
    });
    const p = (await page.locator(".panel").boundingBox())!;
    expect(p.width).toBe(390);
    expect(p.y + p.height).toBe(844);
    expect(p.height).toBeLessThanOrEqual(422);
    await page.screenshot({ path: join(SHOTS, "frame-sheet-390.png") });
  });
});

test.describe("policy, fonts and pages", () => {
  test("the server sends the headers from vercel.json", async ({ request }) => {
    const r = await request.get("/map");
    const h = r.headers();
    expect(h["content-security-policy"]).toBe(headerValue("Content-Security-Policy"));
    expect(h["content-security-policy"]).not.toContain("unsafe-inline");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["referrer-policy"]).toBe("no-referrer");
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  });

  test("the built pages have no inline script or style and load nothing from another site", () => {
    for (const p of ["index.html", "how-it-works/index.html", "about-the-data/index.html", "how-accurate/index.html"]) {
      expect(findProblems(readFileSync(join("dist", p), "utf8")), p).toEqual([]);
    }
  });

  test("Satoshi is preloaded and Newsreader is not; both load and apply", async ({ page }) => {
    const html = readFileSync("dist/index.html", "utf8");
    expect(html).toContain('href="/fonts/Satoshi-Variable.woff2"');
    expect(html).not.toContain("Newsreader");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/map");
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.fonts.check('16px "Satoshi"'))).toBe(true);
    expect(await page.evaluate(() => document.fonts.check('24px "Newsreader"'))).toBe(true);
  });

  for (const path of ["/how-it-works", "/about-the-data", "/how-accurate"]) {
    test(`${path} is a plain page with no violations`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      const w = await watch(page);
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await violations(page, w)).toEqual([]);
      expect(w.consoleErrors).toEqual([]);
      expect(w.foreign).toEqual([]);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa", "best-practice"]).analyze();
      expect(r.violations.map((v) => v.id)).toEqual([]);
    });
  }

  test("the links on the map page lead to the two pages", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/map");
    await page.getByRole("link", { name: "How it works" }).click();
    await expect(page).toHaveURL(/\/how-it-works$/);
    await page.goBack();
    await page.getByRole("link", { name: "About the data" }).click();
    await expect(page).toHaveURL(/\/about-the-data$/);
  });
});
