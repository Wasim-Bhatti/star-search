// Study tier: SUPPORTING
//
// The models against what is known without them: published averages, Einstein's numbers for light
// near a black hole, and that nothing measured is ever overwritten by a guess.
//
// Approach and trade-offs:
//   The shaders cannot run here, so the path of light is walked with the same step and the same
//   constant in plain code, and compared with the exact answers. That tests the law, not the
//   drawing; the drawing is looked at in a browser.
import { describe, expect, it } from "vitest";
import { basisFor } from "../camera";
import { Pilot } from "../pilot";
import type { Vec3 } from "../frame";
import { KM_PER_LY } from "../worlds";
import { BEND } from "../gl/hole";
import { galaxyRecipe, guessType, holeRadiusLy } from "./recipe";
import { fillGaps } from "./gaps";
import { squint } from "./show";

const even = (n: number): number => (n * 0.618034) % 1;

describe("a galaxy's recipe", () => {
  it("winds tighter and has more bulge in Sa than in Sd, and none of it in a round one", () => {
    const [sa, sd] = [galaxyRecipe(3, 1, 5e4, null, even), galaxyRecipe(3, 7, 5e4, null, even)];
    expect(sa.pitch).toBeLessThan(sd.pitch / 2);
    expect(sa.bulge).toBeGreaterThan(sd.bulge * 2);
    expect(sa.gas).toBeLessThan(sd.gas);
    expect(galaxyRecipe(1, 0, 5e4, null, even)).toMatchObject({ form: "round", arms: 0, bar: 0, dust: 0, gas: 0 });
    expect(galaxyRecipe(4, 3, 5e4, null, even).bar).toBeGreaterThan(0.15);
  });
  it("uses the measured black hole where there is one, and says so", () => {
    expect(galaxyRecipe(1, 0, 6e4, "Messier 87", even)).toMatchObject({ holeSuns: 6.5e9, holeMeasured: true });
    expect(galaxyRecipe(1, 0, 6e4, "Somewhere", even).holeMeasured).toBe(false);
  });
  it("guesses no black hole in a dwarf, but keeps a measured one", () => {
    expect(galaxyRecipe(1, 0, 1_400, "Somewhere small", even).holeSuns).toBe(0);
    // Antlia II is as wide as a big galaxy, and nearly empty.
    expect(galaxyRecipe(1, 1, 20_000, "Antlia II", even)).toMatchObject({ holeSuns: 0, core: 0, bulgeWide: 0.5 });
    expect(galaxyRecipe(3, 4, 5e4, null, even).holeSuns).toBeGreaterThan(1e6);
    expect(galaxyRecipe(1, 1, 1_400, "Messier 87", even).holeSuns).toBe(6.5e9);
  });
  it("never guesses a ball for one that looks thin", () => {
    for (let i = 0; i < 200; i++) expect(guessType((n) => even(i * 7 + n), 0.2)[0]).not.toBe(1);
  });
  it("fills only what the list leaves open", () => {
    const listed = Int8Array.from([10, 20, 120, 55, 33, 0, 0, 0, 0, 0, 0, 0, 127, 40, 0]);
    const full = fillGaps(listed, () => 1, () => 3e8);
    expect([...full.slice(0, 5)]).toEqual([...listed.slice(0, 5)]);
    expect([...full.slice(10, 14)]).toEqual([...listed.slice(10, 14)]);
    expect(full[8]).toBeGreaterThan(0);
    expect(full[9]).toBeGreaterThan(9);
    expect(full[14]).toBeGreaterThan(9);
    expect(Math.hypot(full[5], full[6], full[7])).toBeCloseTo(127, -1);
  });
  it("guesses a dwarf, not a giant nobody noticed, where one near us has no listed size", () => {
    const near = fillGaps(new Int8Array(5), () => 1, () => 2.6e6);
    expect(100 * 10 ** (near[3] / 20)).toBeLessThan(1_000);
    expect([11, 50]).toContain(near[4]);
    expect(100 * 10 ** (fillGaps(new Int8Array(5), () => 1, () => 3e8)[3] / 20)).toBeGreaterThan(25_000);
  });
  it("dims the glare smoothly on the way in, and never to nothing", () => {
    for (const kind of [1, 2, 3, 4, 5]) {
      const r = galaxyRecipe(kind, 3, 5e4, null, even);
      let last = squint(r, 10);
      expect(last).toBeGreaterThan(0.9);
      for (let reach = 10; reach > 1e-9; reach *= 0.9) {
        const now = squint(r, reach);
        expect(now).toBeGreaterThan(0);
        expect(now / last).toBeGreaterThan(0.6);
        expect(now / last).toBeLessThan(1.15);
        last = now;
      }
    }
  });
});

/** Light sent past a hole of radius 1 at a side distance b: by how much it turns, or null if it falls in. */
function pass(b: number): number | null {
  let [x, y, vx, vy] = [-2000, b, 1, 0];
  const h2 = (x * vy - y * vx) ** 2;
  const push = (dt: number): void => {
    const pull = (BEND * h2) / Math.hypot(x, y) ** 5;
    vx -= dt * pull * x;
    vy -= dt * pull * y;
  };
  for (let i = 0; i < 1e6; i++) {
    const r = Math.hypot(x, y);
    if (r < 1) return null;
    if (r > 2100) break;
    const dt = Math.max(0.004, 0.01 * r) / Math.hypot(vx, vy);
    push(dt / 2);
    x += vx * dt;
    y += vy * dt;
    push(dt / 2);
  }
  return Math.abs(Math.atan2(vy, vx));
}
describe("light near a black hole", () => {
  it("is caught inside 2.6 times its radius, and gets past outside", () => {
    const edge = Math.sqrt(27) / 2;
    expect(pass(edge * 0.99)).toBeNull();
    expect(pass(edge * 1.01)).not.toBeNull();
  });
  it("far out, turns by twice the radius over the distance, which Eddington measured beside the Sun", () => {
    expect(pass(200)! * 200).toBeCloseTo(2, 1);
  });
  it("has an edge 2.95 km from the middle for each Sun", () => {
    expect(holeRadiusLy(1) * KM_PER_LY).toBeCloseTo(2.953, 2);
  });
});

it("the eye's place is exact beside a black hole in another galaxy", () => {
  const at: Vec3 = [3.2e7, -4.1e7, 1.7e7];
  const dist = holeRadiusLy(6.5e9) * 3;
  const pilot = new Pilot({ pose: { focus: at, dist, yaw: 0.6, pitch: 0.2, basis: basisFor([0, 0, 1]) }, radius: 0, floor: dist / 10 });
  const v = pilot.from(at);
  expect(Math.hypot(...v) / dist).toBeCloseTo(1, 9);
});
