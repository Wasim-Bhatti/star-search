// Study tier: PLUMBING
//
// Checks where the chart sits on the map at each width, that its labels fit, and that a narrow
// chart drops every other label on the bottom axis instead of letting them overlap.
import { describe, expect, it } from "vitest";
import { chartAxes, plotFor, thinTicks } from "./layout";

describe("the chart's rectangle", () => {
  it.each([[1440, 900], [1200, 800], [768, 1024], [390, 844], [320, 568]])("fits inside a map of %i by %i, clear of the bars", (w, h) => {
    const p = plotFor({ width: w, height: h });
    expect(p.left).toBeGreaterThan(0);
    expect(p.left + p.width).toBeLessThanOrEqual(w);
    expect(p.top).toBeGreaterThanOrEqual(72); // under the top bar
    expect(p.top + p.height).toBeLessThanOrEqual(h - 64); // over the bottom bar
    expect(p.width).toBeGreaterThan(200);
    expect(p.height).toBeGreaterThan(200);
  });

  it("is never negative in size, even on a map too small to be useful", () => {
    const p = plotFor({ width: 100, height: 100 });
    expect(p.width).toBeGreaterThanOrEqual(1);
    expect(p.height).toBeGreaterThanOrEqual(1);
  });
});

describe("thinning the labels", () => {
  it("keeps every label when each has room", () => {
    expect(thinTicks([0, 100, 200, 300], 56)).toEqual([0, 1, 2, 3]);
  });
  it("keeps every other label when the neighbours are too close", () => {
    expect(thinTicks([0, 40, 80, 120, 160], 56)).toEqual([0, 2, 4]);
  });
  it("keeps every fourth when every other is still too close", () => {
    expect(thinTicks([0, 20, 40, 60, 80, 100, 120, 140, 160], 56)).toEqual([0, 4, 8]);
  });
  it("handles one label and none", () => {
    expect(thinTicks([5], 56)).toEqual([0]);
    expect(thinTicks([], 56)).toEqual([]);
  });
});

describe("the axes of each chart", () => {
  const plot = { left: 60, top: 150, width: 300, height: 500 };

  it("puts temperature labels at their places, hot on the left", () => {
    const { across } = chartAxes("colour", { left: 60, top: 150, width: 1000, height: 500 });
    expect(across[0].label).toBe("40,000");
    expect(across[0].at).toBeCloseTo(60, 6);
    expect(across.at(-1)?.label).toBe("2,000");
    expect(across.at(-1)?.at).toBeCloseTo(1060, 6);
  });

  it("drops alternate temperature labels on a phone, keeping the hot end", () => {
    const { across } = chartAxes("colour", plot);
    expect(across.map((p) => p.label)).toEqual(["40,000", "10,000", "3,000"]);
  });

  it("puts brightness labels from the top, and the Sun between 0 and 10", () => {
    const { up, sun } = chartAxes("colour", plot);
    expect(up[0].label).toBe("-10");
    expect(up[0].at).toBeCloseTo(150, 6);
    expect(sun).not.toBeNull();
    expect(sun!.x).toBeCloseTo(60 + 300 * 0.6462, 0);
    expect(sun!.y).toBeCloseTo(150 + 500 * 0.5493, 0);
  });

  it("drops alternate period labels on a narrow chart, and says where the shaded band starts", () => {
    const wide = chartAxes("light", { left: 60, top: 150, width: 1000, height: 500 });
    const narrow = chartAxes("light", { left: 48, top: 150, width: 256, height: 500 });
    expect(wide.across.length).toBe(6);
    expect(narrow.across.length).toBeLessThan(6);
    expect(narrow.across[0].label).toBe("1 hour");
    expect(narrow.slowFrom).toBeCloseTo(48 + 256 * 0.8929, 0);
    expect(wide.sun).toBeNull();
  });
});
