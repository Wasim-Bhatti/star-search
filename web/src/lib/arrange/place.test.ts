// Study tier: SUPPORTING
//
// Checks where each star goes on the two charts, and the counts the chart says out loud. The
// stars are small hand-made lists, so every expected number can be worked out on paper: the
// Sun, Algol, a star with no temperature, a star whose distance is unknown, and so on.
//
// Approach and trade-offs:
//   Positions are checked in pixels from the middle of the map, because that is what the
//   graphics card is given. A chart of 1000 by 500 pixels with its top left corner at (100, 50)
//   and the map's middle at (700, 400) makes the sums easy: the left edge is -600 and the top
//   edge is -350. Counts are checked by giving each reason for leaving a star out one star, and
//   by checking that no star is counted twice.
import { describe, expect, it } from "vitest";
import { DIST_ROUGH, DIST_SURE, DIST_UNKNOWN } from "../data/types";
import {
  NO_POSITION_PX, estimatedMarks, placeColourAndBrightness, placeLightChanges, type Plot,
} from "./place";

const PLOT: Plot = { left: 100, top: 50, width: 1000, height: 500 };
const MIDDLE = { x: 700, y: 400 };
const f32 = (...v: number[]) => Float32Array.from(v);
const u8 = (...v: number[]) => Uint8Array.from(v);

function colour(rows: { teff: number; mag: number; cls: number }[]) {
  const out = new Float32Array(rows.length * 2);
  const shown = new Uint8Array(rows.length);
  const counts = placeColourAndBrightness(
    { teffK: f32(...rows.map((r) => r.teff)), absMag: f32(...rows.map((r) => r.mag)), distClass: u8(...rows.map((r) => r.cls)) },
    PLOT, MIDDLE, out, shown,
  );
  return { out, shown, counts };
}

describe("Colour and brightness", () => {
  it("puts the Sun at the point the scales give, in pixels from the middle of the map", () => {
    const { out, shown, counts } = colour([{ teff: 5772, mag: 4.83, cls: DIST_SURE }]);
    const x = 100 + 1000 * 0.6462;
    const y = 50 + 500 * 0.5493;
    expect(shown[0]).toBe(1);
    expect(out[0]).toBeCloseTo(x - 700, 0);
    expect(out[1]).toBeCloseTo(y - 400, 0);
    expect(counts.shown).toBe(1);
  });

  it("puts a hot, bright star at the top left and a cool, faint one at the bottom right", () => {
    const { out } = colour([
      { teff: 40_000, mag: -10, cls: DIST_SURE },
      { teff: 2_000, mag: 17, cls: DIST_SURE },
    ]);
    expect([out[0], out[1]]).toEqual([100 - 700, 50 - 400]);
    expect([out[2], out[3]]).toEqual([1100 - 700, 550 - 400]);
  });

  it("keeps a rough distance on the chart (it is drawn hollow) and leaves an unknown one out", () => {
    const { shown, counts } = colour([
      { teff: 6000, mag: 5, cls: DIST_ROUGH },
      { teff: 6000, mag: 5, cls: DIST_UNKNOWN },
    ]);
    expect([...shown]).toEqual([1, 0]);
    expect(counts.noDistance).toBe(1);
  });

  it("counts each star once, under the first reason that applies", () => {
    const { shown, counts } = colour([
      { teff: 6000, mag: 5, cls: DIST_SURE }, // shown
      { teff: NaN, mag: NaN, cls: DIST_UNKNOWN }, // no distance (also no temperature, counted once)
      { teff: 6000, mag: NaN, cls: DIST_SURE }, // no brightness
      { teff: NaN, mag: 5, cls: DIST_SURE }, // no temperature
      { teff: 50_000, mag: 5, cls: DIST_SURE }, // hotter than the chart
      { teff: 6000, mag: -12, cls: DIST_SURE }, // brighter than the chart
      { teff: 6000, mag: 20, cls: DIST_ROUGH }, // fainter than the chart
    ]);
    expect([...shown]).toEqual([1, 0, 0, 0, 0, 0, 0]);
    expect(counts).toEqual({ rows: 7, shown: 1, noDistance: 1, noBrightness: 1, noTemperature: 1, offChart: 3 });
    expect(counts.shown + counts.noDistance + counts.noBrightness + counts.noTemperature + counts.offChart).toBe(counts.rows);
  });

  it("gives every star left out a place far off the map, and no star left in one", () => {
    const { out, shown } = colour([
      { teff: 6000, mag: 5, cls: DIST_SURE },
      { teff: NaN, mag: 5, cls: DIST_SURE },
    ]);
    expect(Math.abs(out[0])).toBeLessThan(1000);
    expect(shown[1]).toBe(0);
    expect(Math.hypot(out[2], out[3])).toBeGreaterThanOrEqual(NO_POSITION_PX);
  });

  it("writes into the arrays it is given and makes none of its own, so a resize costs no garbage", () => {
    const out = new Float32Array(2);
    const shown = new Uint8Array(1);
    placeColourAndBrightness({ teffK: f32(6000), absMag: f32(5), distClass: u8(DIST_SURE) }, PLOT, MIDDLE, out, shown);
    const first = [out[0], out[1]];
    placeColourAndBrightness({ teffK: f32(6000), absMag: f32(5), distClass: u8(DIST_SURE) }, PLOT, MIDDLE, out, shown);
    expect([out[0], out[1]]).toEqual(first);
  });
});

function light(rows: { period: number; amp: number; curve: number }[]) {
  const out = new Float32Array(rows.length * 2);
  const shown = new Uint8Array(rows.length);
  const counts = placeLightChanges(
    { periodD: f32(...rows.map((r) => r.period)), amplitude: f32(...rows.map((r) => r.amp)), hasCurve: u8(...rows.map((r) => r.curve)) },
    PLOT, MIDDLE, out, shown,
  );
  return { out, shown, counts };
}

describe("How light changes", () => {
  it("puts Algol, 2.87 days, where the scales give", () => {
    const { out, counts } = light([{ period: 2.87, amp: 0.233, curve: 1 }]);
    expect(out[0]).toBeCloseTo(100 + 1000 * 0.6538 - 700, 0);
    expect(out[1]).toBeCloseTo(50 + 500 * 0.1582 - 400, 0);
    expect(counts.shown).toBe(1);
  });

  it("shows only stars with a light curve, and counts those that have one", () => {
    const { shown, counts } = light([
      { period: 2.87, amp: 0.2, curve: 1 },
      { period: 2.87, amp: 0.2, curve: 0 },
    ]);
    expect([...shown]).toEqual([1, 0]);
    expect(counts.withCurve).toBe(1);
  });

  it("says why a star with a light curve is left out", () => {
    const { shown, counts } = light([
      { period: 2.87, amp: 0.2, curve: 1 }, // shown
      { period: NaN, amp: 0.002, curve: 1 }, // no period yet (Proxima Centauri in the fixtures)
      { period: 3, amp: NaN, curve: 1 }, // no amplitude
      { period: 3, amp: 0, curve: 1 }, // no change that can be measured
      { period: 400, amp: 0.5, curve: 1 }, // slower than 27 days
      { period: 0.01, amp: 0.5, curve: 1 }, // faster than an hour
      { period: 3, amp: 5, curve: 1 }, // bigger than 100%
    ]);
    expect([...shown]).toEqual([1, 0, 0, 0, 0, 0, 0]);
    expect(counts).toEqual({ rows: 7, withCurve: 7, shown: 1, noPeriod: 3, tooSlow: 1, offChart: 2, slowShaded: 0 });
  });

  it("counts the stars in the shaded band, slower than 13.5 days", () => {
    const { counts } = light([
      { period: 13.5, amp: 0.1, curve: 1 },
      { period: 13.6, amp: 0.1, curve: 1 },
      { period: 26, amp: 0.1, curve: 1 },
    ]);
    expect(counts.shown).toBe(3);
    expect(counts.slowShaded).toBe(2);
  });
});

describe("the + marks for temperatures that are only an estimate", () => {
  it("marks the stars on the chart whose temperature is an estimate, and no others", () => {
    const out = f32(10, 20, 30, 40, 50, 60);
    const marks = estimatedMarks(u8(1, 0, 1), u8(1, 1, 0), out, MIDDLE);
    // Row 0 only: shown and estimated. Position is back in pixels from the top left.
    expect([...marks]).toEqual([710, 420]);
  });
});
