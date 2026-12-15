// Study tier: PLUMBING
//
// Specifies what is said about a curve in words: the numbers (range, lowest, highest, the
// middle 9 in 10), where the measurements stop (gaps), the points that have no usable
// measurement, the source line, and the text alternative. It checks the promises: every
// number is the curve's own, a gap is named where one is, a missing point is counted and
// never drawn into a number, and nothing is said about "dips" or "events", which would be a
// judgement about the star and belongs to the matching work, not to this display.
import { describe, expect, it } from "vitest";
import { parseLightCurveIndex } from "../data";
import { fixtureBytes, fixtureJson } from "../data/testing";
import { decodeLightCurve, type LightCurve } from "./read";
import { GAP_FACTOR, describeCurve, extentOf, shortLabel, sourceLine, summarise } from "./summary";

const index = parseLightCurveIndex(fixtureJson("lightcurves/index.json"));
const fixture = (tic: number): LightCurve => {
  const e = index.byTic.get(tic)![0]!;
  return decodeLightCurve(fixtureBytes(`lightcurves/${e.file}`), e);
};
const curve = (time: number[], flux: number[], over: Partial<LightCurve> = {}): LightCurve => ({
  ticId: 1, sector: 7, cadenceS: 120, n: time.length, time: Float32Array.from(time), flux: Float32Array.from(flux), ...over,
});
/** n points one step apart, flux 1, with `edit` applied to the arrays. */
const regular = (n: number, step = 0.0125, edit: (t: number[], f: number[]) => void = () => {}): LightCurve => {
  const t = Array.from({ length: n }, (_, i) => i * step);
  const f = Array.from({ length: n }, () => 1);
  edit(t, f);
  return curve(t, f);
};

describe("summarise", () => {
  it("counts points, usable points and the days covered", () => {
    const s = summarise(regular(100))!;
    expect(s.n).toBe(100);
    expect(s.usable).toBe(100);
    expect(s.missing).toBe(0);
    expect(s.spanDays).toBeCloseTo(99 * 0.0125, 5);
  });
  it("finds the lowest and the highest points and the day each was measured", () => {
    const s = summarise(regular(100, 0.0125, (_t, f) => { f[40] = 0.5; f[70] = 1.25; }))!;
    expect(s.lowest.flux).toBeCloseTo(0.5, 6);
    expect(s.lowest.day).toBeCloseTo(0.5, 5);
    expect(s.highest.flux).toBeCloseTo(1.25, 6);
    expect(s.highest.day).toBeCloseTo(0.875, 5);
  });
  it("takes the middle 9 in 10 by the nearest-rank rule: the 5th and 95th percentile of the usable points", () => {
    // Fluxes 0.01, 0.02 ... 1.00 (100 points): nearest rank gives 0.05 and 0.95.
    const f = Array.from({ length: 100 }, (_, i) => (i + 1) / 100);
    const s = summarise(curve(f.map((_, i) => i * 0.01), f))!;
    expect(s.low90).toBeCloseTo(0.05, 6);
    expect(s.high90).toBeCloseTo(0.95, 6);
  });
  it("returns null when no point is usable", () => {
    expect(summarise(curve([0, 1], [Number.NaN, Number.NaN]))).toBeNull();
  });
});

describe("missing points", () => {
  it("a NaN flux, a zero flux and a negative flux are not usable: counted as missing, never drawn, never in a number", () => {
    const c = regular(50, 0.0125, (_t, f) => { f[10] = Number.NaN; f[11] = 0; f[12] = -3; f[13] = 0.4; });
    const s = summarise(c)!;
    expect(s.n).toBe(50);
    expect(s.usable).toBe(47);
    expect(s.missing).toBe(3);
    expect(s.lowest.flux).toBeCloseTo(0.4, 6); // not -3, not 0
    expect(extentOf(c)).toEqual({ tMin: expect.any(Number), tMax: expect.any(Number), fMin: expect.closeTo(0.4, 6), fMax: 1 });
  });
  it("says how many points have no measurement, and that they are not drawn", () => {
    const c = regular(50, 0.0125, (_t, f) => { f[10] = Number.NaN; f[11] = Number.NaN; });
    expect(describeCurve("Test", c)).toContain("2 more points had no measurement and are not drawn.");
  });
  it("says one point, not 1 points", () => {
    const c = regular(50, 0.0125, (_t, f) => { f[10] = Number.NaN; });
    expect(describeCurve("Test", c)).toContain("1 more point had no measurement and is not drawn.");
  });
  it("says nothing about missing points when there are none", () => {
    expect(describeCurve("Test", regular(50))).not.toMatch(/no measurement/);
  });
  it("a whole curve with no usable point says so plainly", () => {
    const c = curve([0, 1, 2], [Number.NaN, 0, -1]);
    expect(describeCurve("Test", c)).toBe("Test has no usable measurements in this light curve, so nothing is drawn.");
    expect(extentOf(c)).toBeNull();
  });
});

describe("gaps", () => {
  it("a gap is a step of more than 3 typical steps between two usable points", () => {
    expect(GAP_FACTOR).toBe(3);
    const s = summarise(regular(100, 0.0125, (t) => { for (let i = 50; i < 100; i++) t[i]! += 1.0; }))!;
    expect(s.gaps).toHaveLength(1);
    expect(s.gaps[0]!.from).toBeCloseTo(49 * 0.0125, 5);
    expect(s.gaps[0]!.to).toBeCloseTo(50 * 0.0125 + 1, 5);
  });
  it("a step of exactly 3 typical steps is not a gap; just over is", () => {
    const at = (factor: number) => summarise(regular(60, 0.01, (t) => { for (let i = 30; i < 60; i++) t[i]! += (factor - 1) * 0.01; }))!.gaps.length;
    expect(at(3)).toBe(0);
    expect(at(3.2)).toBe(1);
  });
  it("points with no measurement leave a gap where they make a hole bigger than 3 steps", () => {
    const c = regular(60, 0.01, (_t, f) => { for (let i = 20; i < 30; i++) f[i] = Number.NaN; });
    const s = summarise(c)!;
    expect(s.gaps).toHaveLength(1);
    expect(s.gaps[0]!.from).toBeCloseTo(0.19, 5);
    expect(s.gaps[0]!.to).toBeCloseTo(0.3, 5);
  });
  it("one or two missing points are not a gap", () => {
    const c = regular(60, 0.01, (_t, f) => { f[20] = Number.NaN; f[21] = Number.NaN; });
    expect(summarise(c)!.gaps).toHaveLength(0);
  });
  it("names the gaps in the words, in time order", () => {
    const c = regular(120, 0.0125, (t) => { for (let i = 40; i < 120; i++) t[i]! += 0.5; for (let i = 80; i < 120; i++) t[i]! += 1.5; });
    const d = describeCurve("Test", c);
    expect(d).toMatch(/There are no measurements between day 0\.5 and day 1\.0, and between day 1\.5 and day 3\.0\./);
  });
  it("names at most the three longest gaps and counts the rest", () => {
    const c = regular(200, 0.01, (t) => { for (const [from, add] of [[20, 0.2], [60, 0.5], [100, 0.1], [140, 0.4], [180, 0.3]] as const) for (let i = from; i < 200; i++) t[i]! += add; });
    const d = describeCurve("Test", c);
    expect(d).toContain("There are 2 more shorter gaps.");
    expect(d.match(/between day/g)).toHaveLength(3); // the three longest: 0.51, 0.41 and 0.31 days
    expect(d).toContain("between day 0.8 and day 1.3, between day 2.2 and day 2.6, and between day 3.0 and day 3.3");
  });
  it("the fixtures: Algol has gaps from day 0.45 and day 10.04; Polaris one near day 11.4; Proxima near days 8.3 and 13.5", () => {
    expect(summarise(fixture(346783960))!.gaps.map((g) => Math.round(g.from * 10) / 10)).toEqual([0.4, 10, 10.7]);
    expect(summarise(fixture(303256075))!.gaps.map((g) => Math.round(g.from * 10) / 10)).toEqual([11.4]);
    expect(summarise(fixture(388857263))!.gaps.map((g) => Math.round(g.from * 10) / 10)).toEqual([8.3, 13.5]);
  });
});

describe("the source line", () => {
  it("says how many measurements each dot stands for, from the file's own time steps and cadence (Algol: 8, one dot every 16 minutes)", () => {
    expect(sourceLine(fixture(346783960))).toBe("TESS, sector 18. Each dot stands for about 8 measurements, taken 2 minutes apart, so there is one dot about every 16 minutes.");
  });
  it("Polaris (9, every 18 minutes) and Proxima Centauri (6, every 12 minutes)", () => {
    expect(sourceLine(fixture(303256075))).toBe("TESS, sector 19. Each dot stands for about 9 measurements, taken 2 minutes apart, so there is one dot about every 18 minutes.");
    expect(sourceLine(fixture(388857263))).toBe("TESS, sector 11. Each dot stands for about 6 measurements, taken 2 minutes apart, so there is one dot about every 12 minutes.");
  });
  it("one dot for every measurement when the step equals the cadence", () => {
    expect(sourceLine(regular(50, 120 / 86400))).toBe("TESS, sector 7. One dot for every measurement, one every 2 minutes.");
  });
  it("gives the cadence in seconds when it is not whole minutes, and says 1 minute not 1 minutes", () => {
    expect(sourceLine(curve([0, 20 / 86400, 40 / 86400], [1, 1, 1], { cadenceS: 20 }))).toBe("TESS, sector 7. One dot for every measurement, one every 20 seconds.");
    expect(sourceLine(curve([0, 1 / 1440, 2 / 1440], [1, 1, 1], { cadenceS: 60 }))).toBe("TESS, sector 7. One dot for every measurement, one every 1 minute.");
  });
  it("a single point has no step to talk about", () => {
    expect(sourceLine(curve([0], [1]))).toBe("TESS, sector 7.");
  });
});

describe("the words for a person who cannot see the chart", () => {
  const algol = describeCurve("Algol", fixture(346783960));
  it("names the star, the time covered, the sector and the number of dots", () => {
    expect(algol).toMatch(/^Brightness of Algol over 23\.6 days, measured by TESS in sector 18\./);
    expect(algol).toContain("Each dot is one point of the light curve, and there are 1,831 of them.");
  });
  it("says what the percentages mean", () => {
    expect(algol).toContain("Brightness is shown as a percentage of the star's usual brightness, so 100% is usual.");
  });
  it("gives the lowest and the highest dot, and the middle 9 in 10", () => {
    expect(algol).toContain("The lowest dot is 62% on day 17.7. The highest is 107% on day 0.2.");
    expect(algol).toMatch(/The middle 9 in 10 dots are between 78% and 102%\./);
  });
  it("uses a tenth of a percent when the whole curve moves by less than 10 points (Polaris)", () => {
    const p = describeCurve("Polaris", fixture(303256075));
    expect(p).toContain("The lowest dot is 97.4% on day 13.3. The highest is 102.2% on day 15.4.");
  });
  it("names the gaps", () => {
    expect(algol).toContain("There are no measurements between day 0.4 and day 0.7, between day 10.0 and day 10.7, and between day 10.7 and day 12.8.");
  });
  it("does not talk about dips, events, flares, eclipses or periods: that would be a judgement about the star", () => {
    for (const f of [346783960, 303256075, 388857263]) expect(describeCurve("X", fixture(f))).not.toMatch(/dip|event|flare|eclipse|period|pulse|variable|outlier/i);
  });
  it("has a short name for the chart", () => {
    expect(shortLabel("Algol", fixture(346783960))).toBe("Brightness of Algol over 23.6 days, from TESS.");
  });
  it("has no em dash and no jargon, and sentences of at most 30 words", () => {
    for (const f of [346783960, 303256075, 388857263]) {
      const t = describeCurve("X", fixture(f)) + " " + sourceLine(fixture(f));
      expect(t).not.toMatch(/[—–]/);
      expect(t).not.toMatch(/flux|median|percentile|float|binary|cadence|downsampl/i);
      for (const sentence of t.split(/(?<=\.)\s+/)) expect(sentence.split(/\s+/).length).toBeLessThanOrEqual(30);
    }
  });
  it("every number in the words is one of the curve's own numbers (all three fixtures)", () => {
    for (const f of [346783960, 303256075, 388857263]) {
      const c = fixture(f);
      const s = summarise(c)!;
      const words = describeCurve("X", c);
      const pct = (v: number) => (((s.highest.flux - s.lowest.flux) * 100 < 10) ? (v * 100).toFixed(1) : String(Math.round(v * 100)));
      const allowed = new Set<string>([
        pct(s.lowest.flux), pct(s.highest.flux), pct(s.low90), pct(s.high90), "100", "9", "10", "1,831", "1,832", "1,949", String(c.sector),
        s.spanDays.toFixed(1), s.lowest.day.toFixed(1), s.highest.day.toFixed(1), ...s.gaps.flatMap((g) => [g.from.toFixed(1), g.to.toFixed(1)]),
      ]);
      const found = words.replace(/^Brightness of X over/, "").match(/\d[\d,]*(?:\.\d+)?/g) ?? [];
      for (const n of found) expect(allowed.has(n), `${n} in ${words}`).toBe(true);
    }
  });
});
