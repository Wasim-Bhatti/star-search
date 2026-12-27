// Study tier: SUPPORTING
//
// Approach and trade-offs: the stars are thrown, looked at from one side and counted, which knows nothing of
// the formulas in king.ts. The two lengths that went in must come out again.
import { describe, expect, it } from "vitest";
import { edgeOf, kingRadius, lightWithin } from "./king";
import { family, series } from "./population";

/** Distances from the middle on the sky, sorted. */
function seen(core: number, half: number): number[] {
  const [radius, next] = [kingRadius(core, half), series(7)];
  return Array.from({ length: 60_000 }, () => {
    const [r, z] = [radius(next()), 2 * next() - 1];
    return r * Math.sqrt(1 - z * z);
  }).sort((a, b) => a - b);
}

describe("how a ball of old stars is packed", () => {
  it.each([["Messier 15", 0.2, 10], ["a usual one", 3, 10], ["NGC 288", 11.4, 18]])("%s has the core and the half-light width that were measured", (_, core, half) => {
    const far = seen(core, half);
    expect(far[30_000] / half).toBeCloseTo(1, 1);
    // King's own law on the sky says how many stars lie within one core.
    const share = far.filter((r) => r < core).length / far.length;
    expect(share / lightWithin(1, edgeOf(half / core))).toBeGreaterThan(0.85);
    expect(share / lightWithin(1, edgeOf(half / core))).toBeLessThan(1.15);
  });

  it("puts far more stars in the middle of a packed cluster than of a loose one of the same width", () => {
    const inMiddle = (core: number): number => seen(core, 10).filter((r) => r < 1).length;
    expect(inMiddle(0.2)).toBeGreaterThan(5 * inMiddle(8));
  });

  it("ends every cluster somewhere, also one with a core wider than its half-light width", () => {
    for (const [core, half] of [[0.07, 10], [12, 10]]) {
      const far = kingRadius(core, half)(1);
      expect(Number.isFinite(far)).toBe(true);
      expect(far).toBeGreaterThan(half);
    }
  });

  it("presses a family flat along one line and keeps the light within the same area", () => {
    const base = { halfLy: 10, years: 1.2e10, count: 20_000, seed: 3, lightest: 0.55 };
    const flat = family({ ...base, coreLy: 3, pressed: { along: [0, 0, 1], by: 0.27 } });
    const middle = (axis: 0 | 1 | 2): number => flat.map((s) => Math.abs(s.at[axis])).sort((a, b) => a - b)[10_000];
    expect(middle(2) / middle(0)).toBeCloseTo(0.73, 1);
    expect(middle(1) / middle(0)).toBeCloseTo(1, 1);
    const area = flat.map((s) => Math.hypot(s.at[0] * Math.sqrt(0.73), s.at[2] / Math.sqrt(0.73))).sort((a, b) => a - b);
    expect(area[10_000] / 10).toBeCloseTo(1, 1);
  });
});
