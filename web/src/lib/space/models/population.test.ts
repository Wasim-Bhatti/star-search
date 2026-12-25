// Study tier: SUPPORTING
//
// What a family of stars must be like, and the slow, obviously right answers it is checked against.
//
// Approach and trade-offs:
//   Each shortcut in population.ts runs a law backwards by algebra. Here the same laws are used
//   forwards: random tries are kept or thrown away in proportion to the law itself (rejection).
//   That wastes nearly all its work, and nobody can doubt it. The two must agree on shares.
import { describe, expect, it } from "vitest";
import { family, hydrogenYears, lifeOf, newbornMass, plummerRadius, series, turnOff } from "./population";

const N = 40_000;
const share = (xs: readonly number[], under: number): number => xs.filter((x) => x < under).length / xs.length;

/** Keeps a random x from `lo` to `hi` with a chance in proportion to `law`. */
function byRejection(law: (x: number) => number, lo: number, hi: number, most: number, seed: number): number[] {
  const next = series(seed);
  const out: number[] = [];
  while (out.length < N) {
    const x = lo + (hi - lo) * next();
    if (next() * most < law(x)) out.push(x);
  }
  return out;
}

describe("a family of stars", () => {
  it("lies as Plummer's law says", () => {
    const next = series(1);
    const fast = Array.from({ length: N }, () => plummerRadius(next(), 1)).filter((r) => r < 6);
    const law = (r: number): number => r * r * (1 + r * r) ** -2.5;
    const slow = byRejection(law, 0, 6, 0.19, 2);
    for (const r of [0.5, 1, 1.5, 2.5, 4]) expect(share(fast, r)).toBeCloseTo(share(slow, r), 1.7);
  });
  it("holds half its stars inside the listed radius, as seen on the sky", () => {
    const stars = family({ halfLy: 20, years: 1.2e10, count: N, seed: 4, lightest: 0.5 });
    const flat = stars.map((s) => Math.hypot(s.at[0], s.at[1]));
    expect(share(flat, 20)).toBeGreaterThan(0.49);
    expect(share(flat, 20)).toBeLessThan(0.525); // a little over half, because the farthest are left out
  });
  it("has the masses Kroupa counted", () => {
    const next = series(3);
    const fast = Array.from({ length: N }, () => newbornMass(next(), 0.1)).filter((m) => m < 3);
    const law = (m: number): number => (m < 0.5 ? 0.5 ** (1.3 - 2.3) * m ** -1.3 : m ** -2.3);
    const slow = byRejection(law, 0.1, 3, law(0.1), 5);
    for (const m of [0.15, 0.3, 0.5, 0.8, 1.5]) expect(share(fast, m)).toBeCloseTo(share(slow, m), 1.7);
    expect(newbornMass(0, 0.1)).toBeCloseTo(0.1, 9);
    expect(newbornMass(1, 0.1)).toBeCloseTo(100, 4);
  });
  it("loses its heavy stars first: the worked example", () => {
    expect(turnOff(1e8)).toBeCloseTo(6.31, 2);
    expect(hydrogenYears(turnOff(3e9))).toBeCloseTo(3e9, -3);
    expect(lifeOf(6, 1e8)!.kelvin).toBeGreaterThan(9000); // still burning
    expect(lifeOf(6.4, 1e8)!.light).toBeGreaterThan(lifeOf(6.3, 1e8)!.light); // a giant now
    expect(lifeOf(8, 1e8)).toBeNull(); // gone
  });
  it("is blue when young and yellow when old, and the same every time", () => {
    const light = (years: number): number => {
      const stars = family({ halfLy: 5, years, count: 4000, seed: 9, lightest: 0.4 });
      const sum = stars.reduce((a, s) => a + s.light, 0);
      return stars.reduce((a, s) => a + s.light * s.kelvin, 0) / sum;
    };
    expect(light(5e7)).toBeGreaterThan(9000);
    expect(light(1.2e10)).toBeLessThan(5600);
    const f = { halfLy: 5, years: 1e9, count: 50, seed: 7, lightest: 0.4 };
    expect(family(f)).toEqual(family(f));
  });
});
