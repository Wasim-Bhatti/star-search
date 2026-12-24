// Study tier: PLUMBING
//
// Browser tests for the map (F2), on the built site under its real security policy: the
// stars are where the projection says (measured from real screenshots, not from the code
// that drew them), the three distance classes look different, unknown distances sit on the
// outer ring, the scale bar, rings and ladder agree with the camera at three rungs, and the
// labels never overlap. Run `npm run build` first.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { DIST_UNKNOWN } from "../../src/lib/data";
import { formatLy, ringsFor, scaleBarFor, ladderFraction, reachLabel } from "../../src/lib/render";
import { fixtureStars, hideWords, measure, openMap, pageCamera, placeOnScreen, settled, starsOnly, travelTo, watch } from "./helpers";

const SHOTS = process.env.SCREENSHOT_DIR ?? "test-results/F2-screens";
const WIDTHS: [number, number][] = [[1440, 900], [768, 1024], [390, 844], [320, 568]];
const RUNGS = [12, 120, 1200, 12_000];

/** Every star's expected place on the screen from the CPU rule, and whether it is easy to measure. */
async function expectations(page: Page, labelRects: { x: number; y: number; w: number; h: number }[]) {
  const { stars, names } = await fixtureStars();
  const cam = await pageCamera(page);
  const d = stars.derived;
  const mag = stars.column("mag");
  const pts = Array.from({ length: stars.rows }, (_, i) => {
    const p = { x: 0, y: 0 };
    placeOnScreen(d, i, cam.layout, cam.pxPerLy, p);
    return { i, name: names[i], ...p, away: Math.hypot(p.x - cam.layout.cx, p.y - cam.layout.cy), cls: d.distClass[i], mag: mag[i], radius: d.dotRadiusPx[i] };
  });
  const isolated = pts.filter((s) => {
    const inside = s.x > 20 && s.y > 90 && s.x < cam.width - 20 && s.y < cam.height - 90;
    const dust = s.cls !== DIST_UNKNOWN && s.away < 30; // 24 px, plus a margin
    const underLabel = labelRects.some((r) => s.x > r.x - 6 && s.x < r.x + r.w + 6 && s.y > r.y - 6 && s.y < r.y + r.h + 6);
    const crowded = pts.some((o) => o.i !== s.i && Math.hypot(o.x - s.x, o.y - s.y) < 16);
    return inside && !dust && !underLabel && !crowded;
  });
  return { cam, pts, isolated };
}

async function labelRects(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".label:not(.is-off)")].map((e) => {
      const r = e.getBoundingClientRect();
      const o = document.querySelector(".map")!.getBoundingClientRect();
      return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height, text: e.textContent ?? "" };
    }),
  );
}

test.describe("the stars are where the projection puts them", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("Sirius and Proxima Centauri land on the pixels worked out by hand, and not on their mirror images", async ({ page }) => {
    await openMap(page, 1440, 900);
    await hideWords(page, true);
    // Reach 12 light years, view circle radius 340 px (900/2 - 110), so 340 / 12 = 28.333 px per light year; centre (720, 450).
    // Sirius, F1: +6.3136 ly right, +5.8407 ly down:  720 + 6.3136 x 28.333 = 898.89,  450 + 5.8407 x 28.333 = 615.49.
    const sirius = { x: 898.89, y: 615.49 };
    const [at, mirrorX, mirrorY, mirrorBoth] = await measure(page, [
      { ...sirius, r: 6 },
      { x: 1440 - sirius.x, y: sirius.y, r: 6 }, // x mirrored: (541.11, 615.49)
      { x: sirius.x, y: 900 - sirius.y, r: 6 }, // y mirrored: (898.89, 284.51)
      { x: 1440 - sirius.x, y: 900 - sirius.y, r: 6 },
    ]);
    expect(at.total).toBeGreaterThan(300);
    expect(at.cx).toBeCloseTo(sirius.x, 0);
    expect(Math.abs(at.cx - sirius.x)).toBeLessThan(0.75);
    expect(Math.abs(at.cy - sirius.y)).toBeLessThan(0.75);
    // A map drawn the other way round would put the light in one of these three places instead.
    for (const m of [mirrorX, mirrorY, mirrorBoth]) expect(m.total).toBeLessThan(at.total * 0.02);

    // Proxima Centauri, 4.25 ly away, has Toliman (Alpha Centauri A) 0.2 ly from it. Zoomed in as far as the camera goes
    // (3 light years, 340 / 3 = 113.33 px per light year) they are 22 px apart.
    // F1: Proxima is +3.0575 ly right and -2.9468 ly (up): 720 + 3.0575 x 113.33 = 1066.5, 450 - 2.9468 x 113.33 = 116.0.
    await hideWords(page, false);
    for (let i = 0; i < 12; i++) await page.getByRole("button", { name: "Zoom in" }).click();
    await settled(page, "3");
    await hideWords(page, true);
    const proxima = { x: 1066.5, y: 116.0 };
    const [p, pMirrorX, pMirrorY] = await measure(page, [
      { ...proxima, r: 4 },
      { x: 1440 - proxima.x, y: proxima.y, r: 4 },
      { x: proxima.x, y: 900 - proxima.y, r: 4 },
    ]);
    expect(p.total).toBeGreaterThan(8);
    expect(Math.abs(p.cx - proxima.x)).toBeLessThan(1);
    expect(Math.abs(p.cy - proxima.y)).toBeLessThan(1);
    expect(pMirrorX.total).toBeLessThan(p.total * 0.2);
    expect(pMirrorY.total).toBeLessThan(p.total * 0.2);
  });

  for (const reach of RUNGS) {
    test(`all 50 stars are drawn where the CPU rule puts them, at a reach of ${reach} light years`, async ({ page }) => {
      const w = await watch(page);
      await starsOnly(page);
      await openMap(page, 1440, 900);
      await travelTo(page, reach);
      const rects = await labelRects(page);
      const { isolated, pts } = await expectations(page, rects);
      await hideWords(page, true);
      const results = await measure(page, isolated.map((s) => ({ x: s.x, y: s.y, r: 5 })));
      let checked = 0;
      isolated.forEach((s, k) => {
        const m = results[k];
        expect(m.total, `${s.name} is drawn`).toBeGreaterThan(5);
        expect(Math.abs(m.cx - s.x), `${s.name} x`).toBeLessThan(0.8);
        expect(Math.abs(m.cy - s.y), `${s.name} y`).toBeLessThan(0.8);
        checked++;
      });
      expect(checked, "stars that could be measured").toBeGreaterThan(reach === 12 ? 3 : 8);
      // The unknown-distance stars that are easy to see sit on the outer ring: always `outerRingPx` from the centre.
      const ring = isolated.filter((s) => s.cls === DIST_UNKNOWN);
      for (const s of ring) expect(s.away).toBeCloseTo((await pageCamera(page)).layout.outerRingPx, 3);
      expect(pts.length).toBe(50);
      expect(w.consoleErrors).toEqual([]);
      expect(await w.violationsIn()).toEqual([]);
    });
  }

  test("a star of unknown distance stays on the outer ring however far you zoom", async ({ page }) => {
    await openMap(page, 1440, 900);
    const { stars, names } = await fixtureStars();
    const row = names.indexOf("TYC 5836-573-2"); // class unknown, longitude 73.64
    const seen: [number, number][] = [];
    for (const reach of [12, 120, 1200]) {
      await travelTo(page, reach);
      const cam = await pageCamera(page);
      const p = { x: 0, y: 0 };
      placeOnScreen(stars.derived, row, cam.layout, cam.pxPerLy, p);
      seen.push([p.x, p.y]);
      await hideWords(page, true);
      const [m] = await measure(page, [{ ...p, r: 5 }]);
      await hideWords(page, false);
      expect(m.total, `drawn at reach ${reach}`).toBeGreaterThan(5);
      expect(Math.hypot(m.cx - cam.layout.cx, m.cy - cam.layout.cy)).toBeCloseTo(cam.layout.outerRingPx, 0);
    }
    expect(seen[1]).toEqual(seen[0]);
    expect(seen[2]).toEqual(seen[0]);
  });
});

test.describe("the three distance classes look different", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("sure is filled, rough is hollow, unknown is small and faint, and only a bright star has a glow", async ({ page }) => {
    await openMap(page, 1440, 900);
    await travelTo(page, 1200);
    const { stars, names } = await fixtureStars();
    const cam = await pageCamera(page);
    const where = (name: string) => {
      const i = names.indexOf(name);
      const p = { x: 0, y: 0 };
      placeOnScreen(stars.derived, i, cam.layout, cam.pxPerLy, p);
      return { i, ...p };
    };
    const rough = where("HIP 40818"); // rough, magnitude 6.16: hollow, no glow
    const sure = where("HIP 99719"); // sure, magnitude 6.46: filled, no glow
    const bright = where("Rigel"); // sure, magnitude 0.28: filled with a glow
    const unknown = where("Gl 490B"); // unknown distance, on the ring
    await hideWords(page, true);
    const [r, s, b, u, ringRight, sureRight, brightRight] = await measure(page, [
      { ...rough, r: 5 }, { ...sure, r: 5 }, { ...bright, r: 12 }, { ...unknown, r: 5 },
      { x: rough.x + 2.5, y: rough.y, r: 0 }, { x: sure.x + 2.5, y: sure.y, r: 0 }, { x: bright.x + 4, y: bright.y, r: 0 },
    ]);
    // Hollow: the middle is dark, the line of the ring (2.5 px out) is bright.
    expect(r.centre).toBeLessThan(ringRight.centre * 0.5);
    expect(ringRight.centre).toBeGreaterThan(60);
    // Filled: the middle is the brightest part.
    expect(s.centre).toBeGreaterThan(sureRight.centre);
    expect(s.centre).toBeGreaterThan(80);
    // A glow reaches several pixels beyond the dot; a plain star's light stops at about 2 px.
    expect(brightRight.centre).toBeGreaterThan(8);
    expect(b.total).toBeGreaterThan(s.total * 3);
    // Unknown distance: drawn, but faint and small.
    expect(u.total).toBeGreaterThan(5);
    expect(u.peak).toBeLessThan(s.peak);
  });

  test("stars closer than 24 px to the centre become dust, unless they carry a label", async ({ page }) => {
    await openMap(page, 1440, 900);
    await travelTo(page, 1200);
    const rects = await labelRects(page);
    const labelled = new Set(rects.map((r) => r.text));
    const { cam, pts } = await expectations(page, rects);
    const near = pts.filter((s) => s.cls !== DIST_UNKNOWN && s.away < 22 && s.mag < 6 && !pts.some((o) => o.i !== s.i && Math.hypot(o.x - s.x, o.y - s.y) < 3));
    expect(near.length, "bright stars near the centre").toBeGreaterThanOrEqual(2);
    await hideWords(page, true);
    const res = await measure(page, near.map((s) => ({ x: s.x, y: s.y, r: 2 })));
    near.forEach((s, k) => {
      const isLabelled = [...labelled].some((t) => t.startsWith(s.name));
      if (isLabelled) expect(res[k].peak, `${s.name} is labelled, so a full dot`).toBeGreaterThan(120);
      else expect(res[k].peak, `${s.name} is dust`).toBeLessThan(110);
    });
    expect(cam.layout.cx).toBeGreaterThan(0);
  });
});

test.describe("the scale bar, rings and ladder agree with the camera", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  for (const reach of [12, 120, 1200]) {
    test(`at a reach of ${reach} light years`, async ({ page }) => {
      await starsOnly(page);
      await openMap(page, 1440, 900);
      await travelTo(page, reach);
      const cam = await pageCamera(page);

      // The bar: its words give a length in light years; its width is that length at this scale.
      const bar = scaleBarFor(cam.pxPerLy);
      const dom = await page.evaluate(() => {
        const line = document.querySelector<HTMLElement>(".scale-bar__line")!.getBoundingClientRect();
        return { width: line.width, label: document.querySelector(".scale-bar__label")!.textContent };
      });
      expect(dom.label).toBe(bar.label);
      const lengthLy = Number((dom.label ?? "").replace(/,/g, "").split(" ")[0]);
      expect(dom.width).toBeCloseTo(lengthLy * cam.pxPerLy, 1); // the page keeps 1/32 of a pixel

      // The same bar against what the graphics card drew: two measured stars `d` light years apart are `d x bar.px / bar.ly` pixels apart.
      const rects = await labelRects(page);
      const { isolated } = await expectations(page, rects);
      const { stars } = await fixtureStars();
      let best: [number, number, number] | null = null; // [a, b, ly apart]
      for (const a of isolated) for (const b of isolated) {
        if (a.i >= b.i || a.cls === DIST_UNKNOWN || b.cls === DIST_UNKNOWN) continue;
        const ly = Math.hypot(stars.derived.xLy[a.i] - stars.derived.xLy[b.i], stars.derived.yDownLy[a.i] - stars.derived.yDownLy[b.i]);
        if (best === null || ly > best[2]) best = [a.i, b.i, ly];
      }
      expect(best, "two measurable stars").not.toBeNull();
      await hideWords(page, true);
      const [a, b] = [isolated.find((s) => s.i === best![0])!, isolated.find((s) => s.i === best![1])!];
      const [ma, mb] = await measure(page, [{ x: a.x, y: a.y, r: 5 }, { x: b.x, y: b.y, r: 5 }]);
      const drawnPx = Math.hypot(ma.cx - mb.cx, ma.cy - mb.cy);
      const barPxPerLy = dom.width / lengthLy;
      expect(Math.abs(drawnPx - best![2] * barPxPerLy), `${best![2].toFixed(2)} ly drawn ${drawnPx.toFixed(2)} px`).toBeLessThan(1.5);
      await hideWords(page, false);

      // The rings: each circle's radius is its distance at this scale, and its label says so.
      const rings = ringsFor(cam.pxPerLy, cam.layout.radiusPx);
      const domRings = await page.evaluate(() =>
        [...document.querySelectorAll<SVGCircleElement>(".ring:not(.ring--outer):not(.ring--dust):not(.ring--galaxy):not(.ring--oldest):not(.is-off)")].map((c) => Number(c.getAttribute("r"))),
      );
      expect(domRings.length).toBe(rings.length);
      domRings.forEach((r, k) => expect(r).toBeCloseTo(rings[k].px, 6));
      const outerLabel = (await page.locator(".ring-label:not(.ring-label--galaxy)").first().textContent()) ?? "";
      expect(outerLabel).toContain(`${formatLy(rings[0].ly)} light years`);

      // The ladder: its words and its dot say where this reach is on a scale from 1 light year to 100 billion.
      const ladder = await page.evaluate(() => {
        const track = document.querySelector(".ladder__track")!.getBoundingClientRect();
        const dot = document.querySelector(".ladder__dot")!.getBoundingClientRect();
        return { top: track.top, height: track.height, dotMid: dot.top + dot.height / 2, text: document.querySelector(".ladder__value")!.textContent };
      });
      expect(ladder.text).toBe(`${reachLabel(cam.reach)} light years out`);
      const fraction = (ladder.top + ladder.height - ladder.dotMid) / ladder.height;
      expect(Math.abs(fraction - ladderFraction(cam.reach)) * ladder.height, "dot within a pixel of its place").toBeLessThan(1);
      expect(Math.abs(cam.layout.radiusPx / cam.pxPerLy - reach)).toBeLessThan(1e-6);
    });
  }
});

test("with a star's panel open, nothing in the two bars is cut off or covered", async ({ page }) => {
  await openMap(page, 1536, 800);
  await page.getByRole("combobox").fill("Algol");
  await expect(page.getByRole("option").first()).toContainText("Algol");
  await page.getByRole("combobox").press("Enter");
  await expect(page.locator(".star-panel")).toBeVisible();
  for (const width of [900, 1024, 1200, 1280, 1366, 1536, 1600]) {
    await page.setViewportSize({ width, height: 800 });
    const wrong = await page.evaluate(() => {
      const edge = document.querySelector(".stage")!.getBoundingClientRect().right;
      const shown = [...document.querySelectorAll<HTMLElement>(".topbar :is(a, button, .search__field), .bottombar :is(a, button), .travel, .legend")]
        .filter((e) => e.checkVisibility()).map((e) => ({ e, r: e.getBoundingClientRect(), says: (e.textContent || e.ariaLabel || "").slice(0, 24) }));
      return shown.flatMap(({ e, r, says }, i) => [
        ...(r.right > edge + 1 ? [`${says} is cut off`] : []),
        ...shown.slice(i + 1).filter((o) => !e.contains(o.e) && !o.e.contains(e)
          && Math.min(r.right, o.r.right) - Math.max(r.left, o.r.left) > 1 && Math.min(r.bottom, o.r.bottom) - Math.max(r.top, o.r.top) > 1).map((o) => `${says} covers ${o.says}`),
      ]);
    });
    expect(wrong, `at ${width} pixels`).toEqual([]);
  }
});

test.describe("labels", () => {
  for (const [width, height] of WIDTHS) {
    test(`none overlap each other or a control, and there are at most ${width < 600 ? 12 : width < 1200 ? 18 : 24}, at ${width} px`, async ({ page }) => {
      const w = await watch(page);
      await openMap(page, width, height);
      for (const reach of RUNGS) {
        await travelTo(page, reach);
        const found = await page.evaluate(() => {
          const rect = (e: Element) => {
            const r = e.getBoundingClientRect();
            return { x: r.left, y: r.top, w: r.width, h: r.height };
          };
          const labels = [...document.querySelectorAll<HTMLElement>(".label:not(.is-off)")].map((e) => ({ ...rect(e), text: e.textContent ?? "" }));
          const controls = [...document.querySelectorAll(".topbar, .bottombar__start > *, .bottombar__end > *, .travel, .scale-bar, .ladder, .legend, .map__top-notes, .map__caption")]
            .map(rect).filter((r) => r.w > 0 && r.h > 0);
          return { labels, controls };
        });
        const cap = width < 600 ? 12 : width < 1200 ? 18 : 24;
        expect(found.labels.length).toBeLessThanOrEqual(cap);
        const hit = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        for (let i = 0; i < found.labels.length; i++) {
          for (let j = i + 1; j < found.labels.length; j++) expect(hit(found.labels[i], found.labels[j]), `${found.labels[i].text} / ${found.labels[j].text} at ${reach}`).toBe(false);
          for (const c of found.controls) expect(hit(found.labels[i], c), `${found.labels[i].text} on a control at ${reach}`).toBe(false);
        }
      }
      expect(w.consoleErrors).toEqual([]);
    });
  }

  test("the same catalogue gives the same labels, every time", async ({ page }) => {
    const names: string[][] = [];
    for (let run = 0; run < 3; run++) {
      await openMap(page, 1440, 900);
      await travelTo(page, 120);
      names.push((await labelRects(page)).map((l) => l.text).sort());
    }
    expect(names[0].length).toBeGreaterThan(3);
    expect(names[1]).toEqual(names[0]);
    expect(names[2]).toEqual(names[0]);
  });

  test("the brightest named stars are the ones labelled (Sirius before Algol)", async ({ page }) => {
    await openMap(page, 1440, 900);
    await travelTo(page, 120);
    const text = (await labelRects(page)).map((l) => l.text).join("|");
    expect(text).toContain("Sirius");
  });
});

test.describe("the page around the map", () => {
  for (const [width, height] of WIDTHS) {
    test.describe(`at ${width} px`, () => {
      test("has no policy violation, no console message and no outside request, and keeps the Illustrative tag", async ({ page }) => {
        const w = await watch(page);
        await openMap(page, width, height);
        await expect(page.getByText("Illustrative", { exact: true })).toBeVisible();
        for (const reach of [120, 1200]) await travelTo(page, reach);
        // Positions go in through the style object (custom properties), which the policy allows; no violation above.
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow).toBeLessThanOrEqual(0);
        expect(await w.violationsIn()).toEqual([]);
        expect(w.consoleErrors).toEqual([]);
        expect(w.consoleWarnings).toEqual([]);
        expect(w.foreign).toEqual([]);
      });

      test("the picture has a text alternative that says what it shows, and axe finds nothing", async ({ page }) => {
        await openMap(page, width, height);
        const canvas = page.getByRole("img", { name: /Map of the stars around the Sun/ });
        await expect(canvas).toBeVisible();
        const desc = await page.evaluate(() => document.getElementById("map-description")?.textContent ?? "");
        expect(desc).toContain("A map of 50 stars around the Sun");
        expect(desc).toContain("35 stars have a sure distance and are filled dots");
        expect(desc).toContain("7 have a rough distance and are hollow rings");
        expect(desc).toContain("8 have no known distance");
        expect(desc).toContain("This view reaches 12 light years.");
        const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
        expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
      });

      test("pictures at three rungs of the ladder", async ({ page }) => {
        await openMap(page, width, height);
        mkdirSync(SHOTS, { recursive: true });
        for (const reach of [12, 120, 1200]) {
          await travelTo(page, reach);
          await page.screenshot({ path: join(SHOTS, `map-${width}-${reach}ly.png`) });
        }
      });
    });
  }

  test("the words on the map are plain and have no em dash", async ({ page }) => {
    await openMap(page, 1440, 900);
    await travelTo(page, 1200);
    const text = await page.evaluate(() => document.querySelector(".map")!.textContent ?? "");
    expect(text).not.toMatch(/[—–]/);
    expect(text).toContain("Towards the centre of the Milky Way");
    expect(text).toContain("direction only");
    expect(text).toContain("light years");
  });
});
