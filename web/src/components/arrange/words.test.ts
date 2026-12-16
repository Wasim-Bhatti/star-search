// Study tier: PLUMBING
//
// Checks the words a visitor reads on the arrangement bar, the sheet and the charts: that the
// counts add up, that nothing is said that is not true, and the house style (British spelling,
// no em dashes, short sentences).
import { describe, expect, it } from "vitest";
import type { ColourCounts, LightCounts } from "../../lib/arrange";
import { AXIS_TITLES, SHEET, SLOW_BAND, colourNotes, lightNotes } from "./words";

const colour = (c: Partial<ColourCounts> = {}): ColourCounts => ({
  rows: 11_756, shown: 10_000, noDistance: 392, noBrightness: 0, noTemperature: 194, offChart: 0, ...c,
});
const light = (c: Partial<LightCounts> = {}): LightCounts => ({
  rows: 11_756, withCurve: 10_685, shown: 9_000, noPeriod: 1_500, tooSlow: 150, offChart: 35, slowShaded: 400, ...c,
});

describe("what Colour and brightness says about what it leaves out", () => {
  it("gives the counts, each once, and says shown out of all", () => {
    const [first, left] = colourNotes(colour(), 0);
    expect(first).toBe("Showing 10,000 of 11,756 stars.");
    expect(left).toContain("392 stars with no known distance");
    expect(left).toContain("194 more with no known temperature");
  });
  it("says what it left out in one sentence, with 'and' before the last reason", () => {
    const [, left] = colourNotes(colour({ noBrightness: 7, offChart: 3 }), 0);
    expect(left).toBe("Left out: 392 stars with no known distance, 7 more with no known brightness, 194 more with no known temperature, and 3 more beyond the edges of the chart.");
  });
  it("says so when nothing is left out, and does not mention a reason with no stars", () => {
    const notes = colourNotes(colour({ noDistance: 0, noTemperature: 0 }), 0);
    expect(notes[1]).toBe("Nothing is left out.");
  });
  it("uses the singular for one star", () => {
    const [, left] = colourNotes(colour({ noDistance: 1, noTemperature: 0 }), 0);
    expect(left).toBe("Left out: 1 star with no known distance.");
  });
  it("explains the hollow ring, and the + only when some temperature is an estimate", () => {
    const without = colourNotes(colour(), 0).join(" ");
    const withPlus = colourNotes(colour(), 12).join(" ");
    expect(without).toMatch(/hollow ring/i);
    expect(without).not.toContain("+");
    expect(withPlus).toContain("+");
    expect(withPlus).toMatch(/12 stars/);
  });
});

describe("what How light changes says", () => {
  it("says shown out of the stars that have a light curve, and why the rest are left out", () => {
    const [first, left] = lightNotes(light());
    expect(first).toBe("Showing 9,000 of 10,685 stars that have a light curve.");
    expect(left).toBe("Left out: 1,500 with no period measured yet, 150 that repeat more slowly than 27 days, and 35 beyond the edges of the chart.");
  });
  it("explains the shaded band and says how many stars are in it", () => {
    const notes = lightNotes(light()).join(" ");
    expect(notes).toContain("grey band");
    expect(notes).toContain("400 stars");
  });
  it("says so when there are no light curves to show", () => {
    expect(lightNotes(light({ withCurve: 0, shown: 0, noPeriod: 0, tooSlow: 0, offChart: 0, slowShaded: 0 }))[0]).toBe("No star has a light curve yet.");
  });
});

describe("the house style", () => {
  const all = [
    ...colourNotes(colour({ noBrightness: 2, offChart: 2 }), 5), ...lightNotes(light()),
    ...Object.values(AXIS_TITLES).flatMap((t) => Object.values(t)), SLOW_BAND, SHEET.title, SHEET.more,
  ].join("\n");
  it("has no em dash and no en dash", () => expect(all).not.toMatch(/[–—]/));
  it("uses British spelling", () => expect(all).not.toMatch(/\b(color|gray|analyze|center)\b/i));
  it("keeps every sentence short (a list of reasons for leaving stars out is one idea, so it may run to 50 words)", () => {
    for (const sentence of all.split(/(?<=[.!?])\s+/)) expect(sentence.split(/\s+/).length).toBeLessThanOrEqual(50);
  });
  it("names no arrangement that the first release does not have", () => expect(all).not.toMatch(/\b(Size|Motion|In our sky)\b/));
});
