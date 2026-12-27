// Study tier: PLUMBING
//
// Checks what a pointer finds (pointing.ts) against looking at everything drawn.
import { describe, expect, it } from "vitest";
import { lookOf, GALAXY_UP, project } from "./camera";
import type { Vec3 } from "./frame";
import { USUAL } from "./gl/points";
import { beyondTheStars, Finder, type Sheet } from "./pointing";
import { grow } from "./tree";

const dice = (seed: number) => () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const sheet: Sheet = { look: lookOf({ focus: [0, 0, 0], dist: 100, yaw: 0.7, pitch: 0.3, basis: GALAXY_UP }), focal: 2.14, width: 1600, height: 900, shift: [0.1, -0.05] };
const same = (a: number, b: number): boolean => a === b;
/** Where a place is drawn, in pixels. */
function drawn(at: Vec3): { x: number; y: number; depth: number } {
  const s = project(sheet.look, sheet.focal, at);
  return { x: 800 * 1.1 + s.x * 450, y: 450 * 1.05 - s.y * 450, depth: s.depth };
}

describe("what is under the pointer", () => {
  const roll = dice(9);
  const n = 30_000;
  const at = Float32Array.from({ length: 3 * n }, () => (roll() - 0.5) * 160);
  const power = Float32Array.from({ length: n }, () => 10 ** (-4 * roll()));
  const tree = grow(at, (i) => power[i]);
  const placeOf = (i: number): Vec3 => [at[3 * i], at[3 * i + 1], at[3 * i + 2]];
  const exposure = { reach: 100, gain: 0.05 };
  const lightOf = (i: number): number => {
    const p = placeOf(i);
    return (exposure.gain * power[i] * 100 ** 2) / ((p[0] - sheet.look.eye[0]) ** 2 + (p[1] - sheet.look.eye[1]) ** 2 + (p[2] - sheet.look.eye[2]) ** 2);
  };

  it("is found among thirty thousand stars, the same ones as by looking at each", () => {
    let [most, hits] = [0, 0];
    for (let round = 0; round < 80; round++) {
      const [px, py] = [roll() * 1600, roll() * 900];
      const finder = new Finder<number>(sheet, px, py, 24, same);
      finder.points({ tree, at, light: (i) => power[i], exposure }, (i) => i);
      const slow = Array.from({ length: n }, (_, i) => i).flatMap((i) => {
        const s = drawn(placeOf(i));
        const seen = lightOf(i) ** USUAL;
        const score = Math.hypot(s.x - px, s.y - py) - Math.min(8, 4 * Math.log10(1 + 10 * seen));
        return s.depth > 0 && seen >= 0.03 && lightOf(i) < 1 && score < 24 ? [{ i, score }] : [];
      }).sort((a, b) => a.score - b.score).slice(0, 12);
      const quick = finder.found.filter((f) => lightOf(f.target) < 1);
      expect(quick.slice(0, 5).map((f) => f.target)).toEqual(slow.slice(0, Math.min(5, quick.length)).map((s) => s.i));
      most = Math.max(most, finder.looked);
      hits += finder.found.length;
    }
    expect(hits).toBeGreaterThan(80);
    expect(most).toBeLessThan(n / 8);
  });

  it("leaves out what is too faint in this exposure, and what something hides", () => {
    const [i] = Array.from({ length: n }, (_, k) => k).filter((k) => drawn(placeOf(k)).depth > 0).sort((a, b) => lightOf(b) - lightOf(a));
    const { x, y } = drawn(placeOf(i));
    const find = (gain: number, left?: () => number): number[] => {
      const finder = new Finder<number>(sheet, x, y, 24, same);
      finder.points({ tree, at, light: (k) => power[k], exposure: { ...exposure, gain }, left }, (k) => k);
      return finder.found.map((f) => f.target);
    };
    expect(find(0.05)[0]).toBe(i);
    expect(find(1e-9)).toEqual([]);
    expect(find(0)).toEqual([]);
    expect(find(0.05, () => 1e-6)).toEqual([]);
  });

  it("sees no farther than a world it points at", () => {
    const behind: Vec3 = [0, 0, 0];
    const { eye } = sheet.look;
    const world: Vec3 = [eye[0] / 2, eye[1] / 2, eye[2] / 2];
    const { x, y } = drawn(behind);
    const find = (radius: number, off = 0): string[] => {
      const finder = new Finder<string>(sheet, x + off, y, 24, (a, b) => a === b);
      finder.hide(world, radius);
      finder.offer(world, radius, 0, () => "world");
      finder.offer(behind, 0, 0, () => "behind");
      return finder.found.map((f) => f.target);
    };
    expect(find(5)).toEqual(["world"]);
    expect(find(0.01).sort()).toEqual(["behind", "world"]); // a speck hides nothing
    expect(find(1, 23)).toContain("behind"); // the pointer is beside it
  });

  it("means the small thing before the wide one when it points at the small one's middle", () => {
    const finder = new Finder<string>(sheet, drawn([0, 0, 0]).x, drawn([0, 0, 0]).y, 24, (a, b) => a === b);
    finder.offer([10, 5, 0], 40, 0, () => "wide");
    finder.offer([0, 0, 0], 2.5, 0, () => "small");
    expect(finder.found.map((f) => f.target)).toEqual(["small", "wide"]);
  });

  it("means what is in a thing that fills the picture, and the thing itself where nothing else is", () => {
    // Inside another galaxy every click used to mean the whole galaxy: none of its stars could be picked.
    const star: Vec3 = [3, 2, 1];
    const { x, y } = drawn(star);
    const find = (off: number, radius: number): string => {
      const finder = new Finder<string>(sheet, x + off, y, 20, (a, b) => a === b);
      finder.offer([0, 0, 0], radius, 0, () => "galaxy");
      finder.offer(star, 0, 4, () => "star");
      return finder.found[0].target;
    };
    for (const radius of [45, 80, 400]) expect([0, 6, 12].map((off) => find(off, radius)), `${radius}`).toEqual(["star", "star", "star"]);
    expect(find(60, 80)).toBe("galaxy");
  });

  it("means a near star before a galaxy far behind it, unless the galaxy is what you point at", () => {
    // At Andromeda's edge half the clicks beside a star used to pick a galaxy 500 million light years behind it.
    const { eye } = sheet.look; // 100 light years from the middle
    const [near, far]: [Vec3, Vec3] = [[3, 2, 1], [-3 * eye[0], -3 * eye[1], 60 - 3 * eye[2]]];
    const [a, b] = [drawn(near), drawn(far)];
    const find = (x: number, y: number, backdrop: number): string => {
      const finder = new Finder<string>(sheet, x, y, 1e4, (p, q) => p === q);
      finder.backdrop = backdrop;
      finder.offer(near, 0, 0, () => "star");
      finder.offer(far, 0, 0, () => "galaxy");
      return finder.found[0].target;
    };
    const apart = Math.hypot(b.x - a.x, b.y - a.y);
    const at = (px: number): [number, number] => [b.x + ((a.x - b.x) / apart) * px, b.y + ((a.y - b.y) / apart) * px];
    expect(apart).toBeGreaterThan(12);
    expect(find(...at(apart / 2 - 2), Infinity)).toBe("galaxy");
    expect(find(...at(apart / 2 - 2), 200)).toBe("star");
    expect(find(...at(0), 200)).toBe("galaxy");
  });

  it("does not circle a galaxy far behind the stars one flies among", () => {
    expect(beyondTheStars(11_650, 27e6)).toBe(true); // the Whirlpool Galaxy, from inside Andromeda
    expect(beyondTheStars(300, 2.5e6)).toBe(true); // Andromeda, from the stars near the Sun
    expect(beyondTheStars(11_650, 40_000)).toBe(false); // a star across the same galaxy
    expect(beyondTheStars(260_000, 27e6)).toBe(false); // from outside a galaxy one turns to any other
  });

  it("names a thing once, and works out only a dozen", () => {
    const finder = new Finder<string>(sheet, 800, 450, 1e4, (a, b) => a === b);
    let made = 0;
    for (let i = 0; i < 40; i++) finder.offer([i / 40, 0, 0], 0, 0, () => (made++, `t${i % 20}`));
    expect(new Set(finder.found.map((f) => f.target)).size).toBe(finder.found.length);
    expect(finder.found.length).toBeLessThanOrEqual(12);
    expect(made).toBeLessThanOrEqual(40);
    finder.found.reduce((a, b) => (expect(b.score).toBeGreaterThanOrEqual(a.score), b));
  });
});
