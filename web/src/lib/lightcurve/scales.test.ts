// Study tier: PLUMBING
//
// Specifies the chart's scales: where a time and a brightness land, which days and which
// percentages get a label, and that the whole of the data is always inside the plot (nothing
// is clipped). Numbers are worked out by hand in the comments.
import { describe, expect, it } from "vitest";
import { MARGIN, dayTicks, makeScales, niceStep, percentTicks } from "./scales";

const extent = (over: Partial<{ tMin: number; tMax: number; fMin: number; fMax: number }> = {}) => ({ tMin: 0, tMax: 24, fMin: 0.6, fMax: 1.05, ...over });

describe("niceStep", () => {
  it.each([[1, 1], [1.1, 2], [2.5, 5], [5, 5], [5.1, 10], [0.07, 0.1], [0.15, 0.2], [0.3, 0.5], [7, 10], [21, 50], [60, 100]])(
    "the smallest of 1, 2, 5, 10, 20, 50 ... (and tenths) that is at least %s is %s",
    (want, expected) => expect(niceStep(want)).toBe(expected),
  );
});

describe("makeScales", () => {
  it("is 424 by 96: the plot is 378 wide (left 40, right 6) and 64 tall (top 8, bottom 24)", () => {
    expect(MARGIN).toEqual({ left: 40, right: 6, top: 8, bottom: 24 });
    const s = makeScales(extent(), 424, 96);
    expect(s.plot).toEqual({ x0: 40, x1: 418, y0: 8, y1: 72 });
  });
  it("puts day 0 at the left of the plot and the last day at the right", () => {
    const s = makeScales(extent(), 424, 96);
    expect(s.x(0)).toBe(40);
    expect(s.x(24)).toBe(418);
    expect(s.x(12)).toBeCloseTo(229, 9); // half way: 40 + 378 / 2
  });
  it("puts the lowest brightness near the bottom and the highest near the top, inside the plot by the dot's inset", () => {
    const s = makeScales(extent(), 424, 96);
    // The domain is 60% to 105%: 45 points over the plot's 64 px, less 3 px inset each end = 58 px.
    expect(s.y(1.05)).toBeCloseTo(8 + 3, 9);
    expect(s.y(0.6)).toBeCloseTo(72 - 3, 9);
    expect(s.y(1)).toBeCloseTo(11 + (5 / 45) * 58, 9); // 100% is 5 points below the top
  });
  it("always has 100% inside the plot, even when every point is above it", () => {
    const s = makeScales(extent({ fMin: 1.02, fMax: 1.1 }), 424, 96);
    expect(s.y(1)).toBeGreaterThan(s.y(1.02));
    expect(s.y(1)).toBeLessThanOrEqual(s.plot.y1);
  });
  it("never clips: every point inside the extent lands inside the plot", () => {
    for (const e of [extent(), extent({ fMin: 0.2, fMax: 3 }), extent({ tMin: 0.005, tMax: 22.5 }), extent({ fMin: 0.9995, fMax: 1.0005 })]) {
      const s = makeScales(e, 350, 96);
      for (const f of [e.fMin, e.fMax, 1]) {
        expect(s.y(f)).toBeGreaterThanOrEqual(s.plot.y0);
        expect(s.y(f)).toBeLessThanOrEqual(s.plot.y1);
      }
      for (const t of [e.tMin, e.tMax]) {
        expect(s.x(t)).toBeGreaterThanOrEqual(s.plot.x0 - 1e-9);
        expect(s.x(t)).toBeLessThanOrEqual(s.plot.x1 + 1e-9);
      }
    }
  });
  it("does not divide by zero for one point, or for a flat curve", () => {
    const one = makeScales(extent({ tMin: 3, tMax: 3, fMin: 1, fMax: 1 }), 424, 96);
    expect(Number.isFinite(one.x(3))).toBe(true);
    expect(Number.isFinite(one.y(1))).toBe(true);
  });
  it("keeps time at zero to the left even when the first measurement is a few minutes in", () => {
    const s = makeScales(extent({ tMin: 0.005 }), 424, 96);
    expect(s.x(0)).toBe(s.plot.x0);
  });
  it("refuses a chart too small to hold its margins", () => {
    expect(() => makeScales(extent(), 40, 96)).toThrow(RangeError);
    expect(() => makeScales(extent(), 424, 30)).toThrow(RangeError);
  });
});

describe("day labels", () => {
  // 24 days across 378 px is 15.75 px a day; a label needs 30 px: a step of 2 days (31.5 px) is enough.
  it("at 424 px wide: every 2 days, from 0", () => {
    expect(dayTicks(0, 24, 378).map((t) => t.label)).toEqual(["0", "2", "4", "6", "8", "10", "12", "14", "16", "18", "20", "22", "24"]);
  });
  // 242 px (the 320 px layout) is 10.08 px a day: 2 days is 20 px, too close, so 5 days (50 px): fewer labels.
  it("at 320 px wide: fewer labels, so none touch", () => {
    expect(dayTicks(0, 24, 242).map((t) => t.label)).toEqual(["0", "5", "10", "15", "20"]);
  });
  it("labels are at least 30 px apart at every width", () => {
    for (const w of [242, 310, 378]) {
      const t = dayTicks(0, 24.8, w);
      for (let i = 1; i < t.length; i++) expect((t[i]!.value - t[i - 1]!.value) * (w / 24.8)).toBeGreaterThanOrEqual(30 - 1e-9);
    }
  });
  it("uses tenths of a day for a very short curve", () => {
    expect(dayTicks(0, 0.5, 378).map((t) => t.label)).toEqual(["0.0", "0.1", "0.2", "0.3", "0.4", "0.5"]);
  });
  it("starts at the first multiple of the step that is inside the curve", () => {
    // 378 px over 8 days is 47 px a day, so a label every day (the least that is 30 px apart): 3 to 11.
    expect(dayTicks(3, 11, 378).map((t) => t.label)).toEqual(["3", "4", "5", "6", "7", "8", "9", "10", "11"]);
    expect(dayTicks(3.5, 11, 378)[0]!.label).toBe("4");
  });
});

describe("percentage labels (brightness as a percentage of the usual)", () => {
  it("always has 100%", () => {
    for (const [lo, hi] of [[0.6, 1.05], [0.97, 1.02], [0.9988, 1.0949], [1.02, 1.1], [0.2, 0.4]] as const) {
      expect(percentTicks(lo, hi, 64).map((t) => t.label)).toContain("100%");
    }
  });
  it("Algol-like (61% to 107%): 75% and 100%", () => {
    // Step 10 would give 70, 80, 90, 100 (four labels, too many for 64 px); step 25 gives 75 and 100.
    expect(percentTicks(0.615, 1.068, 64).map((t) => t.label)).toEqual(["75%", "100%"]);
  });
  it("Polaris-like (97.4% to 102.2%): 98%, 100%, 102%", () => {
    expect(percentTicks(0.974, 1.022, 64).map((t) => t.label)).toEqual(["98%", "100%", "102%"]);
  });
  it("Proxima-like (99.9% to 109.5%): 100% and 105%", () => {
    expect(percentTicks(0.9988, 1.0949, 64).map((t) => t.label)).toEqual(["100%", "105%"]);
  });
  it("never more than three labels, and at least 18 px apart", () => {
    for (let lo = 0.1; lo < 1; lo += 0.07) {
      for (const hi of [1.001, 1.05, 1.5, 3]) {
        const s = makeScales(extent({ fMin: lo, fMax: hi }), 424, 96);
        expect(s.yTicks.length).toBeLessThanOrEqual(3);
        for (let i = 1; i < s.yTicks.length; i++) expect(Math.abs(s.y(s.yTicks[i]!.value) - s.y(s.yTicks[i - 1]!.value))).toBeGreaterThanOrEqual(18 - 1e-9);
      }
    }
  });
  it("labels sit at the brightness they name", () => {
    const s = makeScales(extent({ fMin: 0.615, fMax: 1.068 }), 424, 96);
    expect(s.yTicks.map((t) => t.value)).toEqual([0.75, 1]);
  });
});
