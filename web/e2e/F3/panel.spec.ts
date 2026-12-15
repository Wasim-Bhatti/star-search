// Study tier: PLUMBING
//
// Browser tests for picking and the star panel (F3), on the built site under its real security
// policy. Picking: the star under a click is the star the map drew there, at every rung of the
// zoom, and a click on empty sky opens nothing. The panel: opened at four widths for Algol (with its
// curve), for a star with no light curve, for a star of unknown distance and for Sirius; every figure
// row has a source cell; an estimated temperature is worded as an estimate; nothing invented is shown
// as measured; focus goes to the panel and comes back; the phone sheet can always be got out of the
// way; nothing leaves the page's own origin. Run `npm run build` first.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { DIST_UNKNOWN } from "../../src/lib/data";
import { fixtureStars, openMap, placeOnScreen, settled, travelTo, watch } from "../F2/helpers";
import { Camera } from "../../src/lib/render";

const SHOTS = process.env.SCREENSHOT_DIR ?? "test-results/F3-screens";
const WIDTHS: [number, number][] = [[1440, 900], [768, 1024], [390, 844], [320, 568]];
const PANEL = ".star-panel";

/** Where the page is drawing star `name` now, in the page's own pixels (the map starts at the page's top left). */
async function placeOf(page: Page, name: string): Promise<{ x: number; y: number; row: number }> {
  const { stars, names, proper } = await fixtureStars();
  let row = proper.indexOf(name);
  if (row < 0) row = names.indexOf(name);
  expect(row, `${name} is a fixture star`).toBeGreaterThanOrEqual(0);
  const box = await page.locator(".map").boundingBox();
  const reach = Number(await page.locator(".map").getAttribute("data-reach-ly"));
  if (box === null) throw new Error("no map");
  const cam = new Camera({ width: box.width, height: box.height }, reach);
  const p = { x: 0, y: 0 };
  placeOnScreen(stars.derived, row, cam.layout, cam.pxPerLy, p);
  return { x: box.x + p.x, y: box.y + p.y, row };
}

const frames = (page: Page, n = 3) => page.evaluate((k) => new Promise<void>((r) => { let i = 0; const f = () => (++i >= k ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);

async function choose(page: Page, name: string): Promise<void> {
  const p = await placeOf(page, name);
  await page.mouse.click(p.x, p.y);
  await expect(page.locator(PANEL)).toBeVisible();
  await expect(page.locator(`${PANEL} h2`)).toHaveText(name);
  await frames(page);
}

/** Brings the map out to `reach` light years (Algol is 90 light years away, outside the first view), then chooses `name`. */
async function chooseAt(page: Page, name: string, reach: number): Promise<void> {
  await travelTo(page, reach);
  await choose(page, name);
}

const rowOf = (page: Page, id: string) => page.locator(`${PANEL} tr[data-figure="${id}"]`);

test.describe("what the panel says", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("Algol: kind and distance, the curve with its source, a source on every row, and honest gaps", async ({ page }) => {
    const w = await watch(page);
    await openMap(page, 1440, 900);
    await chooseAt(page, "Algol", 120);
    await expect(page.locator(`${PANEL} .star-panel__kind`)).toHaveText("Variable star, 90 light years away");
    await expect(page.locator(`${PANEL} .lc__chart`)).toBeVisible();
    await expect(page.locator(`${PANEL} .lc__source`)).toContainText("TESS, sector 18");
    // Every row has a source in its own cell, never empty.
    const rows = await page.locator(`${PANEL} tbody tr`).evaluateAll((trs) => trs.map((tr) => ({ id: tr.getAttribute("data-figure"), source: tr.querySelector("[data-source]")?.textContent ?? "", label: tr.querySelector("th")?.textContent ?? "", value: tr.querySelector("td")?.textContent ?? "" })));
    expect(rows.length).toBeGreaterThanOrEqual(8);
    for (const r of rows) {
      expect(r.source.trim(), `${r.id} source`).not.toBe("");
      expect(r.label.trim()).not.toBe("");
      expect(r.value.trim()).not.toBe("");
    }
    // Algol's width and true brightness are not in the catalogue: the panel says so, and does not guess.
    await expect(rowOf(page, "width")).toContainText("not yet known");
    await expect(rowOf(page, "brightness")).toContainText("not yet known");
    await expect(rowOf(page, "distance")).toContainText("90 light years");
    await expect(rowOf(page, "distance").locator("[data-source]")).toHaveText("Hipparcos");
    await expect(rowOf(page, "temperature")).toContainText("about 12,400 K");
    await expect(rowOf(page, "variable")).toContainText("eclipsing pair of stars");
    await expect(rowOf(page, "dims")).toContainText("Illustrative");
    await expect(page.locator(`${PANEL} .tag`).first()).toBeVisible();
    // "Find stars like this" is shown, and says it is not ready; it does nothing.
    const like = page.getByRole("button", { name: "Find stars like this" });
    await expect(like).toHaveAttribute("aria-disabled", "true");
    await expect(page.locator(`${PANEL} .star-panel__like`)).toContainText("Not ready yet");
    const before = await page.locator(PANEL).innerText();
    await like.click({ force: true });
    await frames(page);
    expect(await page.locator(PANEL).innerText()).toBe(before);
    expect(w.consoleErrors).toEqual([]);
    expect(await w.violationsIn()).toEqual([]);
    expect(w.foreign).toEqual([]);
  });

  test("a star with no light curve says so, and offers no matching", async ({ page }) => {
    await openMap(page, 1440, 900);
    await travelTo(page, 120);
    await choose(page, "Gl 695C");
    await expect(page.locator(`${PANEL} .star-panel__nolc-title`)).toHaveText("No light curve yet");
    await expect(page.getByRole("button", { name: "Find stars like this" })).toHaveCount(0);
    await expect(page.locator(`${PANEL} .lc__chart`)).toHaveCount(0);
    await expect(rowOf(page, "dims")).toHaveCount(0);
    await expect(page.locator(`${PANEL} .star-panel__kind`)).toHaveText("Star, 27 light years away");
  });

  test("a star of unknown distance is picked on the outer ring and has no distance", async ({ page }) => {
    await openMap(page, 1440, 900);
    const { stars } = await fixtureStars();
    const p = await placeOf(page, "TYC 5836-573-2");
    expect(stars.derived.distClass[p.row]).toBe(DIST_UNKNOWN);
    const box = (await page.locator(".map").boundingBox())!;
    const reach = Number(await page.locator(".map").getAttribute("data-reach-ly"));
    const cam = new Camera({ width: box.width, height: box.height }, reach);
    expect(Math.hypot(p.x - cam.layout.cx, p.y - cam.layout.cy)).toBeCloseTo(cam.layout.outerRingPx, 3);
    await choose(page, "TYC 5836-573-2");
    await expect(page.locator(`${PANEL} .star-panel__kind`)).toHaveText("Star, distance not known");
    await expect(rowOf(page, "distance")).toContainText("not yet known");
    await expect(rowOf(page, "distance")).toContainText("direction only");
    await expect(rowOf(page, "distance")).not.toContainText("light years");
    await expect(rowOf(page, "magnitude-at-33")).toContainText("not yet known");
    await expect(rowOf(page, "temperature")).toContainText("about 3,900 K");
  });

  test("Sirius: a width, no true brightness, and a light curve that is not in the preview files", async ({ page }) => {
    await openMap(page, 1440, 900);
    await choose(page, "Sirius");
    await expect(rowOf(page, "width")).toContainText("about 1.6 times the Sun's width");
    await expect(rowOf(page, "brightness")).toContainText("not yet known");
    await expect(rowOf(page, "brightness").locator("[data-source]")).toHaveText("none yet");
    await expect(page.locator(`${PANEL} .star-panel__nolc`)).toContainText("not in the preview files yet");
    await expect(page.getByRole("button", { name: "Find stars like this" })).toBeVisible();
  });

  test("Proxima Centauri's stored zero is not shown as a brightness", async ({ page }) => {
    await openMap(page, 1440, 900);
    await choose(page, "Proxima Centauri");
    await expect(rowOf(page, "brightness")).toContainText("not yet known");
    await expect(page.locator(PANEL)).not.toContainText(/\b0 times/);
  });

  test("an estimated temperature is worded as an estimate, and a close pair carries its warning (Toliman)", async ({ page }) => {
    await openMap(page, 1440, 900);
    await choose(page, "Toliman");
    await expect(rowOf(page, "temperature")).toContainText("estimated from its spectral type");
    await expect(rowOf(page, "temperature").locator("[data-source]")).toHaveText("Spectral type");
    await expect(page.locator(`${PANEL} .star-panel__warning`)).toContainText("too small");
  });

  test("Betelgeuse: a rough distance is said to be rough, and its width and brightness are not yet known", async ({ page }) => {
    await openMap(page, 1440, 900);
    await travelTo(page, 120);
    await travelTo(page, 1200);
    await choose(page, "Betelgeuse");
    await expect(page.locator(`${PANEL} .star-panel__kind`)).toHaveText("Variable star, about 500 light years away (rough)");
    await expect(rowOf(page, "distance")).toContainText("Rough:");
    await expect(rowOf(page, "width")).toContainText("not yet known");
    await expect(rowOf(page, "brightness")).toContainText("not yet known");
  });

  test("a star with every figure shows them all (Omega Draconis)", async ({ page }) => {
    await openMap(page, 1440, 900);
    await travelTo(page, 120);
    await choose(page, "Ome Dra");
    await expect(rowOf(page, "width")).toContainText("about 1.8 times the Sun's width");
    await expect(rowOf(page, "brightness")).toContainText("about 5.4 times the Sun's light");
    await expect(rowOf(page, "temperature")).toContainText("about 6,390 K");
    await expect(rowOf(page, "magnitude-at-33")).toContainText("2.94, give or take 0.007");
    await expect(page.locator(`${PANEL} [data-status="unknown"]:not([data-figure="dims"])`)).toHaveCount(0);
  });

  test("the raw data opens and the copy holds every figure with its source", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openMap(page, 1440, 900);
    await choose(page, "Sirius");
    await page.getByText("Open the raw data").click();
    await expect(page.locator(`${PANEL} .star-panel__raw-box`)).toBeVisible();
    await expect(page.locator(`${PANEL} .star-panel__raw-box`)).toContainText('"dist_pc"');
    await page.getByRole("button", { name: "Copy as data, with sources" }).click();
    await expect(page.locator(`${PANEL} [role="status"]`)).toContainText("Copied");
    const copied = JSON.parse(await page.evaluate(() => navigator.clipboard.readText())) as { star: string; figures: { figure: string; value: string; source: string }[] };
    expect(copied.star).toBe("Sirius");
    expect(copied.figures.every((f) => f.source.length > 0)).toBe(true);
    expect(copied.figures.find((f) => f.figure === "True brightness")?.value).toBe("not yet known");
  });
});

test.describe("picking agrees with what the map draws", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  for (const reach of [12, 120, 1200]) {
    test(`at ${String(reach)} light years: a click on each isolated star opens that star, and a click on empty sky opens nothing`, async ({ page }) => {
      const w = await watch(page);
      await openMap(page, 1440, 900);
      await travelTo(page, reach);
      const { stars, names, proper } = await fixtureStars();
      const label = (i: number) => proper[i] || names[i];
      const box = (await page.locator(".map").boundingBox())!;
      const cam = new Camera({ width: box.width, height: box.height }, reach);
      const places = Array.from({ length: stars.rows }, (_, i) => {
        const p = { x: 0, y: 0 };
        placeOnScreen(stars.derived, i, cam.layout, cam.pxPerLy, p);
        return { i, ...p };
      });
      // Stars that are at least 50 px from every other star and well inside the map, and not under the top or bottom bar.
      const alone = places.filter((s) => s.x > 60 && s.x < 880 && s.y > 120 && s.y < 780 && places.every((o) => o.i === s.i || Math.hypot(o.x - s.x, o.y - s.y) > 50));
      expect(alone.length).toBeGreaterThan(reach === 12 ? 2 : 3);
      for (const s of alone.slice(0, 5)) {
        // Click 12 px off the star, inside the 22 px that count.
        await page.mouse.click(s.x + 8, s.y + 9);
        await expect(page.locator(`${PANEL} h2`)).toHaveText(label(s.i));
        await page.keyboard.press("Escape");
        await expect(page.locator(PANEL)).toBeHidden();
        await settled(page, String(reach));
        await frames(page, 5);
        // The map has gone back to its full width, so positions are as first worked out.
      }
      // Empty sky: a point at least 40 px from every star.
      let empty: { x: number; y: number } | null = null;
      for (let y = 140; y < 760 && empty === null; y += 25) for (let x = 80; x < 860; x += 25) if (places.every((o) => Math.hypot(o.x - x, o.y - y) > 40)) { empty = { x, y }; break; }
      expect(empty).not.toBeNull();
      await page.mouse.click(empty!.x, empty!.y);
      await frames(page, 4);
      await expect(page.locator(PANEL)).toBeHidden();
      expect(w.consoleErrors).toEqual([]);
      expect(await w.violationsIn()).toEqual([]);
    });
  }

  test("the star is the nearest one: between two stars 6 px apart, a click goes to the closer", async ({ page }) => {
    await openMap(page, 1440, 900);
    // Proxima Centauri and Toliman are about 6 px apart at 12 light years, and both are within 22 px of a click between them.
    const toliman = await placeOf(page, "Toliman");
    const proxima = await placeOf(page, "Proxima Centauri");
    expect(Math.hypot(toliman.x - proxima.x, toliman.y - proxima.y)).toBeLessThan(12);
    await page.mouse.click(toliman.x + (proxima.x - toliman.x) * 0.25, toliman.y + (proxima.y - toliman.y) * 0.25);
    await expect(page.locator(`${PANEL} h2`)).toHaveText("Toliman");
    await page.keyboard.press("Escape");
    await expect(page.locator(PANEL)).toBeHidden();
    await frames(page, 5);
    const t2 = await placeOf(page, "Toliman");
    const p2 = await placeOf(page, "Proxima Centauri");
    await page.mouse.click(t2.x + (p2.x - t2.x) * 0.75, t2.y + (p2.y - t2.y) * 0.75);
    await expect(page.locator(`${PANEL} h2`)).toHaveText("Proxima Centauri");
  });

  test("a chosen star keeps its ring through a zoom, and stays labelled", async ({ page }) => {
    await openMap(page, 1440, 900);
    await choose(page, "Sirius");
    await page.getByRole("button", { name: "Zoom out" }).click();
    await page.getByRole("button", { name: "Zoom out" }).click();
    await settled(page, "48");
    await frames(page, 15);
    const ring = await page.locator(".pick__ring--chosen").boundingBox();
    const at = await placeOf(page, "Sirius");
    expect(ring).not.toBeNull();
    expect(Math.abs(ring!.x + ring!.width / 2 - at.x)).toBeLessThan(1.5);
    expect(Math.abs(ring!.y + ring!.height / 2 - at.y)).toBeLessThan(1.5);
    await expect(page.locator(".label", { hasText: "Sirius" })).toBeVisible();
  });

  test("the map is still live beside the panel, and another click switches stars", async ({ page }) => {
    await openMap(page, 1440, 900);
    await choose(page, "Sirius");
    const before = Number(await page.locator(".map").getAttribute("data-reach-ly"));
    await page.getByRole("button", { name: "Zoom out" }).click();
    await settled(page, String(before * 2));
    const algol = await placeOf(page, "Vega");
    await page.mouse.click(algol.x, algol.y);
    await expect(page.locator(`${PANEL} h2`)).toHaveText("Vega");
    const box = await page.locator(".map").boundingBox();
    expect(box!.width).toBeCloseTo(1440 - 500, 0); // the panel is 500 px wide
  });

  test("a hover card follows the mouse on a wide screen", async ({ page }) => {
    await openMap(page, 1440, 900);
    const p = await placeOf(page, "Sirius");
    await page.mouse.move(p.x + 5, p.y + 5);
    await expect(page.locator(".hover-card")).toBeVisible();
    await expect(page.locator(".hover-card")).toContainText("Sirius");
    await expect(page.locator(".hover-card")).toContainText("light years away");
    await page.mouse.move(40, 450);
    await expect(page.locator(".hover-card")).toBeHidden();
  });
});

test.describe("the keyboard", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("reach the map, move from star to star, open one, close it, and be back on the map", async ({ page }) => {
    const w = await watch(page);
    await openMap(page, 1440, 900);
    await page.locator("#map").focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".pick__ring--cursor")).toBeVisible();
    await expect(page.locator(".pick [role=status]")).toContainText("Press Enter to open it"); // the names may take a moment
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowUp");
    const spoken = (await page.locator(".pick [role=status]").textContent())!;
    const name = spoken.split(".")[0];
    await page.keyboard.press("Enter");
    await expect(page.locator(PANEL)).toBeVisible();
    await expect(page.locator(`${PANEL} h2`)).toHaveText(name);
    expect(await page.evaluate(() => document.activeElement?.tagName === "H2" && document.activeElement.closest(".star-panel") !== null)).toBe(true);
    await page.keyboard.press("Escape");
    await expect(page.locator(PANEL)).toBeHidden();
    await expect.poll(() => page.evaluate(() => `${document.activeElement?.tagName ?? ""}#${document.activeElement?.id ?? ""}`)).toBe("MAIN#map");
    expect(w.consoleErrors).toEqual([]);
  });

  test("closing with the Close button returns focus to the control that had it", async ({ page }) => {
    await openMap(page, 1440, 900);
    const zoom = page.getByRole("button", { name: "Zoom in" });
    await zoom.focus();
    // Open by a click on the map (focus moves to the map's box by the click), then close.
    await choose(page, "Sirius");
    await page.getByRole("button", { name: "Close" }).click();
    await expect(page.locator(PANEL)).toBeHidden();
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe("map"); // focus is put back a frame after the panel goes
  });
});

for (const [w, h] of WIDTHS) {
  test.describe(`at ${String(w)} px`, () => {
    test.use({ viewport: { width: w, height: h } });

    test("opens Algol, a star with no light curve, a star of unknown distance and Sirius, within 100 ms, with nothing sideways", async ({ page }, info) => {
      const watcher = await watch(page);
      await openMap(page, w, h);
      // The panel's extra columns load in the background after the map starts; the 100 ms is counted from a click after that.
      await page.mouse.move(w / 2, h / 2); // the first touch of the map starts the panel's fetch
      await page.waitForSelector('.pick[data-loaded="true"]', { state: "attached" });
      await page.evaluate(() => {
        (window as unknown as { __t: number | null }).__t = null;
        document.addEventListener("click", (e) => {
          const t0 = e.timeStamp;
          const poll = () => {
            const a = document.querySelector<HTMLElement>(".star-panel");
            const name = a !== null && !a.hidden ? a.querySelector("h2")?.textContent : null;
            const lc = a?.querySelector("table") != null;
            if (name && name !== "One moment" && lc) (window as unknown as { __t: number }).__t = performance.now() - t0;
            else requestAnimationFrame(poll);
          };
          requestAnimationFrame(poll);
        }, { capture: true });
      });
      mkdirSync(join(SHOTS), { recursive: true });
      const stops: [string, number][] = [["Sirius", 12], ["TYC 5836-573-2", 12], ["Algol", 120], ["Gl 695C", 120]];
      for (const [name, reach] of stops) {
        if (await page.locator(PANEL).isVisible()) await page.getByRole("button", { name: "Close" }).click();
        await travelTo(page, reach);
        await settled(page, String(reach));
        await page.evaluate(() => ((window as unknown as { __t: number | null }).__t = null));
        const p = await placeOf(page, name);
        // At phone size part of the map can be under the sheet once it is open, so choose before it is.
        await page.mouse.click(p.x, p.y);
        await expect(page.locator(`${PANEL} h2`)).toHaveText(name);
        await page.waitForFunction(() => (window as unknown as { __t: number | null }).__t !== null);
        const t = await page.evaluate(() => (window as unknown as { __t: number }).__t);
        expect(t, `${name} painted within 100 ms of the click`).toBeLessThan(100);
        await frames(page, 6);
        for (const r of await page.locator(`${PANEL} tbody tr`).evaluateAll((trs) => trs.map((tr) => tr.querySelector("[data-source]")?.textContent?.trim() ?? ""))) expect(r).not.toBe("");
        // Nothing sideways: the page and the panel fit the width.
        const wide = await page.evaluate(() => ({ page: document.documentElement.scrollWidth - innerWidth, panel: (document.querySelector(".star-panel") as HTMLElement).scrollWidth - (document.querySelector(".star-panel") as HTMLElement).clientWidth }));
        expect(wide.page, `${name} page scrolls sideways`).toBeLessThanOrEqual(0);
        expect(wide.panel, `${name} panel scrolls sideways`).toBeLessThanOrEqual(0);
        await page.screenshot({ path: join(SHOTS, `${String(w)}-${name.replace(/[^A-Za-z0-9]+/g, "-")}.png`) });
        // Scroll the panel to its end and take the lower half too.
        await page.locator(PANEL).evaluate((el) => el.scrollTo(0, el.scrollHeight));
        await frames(page, 2);
        await page.screenshot({ path: join(SHOTS, `${String(w)}-${name.replace(/[^A-Za-z0-9]+/g, "-")}-end.png`) });
        await page.locator(PANEL).evaluate((el) => el.scrollTo(0, 0));
      }
      info.annotations.push({ type: "note", description: "painted within 100 ms at every stop" });
      expect(watcher.consoleErrors).toEqual([]);
      expect(watcher.foreign).toEqual([]);
      expect(await watcher.violationsIn()).toEqual([]);
    });

    test("axe finds nothing with the panel open", async ({ page }) => {
      await openMap(page, w, h);
      await chooseAt(page, "Algol", 120);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
      expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  });
}

test.describe("on a phone, the panel never leaves the star out of reach", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the sheet is half the screen, goes to full, and can be put down to a strip that shows the star", async ({ page }) => {
    await openMap(page, 390, 844);
    // Choose a star that the half-height sheet would cover: one below the middle of the screen.
    const { stars, proper, names } = await fixtureStars();
    let target = "";
    for (const reach of [12, 120, 1200]) {
      if (reach > 12) await travelTo(page, reach);
      const box = (await page.locator(".map").boundingBox())!;
      const cam = new Camera({ width: box.width, height: box.height }, reach);
      for (let i = 0; i < stars.rows && target === ""; i++) {
        const p = { x: 0, y: 0 };
        placeOnScreen(stars.derived, i, cam.layout, cam.pxPerLy, p);
        const crowded = Array.from({ length: stars.rows }, (_, k) => k).some((k) => {
          if (k === i) return false;
          const q = { x: 0, y: 0 };
          placeOnScreen(stars.derived, k, cam.layout, cam.pxPerLy, q);
          return Math.hypot(q.x - p.x, q.y - p.y) < 30;
        });
        if (!crowded && p.y > 560 && p.y < 700 && p.x > 40 && p.x < 350 && stars.derived.distClass[i] !== DIST_UNKNOWN) target = proper[i] || names[i];
      }
      if (target !== "") break;
    }
    expect(target, "a star that the half sheet covers").not.toBe("");
    await choose(page, target);
    const panel = page.locator(PANEL);
    const half = (await panel.boundingBox())!;
    expect(half.height).toBeLessThanOrEqual(844 * 0.5 + 1);
    expect(half.y + half.height).toBeCloseTo(844, 0);
    const ring = (await page.locator(".pick__ring--chosen").boundingBox())!;
    expect(ring.y + ring.height / 2, "the star is under the half sheet").toBeGreaterThan(half.y);
    // The way back: "See the map" lowers the sheet to a strip, and the star is in view again.
    await page.getByRole("button", { name: "See the map" }).click();
    await expect(panel).toHaveAttribute("data-size", "peek");
    await frames(page, 3);
    const strip = (await panel.boundingBox())!;
    expect(strip.height).toBeLessThan(150);
    const ring2 = (await page.locator(".pick__ring--chosen").boundingBox())!;
    expect(ring2.y + ring2.height / 2, "the star is above the strip").toBeLessThan(strip.y);
    await page.screenshot({ path: join(SHOTS, "390-peek.png") });
    // And back.
    await page.getByRole("button", { name: "Show the details" }).click();
    await expect(panel).toHaveAttribute("data-size", "half");
    // The grip goes to full height and back.
    await page.getByRole("button", { name: "Change the height of this panel" }).click();
    await expect(panel).toHaveAttribute("data-size", "full");
    await frames(page, 3);
    const full = (await panel.boundingBox())!;
    expect(full.height).toBeGreaterThan(844 * 0.8);
    expect(full.height).toBeLessThanOrEqual(844 * 0.92 + 1);
    await page.screenshot({ path: join(SHOTS, "390-full.png") });
    // Close gives the whole map back.
    await page.getByRole("button", { name: "Close" }).click();
    await expect(panel).toBeHidden();
  });

  test("the grip can be dragged", async ({ page }) => {
    await openMap(page, 390, 844);
    await choose(page, "Sirius");
    const grip = page.getByRole("button", { name: "Change the height of this panel" });
    const g = (await grip.boundingBox())!;
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await page.mouse.down();
    await page.mouse.move(g.x + g.width / 2, g.y - 200, { steps: 6 });
    await page.mouse.up();
    await expect(page.locator(PANEL)).toHaveAttribute("data-size", "full");
  });

  test("Tab stays inside the open sheet", async ({ page }) => {
    await openMap(page, 390, 844);
    await chooseAt(page, "Algol", 120);
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => document.activeElement?.closest(".star-panel") !== null), `Tab press ${String(i + 1)} is still in the sheet`).toBe(true);
    }
  });
});

test.describe("at 320 px", () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test("the portrait sits above the name, and each figure's label sits over its value", async ({ page }) => {
    await openMap(page, 320, 568);
    await chooseAt(page, "Algol", 120);
    await page.getByRole("button", { name: "Change the height of this panel" }).click();
    await expect(page.locator(PANEL)).toHaveAttribute("data-size", "full");
    const art = (await page.locator(`${PANEL} .portrait`).boundingBox())!;
    const title = (await page.locator(`${PANEL} h2`).boundingBox())!;
    expect(title.y, "the name is below the portrait").toBeGreaterThanOrEqual(art.y + art.height - 1);
    const label = (await rowOf(page, "temperature").locator("th").boundingBox())!;
    const value = (await rowOf(page, "temperature").locator("td").first().boundingBox())!;
    expect(value.y, "the value is below its label").toBeGreaterThanOrEqual(label.y + label.height - 1);
  });
});

test.describe("at 768 px", () => {
  test.use({ viewport: { width: 768, height: 1024 } });

  test("the portrait sits beside the name, in a half-height sheet", async ({ page }) => {
    await openMap(page, 768, 1024);
    await chooseAt(page, "Algol", 120);
    const art = (await page.locator(`${PANEL} .portrait`).boundingBox())!;
    const title = (await page.locator(`${PANEL} h2`).boundingBox())!;
    expect(title.x).toBeGreaterThanOrEqual(art.x + art.width - 1);
    const sheet = (await page.locator(PANEL).boundingBox())!;
    expect(sheet.height).toBeLessThanOrEqual(1024 * 0.5 + 1);
  });
});
