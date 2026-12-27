// Study tier: SUPPORTING
//
// The rings of Supernova 1987A and the shell of M31N 2008-12a, against numbers that we do not put in.
//
// Approach and trade-offs:
//   The rings were read off a drawing (Tziamtzis and others 2011, figure 5). The same paper gives in its
//   text how far four spots on them are from the blast, and when the flash of light from two of them
//   reached us. Those follow from our rings only if every radius, place and lean is right.
import { describe, expect, it } from "vitest";
import { cross, dot, scaled, skyFrame, unit } from "../camera";
import { length, minus, type Vec3 } from "../frame";
import { fromSky } from "../worlds";
import { beads, onRing, RINGS, shellOf, SHELL, wreckRadius } from "./wrecks";

const NORTH = fromSky(0, 90);
const at = scaled(fromSky(83.8666, -69.2698), 159_362);
const plain: ReturnType<typeof skyFrame> = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const CM = 9.4607e17;

describe("the rings of Supernova 1987A", () => {
  /** Where a ring passes a spot on the sky, given west and north of the blast in light years. */
  const spot = (ring: number, west: number, north: number): Vec3 =>
    Array.from({ length: 3600 }, (_, i) => onRing(RINGS[ring], plain, i / 3600)).reduce((a, b) => (Math.hypot(b[1] - west, b[2] - north) < Math.hypot(a[1] - west, a[2] - north) ? b : a));
  it.each([["M1", 2, -1.43, -0.49, 1.65e18], ["M2", 1, 1.64, 0.66, 2.05e18], ["T1", 2, 1.16, -1.5, 1.92e18], ["T2", 1, -1.06, 1.47, 1.85e18]] as const)("spot %s is as far from the blast as the paper says", (_, ring, west, north, cm) => {
    const p = spot(ring, west, north);
    expect(Math.hypot(p[1] - west, p[2] - north)).toBeLessThan(0.06); // the ring passes there at all
    // why 6%: for T1 and T2 their text and their drawing differ by 5%, while the times of the flash below agree with the drawing.
    expect(Math.abs(length(p) / (cm / CM) - 1)).toBeLessThan(0.06);
  });
  it.each([["T1", 2, 1.16, -1.5, 620], ["T2", 1, -1.06, 1.47, 768]] as const)("the flash from %s comes after the right number of days", (_, ring, west, north, days) => {
    const p = spot(ring, west, north);
    expect(Math.abs(((length(p) - p[0]) * 365.25) / days - 1)).toBeLessThan(0.02); // the way to the ring, less how much nearer to us it is
  });
  it("lie on the sky with north up and west on the right, as in a photograph", () => {
    const [near, west, north] = skyFrame(at, NORTH, 0);
    expect(dot(near, unit(at))).toBeCloseTo(-1, 9);
    expect(dot(north, NORTH)).toBeGreaterThan(0);
    expect(dot(cross(unit(at), north), west)).toBeCloseTo(1, 9); // right is ahead times up
  });
  it("are drawn where they are, with a wreck that has not reached the inner one", () => {
    const all = beads(skyFrame(at, NORTH, 9));
    expect(all.every(Number.isFinite)).toBe(true);
    for (let i = 0; i < all.length; i += 8) expect(Math.hypot(all[i], all[i + 1], all[i + 2])).toBeLessThan(all[i + 7] > 0.5 ? 1.001 : 2.3);
    expect(wreckRadius(-5000)).toBe(0);
    expect(wreckRadius(9857)).toBeCloseTo(0.4, 1); // the end of 2026
    expect(wreckRadius(9857)).toBeLessThan(RINGS[0].radius);
  });
});

describe("the shell of M31N 2008-12a", () => {
  it("is 134 by 90 parsecs on the sky, the long way from north-east to south-west, with the star inside", () => {
    const home: Vec3 = scaled(fromSky(11.3704, 41.9028), 2_441_719);
    const { at: middle, axes: [short, , long], recipe, radiusLy } = shellOf(home, NORTH);
    expect((2 * radiusLy) / 3.2616).toBeCloseTo(134, 6);
    expect((2 * radiusLy * recipe.slim) / 3.2616).toBeCloseTo(90, 6);
    const [, west, north] = skyFrame(home, NORTH, 0);
    expect((Math.atan2(-dot(long, west), dot(long, north)) * 180) / Math.PI).toBeCloseTo(SHELL.turn, 6);
    expect(dot(short, unit(home))).toBeCloseTo(0, 9);
    const star = minus(home, middle);
    expect(Math.hypot(dot(star, short) / (radiusLy * recipe.slim), dot(star, long) / radiusLy)).toBeLessThan(0.5);
  });
});
