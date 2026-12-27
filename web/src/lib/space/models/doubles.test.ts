// Study tier: SUPPORTING
//
// Double stars on measured orbits: the shipped file through its door, and where the second star is drawn.
//
// Approach and trade-offs:
//   Python holds the orbits against what people measured (tests/test_doubles.py). Here only what the page adds is
//   checked: that its own sum for the place on the ellipse agrees at the ends of the round, also for
//   the most stretched orbits, that both stars of a pair tell the same story, and that a damaged file is refused.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dot, plus, scaled } from "../camera";
import { LY_PER_AU } from "../planets";
import { besideOf, parseDoubles, type Double } from "./doubles";

const file = JSON.parse(readFileSync("public/data/map/doubles.json", "utf8")) as { pairs: unknown[][] };
const all = parseDoubles(file);
const star = { kelvin: 5772, lightSuns: 1, radiusSuns: 1 };
const of = (hip: number): Double => all.find((d) => d.star === hip)!;
const size = (v: readonly number[]): number => Math.hypot(...v) / LY_PER_AU;

describe("the shipped double stars", () => {
  it("holds the famous ones", () => {
    expect(all.length).toBeGreaterThan(450);
    // Sirius, Procyon, Rigil Kentaurus, Alula Australis, Porrima, Castor, Polaris, 61 Cygni
    for (const hip of [32349, 37279, 71683, 55203, 61941, 36850, 11767, 104214]) expect(of(hip), String(hip)).toBeDefined();
  });
  it("puts every second star at the measured ends of its round", () => {
    for (const d of all) {
      const b = besideOf(d, false, star, -1);
      expect(size(b.at(0)) / (d.au * (1 - d.squash))).toBeCloseTo(1, 3);
      expect(size(b.at(0.5)) / (d.au * (1 + d.squash))).toBeCloseTo(1, 3);
      expect(Math.abs(dot(b.at(0.3), b.up)) / Math.hypot(...b.at(0.3))).toBeLessThan(1e-3);
      expect(b.today).toBeGreaterThanOrEqual(0);
      expect(b.today).toBeLessThan(1);
      for (const apart of b.apart) expect(apart).toBeLessThanOrEqual(d.au * (1 + d.squash) * 1.001);
    }
  });
  it("moves without a jump, also where the orbit is most stretched", () => {
    const most = [...all].sort((a, b) => b.squash - a.squash)[0];
    const b = besideOf(most, false, star, -1);
    const steps = Array.from({ length: 2000 }, (_, i) => size(plus(b.at((i + 1) / 2000), scaled(b.at(i / 2000), -1))));
    expect(Math.max(...steps)).toBeLessThan(most.au * 0.12);
  });
  it("shows from the second star the first one on the other side", () => {
    const [a, b] = [besideOf(of(55203), false, star, 1), besideOf(of(55203), true, star, 0)];
    a.at(0.37).forEach((v, i) => expect(b.at(0.37)[i]).toBeCloseTo(-v, 12));
  });
  it("starts where the stars are today", () => {
    // Porrima was at its closest in July 2005 and takes 169 years.
    const day = (2089.96 - 2000) * 365.25;
    expect(besideOf(of(61941), false, star, -1, day).today).toBeCloseTo(0.4994, 2);
  });
  it("refuses a damaged file", () => {
    const broken = (change: (p: unknown[]) => void) => {
      const copy = structuredClone(file);
      change(copy.pairs[0]);
      return () => parseDoubles(copy);
    };
    expect(broken((p) => (p[3] = 1.2))).toThrow();
    expect(broken((p) => (p[6] = [[0, 0, 2], [1, 0, 0]]))).toThrow();
    expect(broken((p) => (p[8] = 5))).toThrow();
    expect(() => parseDoubles({ ...file, version: 2 })).toThrow();
    expect(() => parseDoubles(null)).toThrow();
  });
});
