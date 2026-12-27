// Study tier: SUPPORTING
//
// Places in a galaxy: that each is what it says, that a visit finds it again, and that a galaxy without arms offers none.
import { describe, expect, it } from "vitest";
import { starIn, type Home } from "./invented";
import { galaxyRecipe } from "./recipe";
import { spotsIn } from "./spots";

const even = (n: number): number => (n * 0.618034) % 1;
const home = (kind: number, seed: number, radiusLy = 50_000): Home => ({ recipe: galaxyRecipe(kind, 4, radiusLy, null, even), seed, radiusLy, apart: null });

describe("places in a galaxy", () => {
  it("are found in every spiral, and are what they say", () => {
    for (let n = 0; n < 12; n++) {
      const g = home(3, 0.05 + 0.077 * n, 20_000 * (1 + n));
      const spots = spotsIn(g);
      expect(spots).toHaveLength(4);
      const [arm, gap, middle, edge] = spots.map((s) => starIn(g, s.size, s.cube)!);
      expect(arm.arm).toBeGreaterThan(0.8);
      expect(arm.hue).toBe("blue");
      expect(gap.arm).toBeLessThan(0.1);
      expect(Math.hypot(...middle.at)).toBeLessThan(0.1);
      expect(Math.hypot(...edge.at)).toBeGreaterThan(0.8);
      expect(spotsIn(g)).toEqual(spots);
    }
  });

  it("name no arm in a round galaxy", () => {
    const spots = spotsIn(home(1, 0.4));
    expect(spots.length).toBe(3);
    expect(spots.map((s) => s.what).join(" ")).not.toMatch(/arm|disc/);
  });
});
