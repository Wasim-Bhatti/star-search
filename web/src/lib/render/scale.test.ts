// Study tier: PLUMBING
//
// The rings, the scale bar and the ladder must agree with the camera. At each rung, the bar's
// stated length in light years must be the number of pixels the projection draws for that
// length, and the ladder's "this view" must be the camera's reach.
import { describe, expect, it } from "vitest";
import { Camera, type Viewport } from "./camera";
import { placeOnScreen } from "./marks";
import {
  LADDER_TICKS, formatLy, ladderFraction, niceBelow, reachLabel, ringsFor, scaleBarFor, viewSentence,
} from "./scale";

const VP: Viewport = { width: 1440, height: 900 }; // centre (720, 450), radius min(688, 340) = 340 px

describe("nice numbers", () => {
  it("rounds down to 1, 2 or 5 times a power of ten", () => {
    expect(niceBelow(1)).toBe(1);
    expect(niceBelow(1.99)).toBe(1);
    expect(niceBelow(2)).toBe(2);
    expect(niceBelow(4.99)).toBe(2);
    expect(niceBelow(5)).toBe(5);
    expect(niceBelow(9.99)).toBe(5);
    expect(niceBelow(10)).toBe(10);
    expect(niceBelow(137)).toBe(100);
    expect(niceBelow(0.37)).toBe(0.2);
    expect(niceBelow(12000)).toBe(10000);
  });

  it("writes light years the way a person would", () => {
    expect(formatLy(0.5)).toBe("0.5");
    expect(formatLy(5)).toBe("5");
    expect(formatLy(1000)).toBe("1,000");
    expect(formatLy(10000)).toBe("10,000");
    expect(formatLy(999_000)).toBe("999,000");
    expect(formatLy(2_500_000)).toBe("2.5 million");
    expect(formatLy(1e9)).toBe("1 billion");
    expect(formatLy(999_999_999)).toBe("1 billion"); // never "1,000 million"
  });
});

describe("the scale bar agrees with the projection, at five rungs", () => {
  // Worked by hand. Radius 340 px. Reach 12: 340/12 = 28.333 px per light year. The longest
  // 1, 2 or 5 that fits in 150 px: 5 ly = 141.67 px (10 ly would be 283 px). Reach 120: 2.8333 px
  // per ly: 50 ly = 141.67 px. Reach 1,200: 0.28333 px per ly: 500 ly = 141.67 px.
  it.each([
    [12, 5, 141.6667],
    [120, 50, 141.6667],
    [1200, 500, 141.6667],
  ])("at a reach of %d light years the bar says %d light years and is %f px long", (reach, ly, px) => {
    const cam = new Camera(VP, reach);
    const bar = scaleBarFor(cam.pxPerLy);
    expect(bar.lengthLy).toBe(ly);
    expect(bar.px).toBeCloseTo(px, 3);
    expect(bar.label).toBe(`${formatLy(ly)} light years`);

    // The projection of two points exactly `ly` light years apart, in pixels, is the bar's length.
    const a = { x: 0, y: 0 };
    const b = { x: 0, y: 0 };
    const rows = { distClass: Uint8Array.of(0, 0), xLy: Float32Array.of(0, ly), yDownLy: Float32Array.of(0, 0), dirX: Float32Array.of(0, 0), dirY: Float32Array.of(0, 0) } as never;
    placeOnScreen(rows, 0, cam.layout, cam.pxPerLy, a);
    placeOnScreen(rows, 1, cam.layout, cam.pxPerLy, b);
    expect(b.x - a.x).toBeCloseTo(bar.px, 6);
    expect(a.x).toBeCloseTo(720, 9); // the first point is the Earth, at the centre
  });

  it("is never shorter than 60 px or longer than 150 px, over the whole zoom range", () => {
    for (let reach = 3; reach <= 10000; reach *= 1.07) {
      const bar = scaleBarFor(new Camera(VP, reach).pxPerLy);
      expect(bar.px).toBeLessThanOrEqual(150 + 1e-9);
      expect(bar.px).toBeGreaterThanOrEqual(60 - 1e-9);
    }
  });
});

describe("rings", () => {
  it("draws up to three rings at 1, 2 or 5 times a power of ten, each at its true radius", () => {
    const cam = new Camera(VP, 12);
    const rings = ringsFor(cam.pxPerLy, cam.layout.radiusPx);
    expect(rings.map((r) => r.ly)).toEqual([10, 5, 2]);
    for (const r of rings) expect(r.px).toBeCloseTo(r.ly * cam.pxPerLy, 9);
    expect(rings[0].px).toBeCloseTo(283.33, 1);
  });

  it("marks the ring at 100 light years as the edge of the full catalogue, and adds it when the usual rings skip it", () => {
    const at1000 = ringsFor(new Camera(VP, 1000).pxPerLy, 340);
    expect(at1000.map((r) => r.ly)).toEqual([1000, 500, 200, 100]);
    expect(at1000.filter((r) => r.edge).map((r) => r.ly)).toEqual([100]);
    const at120 = ringsFor(new Camera(VP, 120).pxPerLy, 340);
    expect(at120.map((r) => r.ly)).toEqual([100, 50, 20]);
    expect(at120[0].edge).toBe(true);
    // Too close to the centre to matter at the widest view: no ring (3.4 px from the Earth).
    expect(ringsFor(new Camera(VP, 10000).pxPerLy, 340).some((r) => r.edge)).toBe(false);
    expect(ringsFor(new Camera(VP, 12).pxPerLy, 340).some((r) => r.edge)).toBe(false);
  });

  it("never draws a ring beyond the view circle", () => {
    for (let reach = 3; reach <= 10000; reach *= 1.13) {
      const cam = new Camera(VP, reach);
      for (const r of ringsFor(cam.pxPerLy, cam.layout.radiusPx)) expect(r.px).toBeLessThanOrEqual(cam.layout.radiusPx + 1e-6);
    }
  });
});

describe("the ladder agrees with the camera, at three rungs", () => {
  it("runs from 1 to 100 billion light years on a log scale, eleven powers of ten", () => {
    expect(LADDER_TICKS).toEqual([1, 100, 1e4, 1e6, 1e8, 1e10]);
    expect(ladderFraction(1)).toBe(0);
    expect(ladderFraction(10)).toBeCloseTo(1 / 11, 12);
    expect(ladderFraction(100)).toBeCloseTo(2 / 11, 12);
    expect(ladderFraction(1e11)).toBe(1);
    expect(ladderFraction(0.1)).toBe(0); // clamped
    expect(ladderFraction(1e13)).toBe(1);
  });

  // The reach is the distance the view circle stands for: radius / pixels per light year.
  it.each([
    // log10(12) = 1.07918, and each rung adds one; over eleven powers of ten.
    [12, 0.0981, "12", "This view reaches 12 light years."],
    [120, 0.189, "120", "This view reaches 120 light years."],
    [1200, 0.2799, "1,200", "This view reaches 1,200 light years."],
    [1.2e6, 0.5527, "1.2 million", "This view reaches 1.2 million light years."],
    [1.2e10, 0.9163, "12 billion", "This view reaches 12 billion light years."],
  ])("at %d light years: dot at %f of the way up, label %s", (reach, fraction, label, sentence) => {
    const cam = new Camera(VP, reach);
    const readBack = cam.layout.radiusPx / cam.pxPerLy; // what the camera says the view reaches
    expect(readBack).toBeCloseTo(reach, 9);
    expect(ladderFraction(readBack)).toBeCloseTo(fraction, 3);
    expect(reachLabel(readBack)).toBe(label);
    expect(viewSentence(readBack)).toContain(sentence);
  });

  it("gives two significant figures, so the words stay short", () => {
    expect(reachLabel(37.4)).toBe("37");
    expect(reachLabel(4321)).toBe("4,300");
    expect(reachLabel(9999)).toBe("10,000");
    expect(reachLabel(3.04)).toBe("3");
  });
});
