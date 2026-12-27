// Study tier: SUPPORTING
//
// The stars round the Milky Way's black hole, as the page reads and places them: the shipped file, a
// hostile one, Kepler's law over all of them, and S2 where telescopes saw it.
//
// Approach and trade-offs:
//   Whether the angles are read the right way round is checked in Python against 25 years of
//   sightings (`tests/test_heart.py`). Here one sighting is enough to show that the page puts the
//   star in the same place.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { length } from "../frame";
import { LY_PER_AU } from "../planets";
import { parseHeart } from "./heart";
import { starBeside } from "./measured";
import { WEIGHED } from "./recipe";

const text = readFileSync("public/data/space/heart.json", "utf8");
const stars = parseHeart(JSON.parse(text));
const s2 = stars.find((s) => s.name === "S2")!;
const day = (year: number): number => (year - 2000) * 365.25;

describe("the shipped file", () => {
  it("has 39 stars, the quickest first, and no star that never comes back", () => {
    expect(stars).toHaveLength(39);
    expect(stars.map((s) => s.name)).not.toContain("S111");
    stars.forEach((s, i) => expect(s.days).toBeGreaterThanOrEqual(stars[Math.max(0, i - 1)].days));
  });
  it("weighs the hole: every orbit's size and time ask for the weight that our hole has", () => {
    const { suns } = WEIGHED["Centre of the Milky Way"];
    for (const s of stars) expect(Math.abs(s.au ** 3 / (s.days / 365.25) ** 2 / suns - 1), s.name).toBeLessThan(0.06);
  });
  it("is refused when a number or a name is not what it should be", () => {
    const broken = (change: (x: ReturnType<typeof JSON.parse>) => void): unknown => {
      const x = JSON.parse(text);
      change(x);
      return x;
    };
    expect(() => parseHeart(null)).toThrow();
    expect(() => parseHeart(broken((x) => (x.version = 2)))).toThrow();
    expect(() => parseHeart(broken((x) => (x.stars[0].squash = 1)))).toThrow();
    expect(() => parseHeart(broken((x) => (x.stars[0].days = "12")))).toThrow();
    expect(() => parseHeart(broken((x) => (x.stars[0].name = "x".repeat(50))))).toThrow();
    expect(() => parseHeart(broken((x) => (x.stars[0].axes = [[1, 0, 0]])))).toThrow();
    expect(() => parseHeart(broken((x) => (x.stars = Array(500).fill(x.stars[0]))))).toThrow();
  });
});

describe("S2", () => {
  it("comes within 120 times the Earth's distance from the Sun in May 2018", () => {
    const far = (year: number): number => length(starBeside(s2, day(year))) / LY_PER_AU;
    const years = Array.from({ length: 2001 }, (_, i) => 2017.5 + i / 1000);
    const nearest = years.reduce((a, b) => (far(b) < far(a) ? b : a));
    expect(Math.abs(nearest - 2018.38)).toBeLessThan(0.08);
    expect(far(nearest) / 120).toBeCloseTo(1, 1);
  });
  it("starts its fall when the clock of the visit does", () => {
    const far = (year: number): number => length(starBeside(s2, day(year)));
    expect(far(2010)).toBeGreaterThan(0.98 * far(2010.33));
    expect(far(2010)).toBeGreaterThan(10 * far(2018.33));
  });
});
