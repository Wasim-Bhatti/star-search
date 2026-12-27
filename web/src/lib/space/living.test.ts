// Study tier: SUPPORTING
//
// Checks how a star's light becomes movement: the kind of change, the length of a repeat, the dark
// sides and the known pairs.
// Approach and trade-offs: the way from light to dark sides is checked by going forwards. We take the
// answer, look at that half of the star that faces us at each moment, add up its light by brute force,
// and must get the curve back.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dot, scaled, unit } from "./camera";
import type { Vec3 } from "./frame";
import { breath, coolerOf, darkness, FAR_PAIRS, farLife, glowOf, knownCouple, KNOWN_PAIRS, lifeOfOne, mannerOf, orbitBasis, pairKindOf, patches, repeatOf } from "./living";
import { foldOf } from "./models/pair";
import { LY_PER_AU } from "./planets";
import { SUN_RADIUS_LY } from "./worlds";

describe("why a star changes", () => {
  it("follows the catalogue's type, and makes nothing up for the others", () => {
    const of = (types: string[]): (string | null)[] => types.map(mannerOf);
    expect(of(["EA/SD", "EW", "E:", "ELL", "EB/KE"])).toEqual(Array(5).fill("pair"));
    expect(of(["ACV", "BY", "RS", "ROT:", "BY+UV"])).toEqual(Array(5).fill("patches"));
    expect(of(["DCEP", "RRAB"])).toEqual(["breath", "breath"]);
    expect(of(["DSCT", "GDOR", "BCEP"])).toEqual(["waves", "waves", "waves"]);
    expect(of(["UV", "M", "", "EXOR", "VAR", "GCAS"])).toEqual(Array(6).fill(null));
  });
  it("reads from the type how full the stars are", () => {
    expect(["EA/SD", "EW", "EW/KW", "EA", "EA/DM"].map(pairKindOf)).toEqual(["one fills its lobe", "touching", "touching", "apart", "apart"]);
  });
});

describe("one repeat of the light", () => {
  const fold = Uint8Array.from({ length: 50 }, (_, i) => (i === 0 ? 0 : 255));
  it("is ours when both periods agree, and two of ours when the catalogue says twice as long", () => {
    expect(repeatOf(fold, 0.3, 2, 2.01, true)).toMatchObject({ days: 2.01 });
    const two = repeatOf(fold, 0.3, 2, 4, true)!;
    expect(two.light).toHaveLength(100);
    expect([two.light[0], two.light[50], two.light[1]].map((v) => +v.toFixed(3))).toEqual([0.7, 0.7, 1]);
    expect(repeatOf(fold, 0.3, 4, 2, true)!.light).toHaveLength(25);
  });
  it("is none for a pair whose periods do not agree, and ours for a single star", () => {
    expect(repeatOf(fold, 0.3, 2, 3.1, true)).toBeNull();
    expect(repeatOf(fold, 0.3, 2, 3.1, false)).toMatchObject({ days: 2 });
    expect(repeatOf(fold, 0.3, 2, NaN, true)).toBeNull();
  });
});

describe("the dark sides of a turning star", () => {
  it("give the measured curve back when the star is turned and its light added up", () => {
    const curve = Array.from({ length: 50 }, (_, i) => 1 - 0.02 * Math.cos((2 * Math.PI * i) / 50) - 0.008 * Math.cos((4 * Math.PI * i) / 50 - 0.7));
    const dark = darkness(curve);
    const seen = curve.map((_, i) => {
      let [sum, all] = [0, 0];
      for (let j = 0; j < 64; j++) {
        const facing = Math.cos((2 * Math.PI * j) / 64 + (2 * Math.PI * i) / 50);
        if (facing > 0) [sum, all] = [sum + facing * dark[j], all + facing];
      }
      return -sum / all;
    });
    const steady = (v: number[]): number[] => {
      const mean = v.reduce((a, b) => a + b, 0) / v.length;
      const size = Math.hypot(...v.map((x) => x - mean));
      return v.map((x) => (x - mean) / size);
    };
    const [a, b] = [steady(curve), steady(seen)];
    expect(a.reduce((s, v, i) => s + v * b[i], 0)).toBeGreaterThan(0.995);
  });
  it("hold the patches, which are the same on every visit", () => {
    const dark = darkness(Array.from({ length: 50 }, (_, i) => 1 - 0.1 * Math.cos((2 * Math.PI * i) / 50)));
    const spots = patches(dark, 7, 0.34);
    expect(patches(dark, 7, 0.34)).toEqual(spots);
    let towards = 0;
    for (let i = 0; i < 14; i++) {
      const [x, y, z, wide] = spots.subarray(4 * i, 4 * i + 4);
      expect(Math.hypot(x, y, z)).toBeCloseTo(1, 5);
      expect(wide).toBeGreaterThan(0.1);
      towards += x / 14;
    }
    expect(towards).toBeGreaterThan(0.35); // longitude 0 faces us in the dimmest moment
  });
});

it("a breathing star is widest after its bright half, and swells by less than a fifth", () => {
  const light = Array.from({ length: 100 }, (_, i) => 1 + 0.2 * Math.sin((2 * Math.PI * i) / 100));
  const wide = breath(light);
  expect(Math.abs(wide.indexOf(Math.max(...wide)) - 50)).toBeLessThanOrEqual(1);
  expect([Math.min(...wide), Math.max(...wide)]).toEqual([-1, 1]);
  const star = { radiusSuns: 40, kelvin: 6000 } as Parameters<ReturnType<typeof lifeOfOne>["look"]>[1];
  const sizes = [0, 0.25, 0.5, 0.75].map((p) => lifeOfOne("breath", light, 5, "DCEP", "s1").look({ light: 1 } as never, star, p).star.radiusSuns);
  expect(Math.max(...sizes) / Math.min(...sizes)).toBeLessThan(1.2);
});

describe("pairs that others have measured", () => {
  it("Algol loses about two thirds of its light, as seen for centuries", () => {
    const { pair, kind } = knownCouple(KNOWN_PAIRS[14576]);
    const fold = foldOf(pair, 200);
    const left = Math.min(...fold) / Math.max(...fold);
    // 2.1 to 3.4 magnitudes in green light is 30%; in TESS's red the cool star gives more, and a third star, not drawn, more still.
    expect(left).toBeGreaterThan(0.25);
    expect(left).toBeLessThan(0.55);
    expect(kind).toBe("one fills its lobe");
  });
  it("Spica and Capella do not hide each other", () => {
    for (const hip of [65474, 24608, 65378]) {
      const { hot, cool, tilt } = knownCouple(KNOWN_PAIRS[hip]).pair;
      expect(tilt).toBeGreaterThan(hot + cool);
    }
  });
  it("a pair's weights, distance and year agree by Kepler's third law", () => {
    for (const [hip, k] of Object.entries(KNOWN_PAIRS)) {
      const years = k.days / 365.25, apart = k.apart / 215.03; // from Suns' half widths to the Earth's distance
      expect(apart ** 3 / years ** 2 / (k.suns[0] + k.suns[1]), hip).toBeCloseTo(1, 1);
    }
  });
  it("Menkalinan's two stars pass before each other, by a little", () => {
    const { hot, cool, tilt } = knownCouple(KNOWN_PAIRS[28360]).pair;
    expect(tilt).toBeLessThan(hot + cool);
    expect(tilt).toBeGreaterThan(hot - cool);
  });
  it("the heat of the cool star follows from its glow, and back", () => {
    for (const cool of [3500, 5000, 9000]) expect(coolerOf(glowOf(cool, 12_000), 12_000)).toBeCloseTo(cool, 3);
  });
  it("the orbit is tilted to our line of sight as measured", () => {
    const place: Vec3 = [30, -60, 12];
    const [across, towards, pole] = orbitBasis(place, 0.3, "s5");
    const home = unit(scaled(place, -1));
    expect(dot(pole, home)).toBeCloseTo(0.3, 9);
    expect(dot(across, home)).toBeCloseTo(0, 9);
    expect(dot(towards, home)).toBeGreaterThan(0.9);
    expect(dot(across, pole)).toBeCloseTo(0, 9);
  });
});

describe("the pairs in other galaxies", () => {
  const { stars } = JSON.parse(readFileSync("public/data/space/far-stars/named.json", "utf8")) as { stars: { gaia: string | null; name: string }[] };
  it.each(Object.entries(FAR_PAIRS))("%s is a star with a story, and its numbers obey Kepler's third law", (gaia, k) => {
    expect(stars.filter((s) => s.gaia === gaia)).toHaveLength(1);
    // Weights, time and distance come from different columns of a paper, so a wrong digit in any of them shows here.
    const au = Math.cbrt((k.suns[0] + k.suns[1]) * (k.days / 365.25) ** 2);
    expect((k.apart * SUN_RADIUS_LY) / LY_PER_AU / au).toBeCloseTo(1, 1);
    expect(k.wide[0] + k.wide[1]).toBeLessThan(k.apart);
  });
  it("shows two stars, and the one behind loses its glare", () => {
    const life = farLife("4690516883290136832", [0, 0, 1e5])!; // HD 5980, seen nearly along its orbit
    const [from, far] = [[0, 0, 1] as const, life.radiusLy! * 4];
    const side = life.both!([from[0] * far, from[1] * far, from[2] * far], 0.25);
    expect(side.map((x) => x.open)).toEqual([1, 1]);
    const dip = life.both!([0, 0, far], 0);
    expect(dip[1].open).toBeLessThan(0.7);
    expect(farLife("1", [1, 0, 0])).toBeNull();
    expect(farLife(null, [1, 0, 0])).toBeNull();
  });
});
