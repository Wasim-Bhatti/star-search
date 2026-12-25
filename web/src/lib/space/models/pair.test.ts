// Study tier: SUPPORTING
//
// Tests of the pair of stars worked out from its light (pair.ts, CORE).
//
// Approach and trade-offs:
//   Every fast sum is held against a slow one that is plainly right: the shared area against counting
//   small squares, the lobe against walking up the pull of two stars, the light against adding up
//   both discs piece by piece. The fit is tested on light made from pairs that we chose, and then on
//   Algol's real light, where two telescopes have measured the answer (Baron and others 2012).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { foldOf, fitPair, lobe, pairLight, pairPlace, sharedArea, type Pair } from "./pair";

const ROUND: Pair = { hot: 0.2, cool: 0.26, tilt: 0.12, glow: 0.3, squash: 0, weights: 0.3 };

/** The slow way: cut the sky into small squares and ask of each which star is seen there. */
function slowLight(p: Pair, phase: number, n = 700): number {
  const [x, z] = pairPlace(p.squash, phase);
  const [cx, cy] = [x, z * p.tilt];
  let [seen, whole] = [0, 0];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const [u, v] = [((i + 0.5) / n) * 3.4 - 1.7, ((j + 0.5) / n) * 3.4 - 1.7];
    const hot = u * u + v * v < p.hot ** 2;
    const cool = (u - cx) ** 2 + (v - cy) ** 2 < p.cool ** 2;
    whole += (hot ? 1 : 0) + (cool ? p.glow : 0);
    seen += hot && cool ? (z > 0 ? p.glow : 1) : hot ? 1 : cool ? p.glow : 0;
  }
  return seen / whole;
}

describe("the area two discs share", () => {
  it("is none when apart, the smaller disc when inside, and the same whichever comes first", () => {
    expect(sharedArea(1, 2, 3)).toBe(0);
    expect(sharedArea(1, 2, 0.5)).toBeCloseTo(Math.PI, 12);
    expect(sharedArea(0.3, 0.7, 0.8)).toBeCloseTo(sharedArea(0.7, 0.3, 0.8), 12);
  });
  it("agrees with counting squares", () => {
    for (const [a, b, d] of [[1, 1, 1], [1, 0.4, 0.8], [0.5, 0.9, 1.2]]) {
      const n = 1500;
      let count = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const [x, y] = [((i + 0.5) / n) * 4 - 2, ((j + 0.5) / n) * 4 - 2];
        if (x * x + y * y < a * a && (x - d) ** 2 + y * y < b * b) count++;
      }
      expect(sharedArea(a, b, d)).toBeCloseTo((count * 16) / n ** 2, 2);
    }
  });
});

describe("the orbit", () => {
  it("puts the cool star in front at the start, and behind half a turn later when round", () => {
    expect(pairPlace(0, 0)[0]).toBeCloseTo(0, 12);
    expect(pairPlace(0, 0)[1]).toBeCloseTo(1, 12);
    expect(pairPlace(0, 0.5)[1]).toBeCloseTo(-1, 12);
  });
  it("moves the second dip off the half when squashed, by 2/pi of the squash", () => {
    const behind = Array.from({ length: 10_000 }, (_, i) => i / 10_000).filter((f) => pairPlace(0.05, f)[1] < 0);
    const second = behind.reduce((a, f) => (Math.abs(pairPlace(0.05, f)[0]) < Math.abs(pairPlace(0.05, a)[0]) ? f : a), behind[0]);
    expect(second).toBeCloseTo(0.5 + (2 * 0.05) / Math.PI, 3);
  });
});

describe("the lobe", () => {
  it("agrees with the volume inside the last surface that belongs to one star", () => {
    // Slow: the pull of two stars and of the turning, from the crossing point between them.
    for (const own of [0.3, 1, 3]) {
      const other = 1 / own;
      const pull = (x: number, r2: number) => 1 / Math.sqrt(x * x + r2) + other * (1 / Math.sqrt((1 - x) ** 2 + r2) - x);
      const turning = (x: number, y2: number) => ((1 + other) / 2) * (x * x + y2);
      let x1 = 0.5;
      let least = Infinity;
      for (let x = 0.05; x < 0.95; x += 1e-4) { const v = pull(x, 0) + turning(x, 0); if (v < least) [least, x1] = [v, x]; }
      const n = 120;
      let count = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
        const [x, y, z] = [i, j, k].map((v) => ((v + 0.5) / n) * 1.6 - 0.8);
        if (x < x1 && x > -x1 - 0.3 && Math.hypot(y, z) < 0.7 && Math.hypot(x, y, z) < 0.75 && pull(x, y * y + z * z) + turning(x, y * y) > least) count++;
      }
      const radius = Math.cbrt((count * (1.6 / n) ** 3 * 3) / (4 * Math.PI));
      expect(Math.abs(lobe(own) / radius - 1)).toBeLessThan(0.02);
    }
  });
});

describe("the light of a pair", () => {
  it("agrees with adding up both discs piece by piece", () => {
    const round = { ...ROUND, weights: 1 };
    for (const phase of [0, 0.03, 0.06, 0.25, 0.47, 0.5]) {
      const pulled = pairLight(round, phase);
      const [x, z] = pairPlace(0, phase);
      const [h, c] = [round.hot ** 2, round.cool ** 2 * round.glow];
      const tides = (1.3 * (1 - round.tilt ** 2) * (2 * x * x - 1) * (h * round.hot ** 3 + c * round.cool ** 3)) / (h + c);
      expect(Math.hypot(x, z)).toBeCloseTo(1, 9);
      expect(pulled - tides).toBeCloseTo(slowLight(round, phase), 2);
    }
  });
});

describe("the fit", () => {
  it("finds the light of a pair that we made up, and nearly the pair itself", () => {
    const { pair, off } = fitPair(foldOf(ROUND, 50), "apart");
    expect(off).toBeLessThan(0.004);
    expect(pair.hot + pair.cool).toBeCloseTo(ROUND.hot + ROUND.cool, 1);
    expect(pair.glow).toBeCloseTo(ROUND.glow, 1);
  });
  it("finds a squashed orbit from a second dip that comes late", () => {
    const { pair, off } = fitPair(foldOf({ ...ROUND, squash: 0.12 }, 50), "apart");
    expect(pair.squash).toBeCloseTo(0.12, 1);
    expect(off).toBeLessThan(0.006);
  });
  it("gets Algol's shape from our own light curve of it", () => {
    const dir = new URL("../../../../public/data/map/", import.meta.url);
    const { stars } = JSON.parse(readFileSync(new URL("light_features.json", dir), "utf8")) as { stars: Record<string, { period_d: number | null; amplitude: number }> };
    const tics = Object.keys(stars).map(Number).filter((t) => stars[t].period_d !== null).sort((a, b) => a - b);
    const algol = tics.find((t) => stars[t].amplitude === 0.338109 || (Math.abs(stars[t].period_d! - 2.8653) < 1e-4 && stars[t].amplitude > 0.3))!;
    const at = tics.indexOf(algol) * 50;
    const bytes = readFileSync(new URL("folds.bin", dir)).subarray(at, at + 50);
    const light = Array.from(bytes, (b) => 1 - stars[algol].amplitude * (1 - b / 255));
    const { pair, off } = fitPair(light, "one fills its lobe");
    // Measured: 2.73 and 3.48 Suns wide, 13.3 Suns apart, tilted 8.7 degrees off our line.
    expect(off).toBeLessThan(0.02);
    expect(Math.abs(pair.hot / (2.73 / 13.3) - 1)).toBeLessThan(0.25);
    // Algol has a third star, whose steady light makes the dip shallower. Two stars alone can only
    // explain that by a cool star that is too small, so here the fit is a third off, and known to be.
    expect(pair.cool / (3.48 / 13.3)).toBeGreaterThan(0.6);
    expect(pair.cool / (3.48 / 13.3)).toBeLessThan(1.1);
    expect(Math.abs(Math.asin(pair.tilt) * 57.3 - 8.7)).toBeLessThan(5);
  });
});
