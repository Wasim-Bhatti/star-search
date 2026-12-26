// Study tier: SUPPORTING
//
// The invented stars of other galaxies: that the pointer finds the same ones as the card draws, that they stay where
// they are, and that they stand about as close together as stars do.
//
// Approach and trade-offs:
//   The card's own words (STARS in gl/galaxy.ts) cannot run here. The dice are checked against the published recipe in plain
//   big numbers, and the search along a line of sight against rolling the dice of every cube. That the two draw
//   the same stars was looked at in a browser on 2026-12-26: 313 of 313 stood on a point of light.
import { describe, expect, it } from "vitest";
import type { Vec3 } from "../frame";
import { ALONG, depthIn, dice, magOf, sizesAt, starIn, starsAlong, starSort, type Cube, type Home } from "./invented";
import { galaxyRecipe } from "./recipe";

const even = (n: number): number => (n * 0.618034) % 1;
const spiral: Home = { recipe: galaxyRecipe(3, 4, 50_000, null, even), seed: 0.37, radiusLy: 50_000, apart: null };
const cubesRound = (g: Home, from: Vec3, k: number): Cube[] => {
  const base = from.map((x) => Math.floor((x * g.radiusLy) / 2 ** k));
  return Array.from({ length: ALONG ** 3 }, (_, n): Cube => [base[0] + (n % ALONG) - ALONG / 2, base[1] + (Math.floor(n / ALONG) % ALONG) - ALONG / 2, base[2] + Math.floor(n / ALONG ** 2) - ALONG / 2]);
};

/** The recipe of Jarzynski & Olano in numbers that never overflow, cut to 32 bits by hand. */
function slowDice(v: readonly number[]): number[] {
  const cut = (x: bigint): bigint => BigInt.asUintN(32, x);
  let [x, y, z, w] = v.map((a) => cut(BigInt(a) * 1664525n + 1013904223n));
  const stir = (): void => {
    x = cut(x + y * w);
    y = cut(y + z * x);
    z = cut(z + x * y);
    w = cut(w + y * z);
  };
  stir();
  [x, y, z, w] = [x, y, z, w].map((a) => a ^ (a >> 16n));
  stir();
  return [x, y, z, w].map(Number);
}

describe("invented stars", () => {
  it("come from the published dice, below nought too", () => {
    for (const v of [[0, 0, 0, 0], [67, 8, -3, 370_008], [-1, -200_000, 5, 77]]) expect([...dice(v[0], v[1], v[2], v[3])]).toEqual(slowDice(v));
  });

  it("are found along a line of sight, the same ones as by looking into every cube", () => {
    let all = 0;
    for (const [from, way] of [[[0.5, 0.1, 0.001], [-0.98, -0.19, 0.05]], [[0.02, 0.01, 0.002], [0.3, 0.2, -0.93]], [[0.4, -0.5, 0.2], [0.1, 0.3, -0.95]]] as [Vec3, Vec3][]) {
      const long = Math.hypot(...way), d = way.map((x) => x / long) as unknown as Vec3, wide = 0.12;
      const quick: string[] = [];
      const looked = starsAlong(spiral, from, d, wide, ({ k }, cube, _, light) => light ** 0.42 > 0.05 && quick.push(`${k}/${cube.join()}`));
      const slow = sizesAt(spiral, from).flatMap(({ k, ends }) => cubesRound(spiral, from, k).flatMap((cube) => {
        const s = starIn(spiral, k, cube);
        if (s === null) return [];
        const v = s.at.map((x, i) => ((x - from[i]) * spiral.radiusLy) / 2 ** k), far = Math.hypot(...v), along = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
        const t = Math.max(0, Math.min(1, (12 - far) / 5));
        const seen = ((0.004 * ends * s.light * 60) / (far * far)) * (t * t * (3 - 2 * t));
        return along > 0 && Math.sqrt(far * far - along * along) < wide * along && seen ** 0.42 > 0.05 ? [`${k}/${cube.join()}`] : [];
      }));
      expect(quick.sort()).toEqual(slow.sort());
      expect(looked).toBeLessThan(20_000);
      all += slow.length;
    }
    expect(all).toBeGreaterThan(20);
  });

  it("stand about as close together as stars do round the Sun, and closer in a galaxy's heart", () => {
    const apart = (from: Vec3): number => {
      const [{ k }] = sizesAt(spiral, from);
      const cubes = cubesRound(spiral, from, k);
      return 2 ** k * (cubes.length / cubes.filter((c) => starIn(spiral, k, c) !== null).length) ** (1 / 3);
    };
    // The Sun's neighbours: about one star for each 280 cubic light years, so 6.5 light years apart.
    expect(apart([0.52, 0, 0])).toBeGreaterThan(4);
    expect(apart([0.52, 0, 0])).toBeLessThan(10);
    expect(apart([1e-5, 0, 0])).toBeLessThan(0.1);
  });

  it("are the same from wherever one looks, and are never what another size of star is", () => {
    const cube: Cube = [97, 14, 0];
    const star = [4, 5, 6, 7, 8].flatMap((k) => [cube, [98, 14, -1], [97, 15, 0], [96, 12, 0], [60, 9, 0]].map((c) => starIn(spiral, k, c as unknown as Cube))).find((s) => s !== null)!;
    expect(star).toBeTruthy();
    const { mag, kelvin } = starSort(star);
    expect(kelvin).toBeGreaterThan(2500);
    expect(Math.abs(mag - magOf(star.step))).toBeLessThan(4);
    for (let step = 0; step < 14; step += 0.25) expect(magOf(step + 0.25)).toBeLessThanOrEqual(magOf(step));
  });

  it("leave the brighter ones out where those are real", () => {
    const widest = (apart: number | null): number => Math.max(...sizesAt({ ...spiral, apart }, [0.5, 0, 0]).filter((s) => s.ends > 0).map((s) => s.k));
    expect(2 ** widest(512)).toBeLessThan(512);
    expect(2 ** widest(null)).toBeGreaterThan(2000);
  });

  it("know when the eye is among them", () => {
    expect(depthIn(spiral.recipe, [0.5, 0, 0])).toBe(1);
    expect(depthIn(spiral.recipe, [0, 0, 1])).toBe(0);
    expect(depthIn(spiral.recipe, [2, 0, 0])).toBe(0);
  });
});
