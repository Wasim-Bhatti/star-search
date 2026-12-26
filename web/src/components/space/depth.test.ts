// Study tier: SUPPORTING
//
// The depth rail: every stop is where the rail says it is, and farther is always higher.
import { describe, expect, it } from "vitest";
import { along, DEPTHS } from "./depth";

describe("the depth rail", () => {
  it("goes up from the Earth to the oldest light and never back", () => {
    let before = -1;
    for (let e = -9; e <= 11; e += 0.1) { const at = along(10 ** e); expect(at).toBeGreaterThanOrEqual(before); before = at; }
    expect(along(0)).toBe(0);
    expect(along(1e12)).toBe(DEPTHS.length - 1);
  });
  it("stands beside the right word: the Moon at the Earth, Pluto at the planets, Sirius at the near stars, Andromeda at the galaxies", () => {
    const at = (ly: number) => DEPTHS[Math.round(along(ly))].name;
    expect([1.5e-5 / 10, 39 / 63_241, 8.6, 2.5e6].map(at)).toEqual(["Earth", "Planets", "Near stars", "Galaxies"]);
  });
});
