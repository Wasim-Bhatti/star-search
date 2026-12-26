// Study tier: PLUMBING
//
// Checks the tree of balls (tree.ts) against looking at every thing.
import { expect, test } from "vitest";
import type { Vec3 } from "./frame";
import { grow, LEAF, nearestIn, walk } from "./tree";

/** Even random numbers, the same each time. */
const dice = (seed: number) => () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
/** Things in the open and in crowds a thousand times as dense, as galaxies stand. */
function crowd(n: number, seed: number): { at: Float64Array; size: Float64Array } {
  const roll = dice(seed);
  const hearts = Array.from({ length: 6 }, () => [roll(), roll(), roll()].map((x) => (x - 0.5) * 2000));
  const at = new Float64Array(3 * n);
  for (let i = 0; i < n; i++) {
    const heart = hearts[i % 8];
    for (let a = 0; a < 3; a++) at[3 * i + a] = heart === undefined ? (roll() - 0.5) * 2000 : heart[a] + (roll() - 0.5) * 20;
  }
  return { at, size: Float64Array.from({ length: n }, () => 10 ** (4 * roll())) };
}
const sorted = (list: Iterable<number>): number[] => [...list].sort((a, b) => a - b);

test("every thing is in the tree once, in its own ball, and no ball holds less than it says", () => {
  for (const n of [0, 1, LEAF, LEAF + 1, 5000]) {
    const { at, size } = crowd(n, 7);
    const tree = grow(at, (i) => size[i]);
    expect(sorted(tree.order)).toEqual(Array.from({ length: n }, (_, i) => i));
    let leaves = 0;
    tree.past.forEach((past, b) => {
      expect(past).toBeGreaterThan(b);
      let most = -Infinity;
      for (let k = tree.from[b]; k < tree.to[b]; k++) {
        const i = tree.order[k];
        expect(Math.hypot(at[3 * i] - tree.balls[4 * b], at[3 * i + 1] - tree.balls[4 * b + 1], at[3 * i + 2] - tree.balls[4 * b + 2])).toBeLessThanOrEqual(tree.balls[4 * b + 3] * (1 + 1e-12));
        most = Math.max(most, size[i]);
      }
      expect(tree.most[b]).toBe(most);
      if (past === b + 1) {
        leaves++;
        expect(tree.to[b] - tree.from[b]).toBeLessThanOrEqual(LEAF);
      }
    });
    expect(leaves).toBeLessThanOrEqual(Math.max(1, (2 * n) / LEAF));
  }
});

test("a walk finds what looking at every one finds, and looks at few", () => {
  const { at, size } = crowd(20_000, 3);
  const tree = grow(at, (i) => size[i]);
  const roll = dice(11);
  let looked = 0;
  for (let round = 0; round < 60; round++) {
    const eye: Vec3 = [(roll() - 0.5) * 2500, (roll() - 0.5) * 2500, (roll() - 0.5) * 2500];
    const way = [roll() - 0.5, roll() - 0.5, roll() - 0.5];
    const long = Math.hypot(...way);
    const [wx, wy, wz] = way.map((x) => x / long);
    // Wanted: within a thin cone round one line of sight, and bright enough for its distance.
    const [thin, least] = [0.02, 0.05];
    const wanted = (x: number, y: number, z: number, power: number): boolean => {
      const [along, far] = [x * wx + y * wy + z * wz, x * x + y * y + z * z];
      return along > 0 && far - along * along <= (thin * along) ** 2 && power >= least * far;
    };
    const slow: number[] = [];
    for (let i = 0; i < size.length; i++) if (wanted(at[3 * i] - eye[0], at[3 * i + 1] - eye[1], at[3 * i + 2] - eye[2], size[i])) slow.push(i);
    const quick: number[] = [];
    walk(tree, eye, (x, y, z, r, most) => {
      looked++;
      const [along, far] = [x * wx + y * wy + z * wz, Math.hypot(x, y, z)];
      return along > -r && far * far - along * along <= (thin * (far + r) + r) ** 2 && most >= least * Math.max(0, far - r) ** 2;
    }, (from, to) => {
      for (let k = from; k < to; k++) {
        looked++;
        const i = tree.order[k];
        if (wanted(at[3 * i] - eye[0], at[3 * i + 1] - eye[1], at[3 * i + 2] - eye[2], size[i])) quick.push(i);
      }
    });
    expect(sorted(quick)).toEqual(slow);
  }
  expect(looked / 60).toBeLessThan(20_000 / 20);
});

test("the nearest is the nearest, and one without a place is left out", () => {
  const { at } = crowd(3000, 5);
  at.fill(NaN, 30, 33);
  const tree = grow(at, () => 1);
  expect(tree.order.length).toBe(2999);
  const roll = dice(2);
  for (let round = 0; round < 40; round++) {
    const eye: Vec3 = [(roll() - 0.5) * 3000, (roll() - 0.5) * 3000, (roll() - 0.5) * 3000];
    let slow = Infinity;
    for (let i = 0; i < 3000; i++) if (i !== 10) slow = Math.min(slow, Math.hypot(at[3 * i] - eye[0], at[3 * i + 1] - eye[1], at[3 * i + 2] - eye[2]));
    expect(nearestIn(tree, at, eye)).toBe(slow);
    expect(nearestIn(tree, at, eye, slow / 2)).toBe(slow / 2);
  }
  expect(nearestIn(grow([], () => 1), [], [0, 0, 0])).toBe(Infinity);
});

test("things in one and the same place do not make it hang", () => {
  expect(grow(new Float64Array(3 * 1000).fill(4), () => 1).order.length).toBe(1000);
});
