// Study tier: SUPPORTING
//
// The model of the farthest galaxy against what was measured of it, and the colour of each type of galaxy.
// Approach and trade-offs: the shape is checked as we see it, from the Earth, by projecting the disc by hand.
import { describe, expect, it } from "vitest";
import { cross, dot, unit } from "../camera";
import { place, type Vec3 } from "../frame";
import { farthestShape } from "./farthest";
import { galaxyRecipe } from "./recipe";

describe("the farthest galaxy", () => {
  const at = place(236.728, 42.1396, 33.86e9);
  const north = place(122.932, 27.128, 1); // the north pole of the sky on the map of the Milky Way
  const shape = farthestShape(at, north);
  const axis = unit([shape[0], shape[1], shape[2]]);
  const away = unit(at);

  it("looks four times longer than wide from here", () => expect(Math.abs(dot(axis, away))).toBeCloseTo(0.25, 1));
  it("has its long side towards north", () => {
    const long = unit(cross(axis, away));
    const up = unit([0, 1, 2].map((i) => north[i] - away[i] * dot(north, away)) as unknown as Vec3);
    expect(Math.abs(dot(long, up))).toBeGreaterThan(0.99);
  });
  it("holds half its light within the 147 parsecs that were measured along its long side, give or take their error", () => {
    const parsecs = (100 * 10 ** (shape[3] / 20) * 0.67) / 3.2616;
    expect(parsecs).toBeGreaterThan(147 - 20);
    expect(parsecs).toBeLessThan(147 + 19);
  });
});

describe("the colour of a galaxy by its type", () => {
  const tint = (kind: number, stage: number) => galaxyRecipe(kind, stage, 50_000, null, () => 0.5).tint;
  it("grows bluer from the round ones over the tight spirals to the loose ones", () => {
    const blue = [tint(1, 0), tint(3, 1), tint(3, 4), tint(3, 7)].map(([r, , b]) => b / r);
    expect(blue).toEqual([...blue].sort((a, b) => a - b));
    expect(new Set(blue).size).toBe(4);
  });
});
