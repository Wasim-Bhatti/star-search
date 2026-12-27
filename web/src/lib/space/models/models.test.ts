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
import { SAMPLE, sampleOf } from "./invented";
import { discKelvin, galaxyRecipe, guessType, holeRadiusLy } from "./recipe";
import { fillGaps } from "./gaps";
import { followed, heartOf, nextHeroes, outshines, reachesIn, squint, type GalaxyModel, type Hero } from "./show";
import { drawnWidth } from "../gl/discs";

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
  it("has a disc as hot as the law of a thin disc says, worked out here from the start in grams and centimetres", () => {
    const [G, c, sigma, sun] = [6.674e-8, 2.998e10, 5.67e-5, 1.989e33];
    for (const suns of [5e6, 1e8, 1e9, 6.6e10]) {
      const edge = (6 * G * suns * sun) / c ** 2; // three radii of the hole: nearer in, no circle is stable
      const eaten = (0.05 * 1.26e38 * suns) / (0.0572 * c ** 2); // a twentieth of the most, with 5.7% of it turned into light
      const slow = 0.488 * ((3 * G * suns * sun * eaten) / (8 * Math.PI * edge ** 3 * sigma)) ** 0.25;
      expect(discKelvin(suns) / slow, String(suns)).toBeCloseTo(1, 1);
    }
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

describe("how wide a galaxy is drawn", () => {
  it("never shrinks as you come nearer, and is true from a million light years on", () => {
    let last = 0;
    for (let far = 1e10; far > 1e5; far *= 0.99) {
      const angle = drawnWidth(far, far) / far;
      expect(angle, `${far}`).toBeGreaterThan(last);
      last = angle;
    }
    expect(drawnWidth(999_999, 999_999)).toBe(1);
    expect(drawnWidth(5e7, 1e5), "from beside a galaxy all are as wide as they are").toBe(1);
  });
});

describe("the heart of a quasar", () => {
  it("outshines its galaxy by as much as was measured", () => {
    expect(outshines(2.5e10, 50_000)).toBeCloseTo(1, 9);
    expect(outshines(10 ** (0.4 * (4.65 + 26.4)), 90_000)).toBeCloseTo(32, -1); // absolute magnitude -26.4, a common one
    expect(outshines(0, 50_000)).toBe(0);
  });
  it("is drawn brighter and leaves less of its galaxy the more it sends, and changes nothing where there is none", () => {
    expect(heartOf(0)).toEqual({ light: 0, round: 1 });
    let last = heartOf(0);
    for (const times of [0.5, 2, 7, 30, 200, 5000]) {
      const now = heartOf(times);
      expect(now.light).toBeGreaterThan(last.light - 1e-9);
      expect(now.round).toBeLessThanOrEqual(last.round);
      expect(now.round).toBeGreaterThanOrEqual(0.1);
      last = now;
    }
  });
});

describe("models that come and go", () => {
  const model = (index: number, radiusLy: number): GalaxyModel => ({ index, radiusLy, at: [0, 0, 0] }) as unknown as GalaxyModel;
  const [a, b, c, d] = [1, 2, 3, 4].map((i) => model(i, 40_000 + i));
  it("grow and fade by the clock, never more than three at once, and never by a leap", () => {
    let heroes: readonly Hero[] = [];
    const share = (m: GalaxyModel): number => heroes.find((h) => h.model === m)?.share ?? 0;
    for (let i = 0; i < 120; i++) {
      const before = [a, b, c, d].map(share);
      // The four take turns, as in a crowd that one flies through.
      const wanted = i < 40 ? [a, b, c] : i < 45 ? [a, b, d] : i < 50 ? [a, b, c] : [d, b, c];
      heroes = nextHeroes(heroes, wanted, () => 1e6, 1500 * 2, 1e6, 1 / 60);
      expect(heroes.length).toBeLessThanOrEqual(3);
      [a, b, c, d].forEach((m, k) => expect(Math.abs(share(m) - before[k])).toBeLessThan(0.1));
    }
    expect([a, b, c, d].map((m) => share(m) > 0)).toEqual([false, true, true, true]);
  });
  it("are as wide as this picture asks and not the last one", () => {
    const far = nextHeroes([], [a], () => 2e6, 1000, 2e6, 0);
    const near = nextHeroes(far, [a], () => 1.9e6, 1000, 1.9e6, 1 / 60);
    expect(near[0].radiusLy / 1.9e6).toBeGreaterThan(far[0].radiusLy / 2e6);
    expect(far[0].grown).toBe(1); // no time passes, so nothing fades
  });
});

describe("passing one galaxy on the way to another", () => {
  it("keeps the model of a galaxy that one is in, wherever one looks", () => {
    expect(reachesIn(-1, 0.7, 1 / 0.85)).toBe(true); // in Andromeda, with its middle behind the eye. Its model went, and its flat picture was a fog
    expect(reachesIn(-1, 0.7, 0.5)).toBe(false);
    expect(reachesIn(Math.cos(0.9), 0.7, 0.2)).toBe(true); // its middle is just outside the picture
    expect([0, 0.5].map((own) => reachesIn(Math.cos(1.1), 0.7, 0.1, own))).toEqual([false, true]); // the Antennae, of which only a tail is in the picture
  });
  it("follows the widest in view and not the one that is looked at, and nothing from inside", () => {
    const companion = { radiusLy: 4000, far: 12, share: 1 };
    const [outside, inside] = [2, 0.9].map((far) => followed([companion, { radiusLy: 76_000, far, share: 1 }]));
    expect(outside.of).toBe(1);
    expect(outside.near).toBe(4000 * (12 - 0.9)); // the companion shifts against it
    expect(inside).toEqual({ of: -1, near: 0.02 * 76_000 });
    expect(followed([{ ...companion, share: 0 }, { radiusLy: 76_000, far: 2, share: 1 }]).near).toBe(76_000 * 4); // one that is not drawn says nothing
  });
});

describe("pale dwarf galaxies", () => {
  const plain = { recipe: { pale: 1 }, radiusLy: 2000 } as Parameters<typeof sampleOf>[0];
  it("have fewer bright stars the smaller they are, and other galaxies all of them", () => {
    const [small, large] = [1500, 9000].map((radiusLy) => sampleOf({ recipe: { ...plain.recipe, pale: 0.05 }, radiusLy }));
    expect(large).toBe(SAMPLE);
    expect(small).toBeLessThan(SAMPLE / 20);
    expect(small).toBeGreaterThan(300);
    expect(sampleOf(plain)).toBe(SAMPLE);
  });
});
