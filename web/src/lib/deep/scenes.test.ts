// Study tier: PLUMBING
//
// The layers' windows: every scale shows something, and nothing is stronger than it should be.
import { describe, expect, it } from "vitest";
import { LAYER_STYLES, milkyWayAt, sceneAt, starCrowding, starsAt, strengthAt, windowAt, type DrawnId } from "./scenes";

const REACHES = Array.from({ length: 200 }, (_, i) => 3 * 10 ** ((i / 199) * Math.log10(5e10 / 3)));
const IDS = Object.keys(LAYER_STYLES) as DrawnId[];

describe("windows", () => {
  it("rise and fall in step with the zoom", () => {
    const w = { inFrom: 10, inTo: 1000, outFrom: 1e5, outTo: 1e7 };
    expect([1, 10, 100, 1000, 1e4, 1e6, 1e8].map((r) => +windowAt(w, r).toFixed(3))).toEqual([0, 0, 0.5, 1, 1, 0.5, 0]);
  });
  it("leave no scale empty: stars or some layer always shows", () => {
    for (const r of REACHES) expect(Math.max(starsAt(r), ...IDS.filter((k) => k !== "marks").map((k) => strengthAt(LAYER_STYLES[k], r))), `at ${r}`).toBeGreaterThan(0.15);
  });
  it("ask for each file before the layer can be seen", () => {
    for (const id of IDS) expect(strengthAt(LAYER_STYLES[id], LAYER_STYLES[id].loadAt)).toBe(0);
  });
  it("draw no circle of our own where one file of galaxies hands over to the next", () => {
    const { web, web_far } = LAYER_STYLES;
    expect([web_far.rgb, web_far.sizePx]).toEqual([web.rgb, web.sizePx]);
    // The join is 2.6 billion light years away, so it can be seen from about 2 billion of reach.
    for (const r of REACHES.filter((x) => x > 2e9)) expect(strengthAt(web_far, r)).toBeCloseTo(strengthAt(web, r), 9);
  });
  it("keep strengths between 0 and 1, and never stronger on a smaller screen", () => {
    for (const id of IDS)
      for (const r of REACHES) {
        const wide = strengthAt(LAYER_STYLES[id], r);
        expect(wide).toBeGreaterThanOrEqual(0);
        expect(wide).toBeLessThanOrEqual(1);
        expect(strengthAt(LAYER_STYLES[id], r, 170)).toBeLessThanOrEqual(wide);
      }
  });
});

describe("stars and words", () => {
  it("stars are full strength near home and only ever fade going out", () => {
    expect(starCrowding(12)).toBe(1);
    let last = 1;
    for (const r of REACHES) {
      const c = starCrowding(r);
      expect(c).toBeLessThanOrEqual(last);
      last = c;
    }
  });
  it("every scale has a title and words, without a dash or an exclamation", () => {
    for (const r of REACHES) {
      const s = sceneAt(r);
      expect(s.title.length).toBeGreaterThan(3);
      expect(s.text).not.toMatch(/[\u2013\u2014!]/);
    }
    expect(milkyWayAt(100)).toBe(0);
    expect(milkyWayAt(1e5)).toBeGreaterThan(0.9);
  });
});
