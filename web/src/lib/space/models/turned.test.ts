// Study tier: SUPPORTING
//
// Depth out of a photograph: that peeling finds a body whose photograph can be worked out by hand, about a line and about a point.
// Approach and trade-offs: the photograph of an evenly filled ball or shell has a formula (the length of a line inside it),
// so no answer here comes from the program itself. The drawing is looked at in a browser.
import { describe, expect, it } from "vitest";
import { ACROSS, peel, REACH, turned, UP } from "./turned";

/** How long a line that passes `x` from the middle runs inside a ball. */
const inBall = (x: number, radius: number): number => 2 * Math.sqrt(Math.max(0, radius * radius - x * x));
const N = 128;
const picture = (light: (x: number, y: number) => number): number[] => Array.from({ length: N * N }, (_, i) => 255 * Math.min(1, light(((i % N) + 0.5) / 64 - 1, 1 - (Math.floor(i / N) + 0.5) / 64)) ** (1 / 2.2));
const at = (map: Float32Array, h: number, r: number): number => map[2 * (Math.floor(((h / REACH + 1) / 2) * UP) * ACROSS + Math.floor((r / REACH) * ACROSS))];

describe("peeling", () => {
  it("finds a hollow shell in its bright rim", () => {
    const { skins } = peel(Array.from({ length: 60 }, (_, i) => inBall(i + 0.5, 40) - inBall(i + 0.5, 30)));
    for (const i of [2, 10, 20, 27]) expect(Math.abs(skins[i]), `inside, ${i}`).toBeLessThan(0.03);
    for (const i of [32, 35, 37]) expect(skins[i], `in the wall, ${i}`).toBeCloseTo(1, 1);
    expect(skins[45]).toBe(0);
  });
  it("gives back sums that belong to what it found, also where the picture is of nothing round", () => {
    for (const seen of [[1, 1, 1, 1], [0, 0, 5, 0], [3, 0, 0, 0]]) {
      const { skins, sums } = peel(seen);
      expect([...skins, ...sums].every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
      expect(sums[3]).toBeCloseTo(2 * Math.sqrt(16 - 3.5 ** 2) * skins[3], 9);
    }
  });
});

describe("a photograph turned round", () => {
  // Two hollow bulbs, one on each side of the middle, on a line that leans 30 degrees.
  const [c, s] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
  const bulbs = turned(picture((x, y) => { const h = x * c + y * s, r = Math.hypot(Math.abs(h) - 0.4, -x * s + y * c); return inBall(r, 0.35) - inBall(r, 0.25); }), N, { angle: Math.PI / 6, middle: [0, 0], point: false });
  it("about a line has two hollow bulbs, and nothing at the waist", () => {
    for (const h of [-0.4, 0.4]) {
      expect(at(bulbs, h, 0.3)).toBeGreaterThan(5 * at(bulbs, h, 0.1));
      expect(at(bulbs, h, 0.3)).toBeGreaterThan(20 * at(bulbs, h, 0.5));
    }
    expect(at(bulbs, 0, 0.3)).toBeLessThan(0.02 * at(bulbs, 0.4, 0.3));
  });
  it("about a point is the same in every direction", () => {
    const shell = turned(picture((x, y) => inBall(Math.hypot(x, y), 0.7) - inBall(Math.hypot(x, y), 0.6)), N, { angle: 0, middle: [0, 0], point: true });
    expect(at(shell, 0, 0.65)).toBeCloseTo(at(shell, 0.65, 0.01), 0);
    expect(at(shell, 0.46, 0.46)).toBeGreaterThan(5 * at(shell, 0.2, 0.2));
  });
  it("is nothing where the picture is black", () => {
    expect(turned(picture(() => 0), N, { angle: 1, middle: [0.1, 0], point: false }).every((v) => v === 0)).toBe(true);
  });
});
