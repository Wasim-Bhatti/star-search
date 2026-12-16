// Study tier: SUPPORTING
//
// Checks the two charts' scales against numbers worked out by hand (base-10 logarithms, written
// out here, not the code's own natural-log formula), then against the stars the brief names: the
// Sun at 5,772 K and absolute magnitude 4.83, and Algol with a period of 2.87 days.
//
// Approach and trade-offs:
//   Each expected value is a fraction of the way along the axis, worked out with `Math.log10`
//   so that a slip in the code's own formula cannot hide behind the same slip in the test. The
//   edges of each axis are tested as well as the middle: a star exactly on an edge is on the
//   chart, and a star one step beyond is not.
import { describe, expect, it } from "vitest";
import {
  ABS_MAG_AXIS, AMPLITUDE_AXIS, PERIOD_AXIS, SLOW_PERIOD_D, TEMPERATURE_AXIS, along, onChart, ticksFor,
} from "./scales";

const log10Fraction = (v: number, from: number, to: number) => (Math.log10(v) - Math.log10(from)) / (Math.log10(to) - Math.log10(from));

describe("the temperature axis (logarithmic, hot on the left)", () => {
  it("puts the hot end at 0 and the cool end at 1", () => {
    expect(along(TEMPERATURE_AXIS, 40_000)).toBeCloseTo(0, 12);
    expect(along(TEMPERATURE_AXIS, 2_000)).toBeCloseTo(1, 12);
  });
  it("puts the Sun, 5,772 K, where base-10 logarithms say", () => {
    expect(along(TEMPERATURE_AXIS, 5772)).toBeCloseTo(log10Fraction(5772, 40_000, 2_000), 12);
    expect(along(TEMPERATURE_AXIS, 5772)).toBeCloseTo(0.6462, 3);
  });
  it("puts a hotter star to the left of a cooler one, whatever their temperatures", () => {
    for (const [hot, cool] of [[12_445, 9_712], [5_772, 3_600], [3_000, 2_829]]) {
      expect(along(TEMPERATURE_AXIS, hot)).toBeLessThan(along(TEMPERATURE_AXIS, cool));
    }
  });
  it("gives equal steps for equal ratios", () => {
    const step = along(TEMPERATURE_AXIS, 10_000) - along(TEMPERATURE_AXIS, 20_000);
    expect(along(TEMPERATURE_AXIS, 5_000) - along(TEMPERATURE_AXIS, 10_000)).toBeCloseTo(step, 12);
  });
});

describe("the absolute magnitude axis (brighter, which is a smaller number, at the top)", () => {
  it("puts the Sun, 4.83, where a straight line says", () => {
    expect(along(ABS_MAG_AXIS, 4.83)).toBeCloseTo((4.83 - -10) / (17 - -10), 12);
    expect(along(ABS_MAG_AXIS, 4.83)).toBeCloseTo(0.5493, 3);
  });
  it("puts the brightest at the top (0) and the faintest at the bottom (1)", () => {
    expect(along(ABS_MAG_AXIS, -10)).toBe(0);
    expect(along(ABS_MAG_AXIS, 17)).toBe(1);
    expect(along(ABS_MAG_AXIS, -6.8)).toBeLessThan(along(ABS_MAG_AXIS, 0.66));
  });
  it("holds the faintest nearby red dwarf, Proxima Centauri at 15.6, inside the chart", () => {
    expect(onChart(along(ABS_MAG_AXIS, 15.61))).toBe(true);
  });
});

describe("the period axis (logarithmic, 1 hour to 27 days)", () => {
  it("runs from one hour at 0 to 27 days at 1", () => {
    expect(along(PERIOD_AXIS, 1 / 24)).toBeCloseTo(0, 12);
    expect(along(PERIOD_AXIS, 27)).toBeCloseTo(1, 12);
  });
  it("puts Algol, 2.87 days, where base-10 logarithms say", () => {
    expect(along(PERIOD_AXIS, 2.87)).toBeCloseTo(log10Fraction(2.87, 1 / 24, 27), 12);
    expect(along(PERIOD_AXIS, 2.87)).toBeCloseTo(0.6538, 3);
  });
  it("puts the line for 'too slow to measure in one sector' at 13.5 days, half of 27", () => {
    expect(SLOW_PERIOD_D).toBe(13.5);
    expect(along(PERIOD_AXIS, SLOW_PERIOD_D)).toBeCloseTo(log10Fraction(13.5, 1 / 24, 27), 12);
  });
});

describe("the amplitude axis (logarithmic, 0.01% to 100%, bigger changes higher)", () => {
  it("runs from 100% at the top (0) to 0.01% at the bottom (1)", () => {
    expect(along(AMPLITUDE_AXIS, 1)).toBeCloseTo(0, 12);
    expect(along(AMPLITUDE_AXIS, 0.0001)).toBeCloseTo(1, 12);
  });
  it("puts a change of 23% (Algol's, in the fixtures) where base-10 logarithms say", () => {
    expect(along(AMPLITUDE_AXIS, 0.233)).toBeCloseTo(log10Fraction(0.233, 1, 0.0001), 12);
  });
  it("puts each tenfold step the same distance apart", () => {
    expect(along(AMPLITUDE_AXIS, 0.1)).toBeCloseTo(0.25, 12);
    expect(along(AMPLITUDE_AXIS, 0.01)).toBeCloseTo(0.5, 12);
    expect(along(AMPLITUDE_AXIS, 0.001)).toBeCloseTo(0.75, 12);
  });
});

describe("what is on the chart", () => {
  it("counts the edges as on, and anything beyond as off", () => {
    expect(onChart(0)).toBe(true);
    expect(onChart(1)).toBe(true);
    expect(onChart(along(TEMPERATURE_AXIS, 40_001))).toBe(false);
    expect(onChart(along(TEMPERATURE_AXIS, 1_999))).toBe(false);
    expect(onChart(along(PERIOD_AXIS, 27.01))).toBe(false);
    expect(onChart(along(AMPLITUDE_AXIS, 0.00009))).toBe(false);
  });
  it("never puts a missing or impossible value on the chart", () => {
    for (const bad of [NaN, Infinity, -Infinity]) {
      expect(onChart(along(TEMPERATURE_AXIS, bad))).toBe(false);
      expect(onChart(along(ABS_MAG_AXIS, bad))).toBe(false);
    }
    for (const bad of [0, -5]) {
      expect(onChart(along(TEMPERATURE_AXIS, bad))).toBe(false);
      expect(onChart(along(PERIOD_AXIS, bad))).toBe(false);
      expect(onChart(along(AMPLITUDE_AXIS, bad))).toBe(false);
    }
  });
});

describe("the labels along each axis", () => {
  it("labels temperature from hot to cool, every label inside the chart", () => {
    const t = ticksFor("temperature");
    expect(t.map((x) => x.label)).toEqual(["40,000", "20,000", "10,000", "5,000", "3,000", "2,000"]);
    for (const x of t) expect(onChart(along(TEMPERATURE_AXIS, x.value))).toBe(true);
  });
  it("labels brightness from the brightest down", () => {
    const t = ticksFor("brightness");
    expect(t.map((x) => x.value)).toEqual([-10, -5, 0, 5, 10, 15]);
  });
  it("says periods in hours and days, in words", () => {
    expect(ticksFor("period").map((x) => x.label)).toEqual(["1 hour", "6 hours", "1 day", "3 days", "10 days", "27 days"]);
  });
  it("says amplitudes as percentages of the usual brightness", () => {
    expect(ticksFor("amplitude").map((x) => x.label)).toEqual(["100%", "10%", "1%", "0.1%", "0.01%"]);
  });
});
