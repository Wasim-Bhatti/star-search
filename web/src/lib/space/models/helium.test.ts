// Study tier: SUPPORTING
//
// The helium-burning stars of old clusters: that they come out in the colours and the number that were counted.
// Approach and trade-offs: a whole made cluster is counted the way astronomers count a real one, so the test does not
// repeat the arithmetic of helium.ts.
import { describe, expect, it } from "vitest";
import { bluenessOf } from "./helium";
import { family, type Star } from "./population";

const cluster = (blueness?: number): Star[] => family({ halfLy: 10, years: 1.2e10, count: 200_000, seed: 3, lightest: 0.7, blueness });
/** Hotter than any giant of this light, or the red ones, which all have one light. */
const burning = (stars: readonly Star[]): Star[] => stars.filter((s) => s.light === 50);

describe("an old cluster", () => {
  it("has blue and red ones in the measure that was counted", () => {
    for (const counted of [-0.99, 0.08, 0.97]) {
      const all = burning(cluster(counted));
      const [blue, red] = [all.filter((s) => s.kelvin > 7400).length, all.filter((s) => s.kelvin < 5900).length];
      expect(all.length).toBeGreaterThan(150);
      expect(Math.abs((blue - red) / all.length - counted), String(counted)).toBeLessThan(0.12);
    }
  });
  it("has about one and a half of them for each giant that is brighter", () => {
    const stars = cluster(0);
    const each = burning(stars).length / stars.filter((s) => s.light > 50).length;
    expect(each).toBeGreaterThan(1.25);
    expect(each).toBeLessThan(1.75);
  });
  it("gets none where nobody knows their colours", () => {
    expect(burning(cluster())).toEqual([]);
    expect(bluenessOf(null, null)).toBeUndefined();
  });
});

it("goes by the iron only where nobody has counted", () => {
  expect(bluenessOf(0.08, -0.5)).toBe(0.08);
  expect([-0.4, -1, -1.7, -2.3].map((iron) => bluenessOf(null, iron)!.toFixed(2))).toEqual(["-1.00", "-1.00", "0.87", "0.87"]);
});
