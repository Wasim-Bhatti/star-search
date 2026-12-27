// Study tier: SUPPORTING
//
// Real places in other galaxies. What is tried: that a place lands where it came from (we put one on a disc, look at it from
// home, and must find it again), that nothing is promised where the depth is a guess, and that the shipped lists keep
// their rules: every number in a story stands in the sentence it rests on, and every galaxy named is on the map.
//
// Approach and trade-offs:
//   The discs are the shipped ones, not made up, since the point is that these places lie on these galaxies.
import { beforeAll, describe, expect, it } from "vitest";
import { readJson, shippedWorld } from "../../guide/world.testing";
import type { World } from "../../guide/subject";
import { basisFor, dot, plus, scaled, unit } from "../camera";
import { length, seenFrom, type Vec3 } from "../frame";
import { starIn } from "./invented";
import { fillGaps } from "./gaps";
import { beside, parseBlasts, parsePlaces, placesOf, standsAt, type RealPlace } from "./placed";
import { galaxyRecipe } from "./recipe";
import type { GalaxyModel } from "./show";

const even = (n: number): number => (n * 0.618034) % 1;
const model = (kind: number, axis: Vec3, at: Vec3 = [3e6, 4e6, 1e6], radiusLy = 50_000): GalaxyModel => ({ index: 1, at, axis, radiusLy, seed: 0.37, heart: 0, recipe: galaxyRecipe(kind, 4, radiusLy, null, even) });
const told = parsePlaces(readJson("space/galaxy-places.json")), blasts = parseBlasts(readJson("space/supernovae.json"));
const all = [...told].flatMap(([galaxy, list]) => list.map((p) => ({ galaxy, p })));

describe("a place on a galaxy's disc", () => {
  it("is found again from the way it looks from home", () => {
    const m = model(3, [0.6, 0, 0.8]);
    const axes = basisFor(m.axis);
    for (const [x, y] of [[0.5, 0.2], [-0.9, 0.3], [0, 0], [0.1, -0.95]]) {
      const real = plus(m.at, plus(scaled(axes[0], x * m.radiusLy), scaled(axes[1], y * m.radiusLy)));
      const { lDeg, bDeg } = seenFrom([0, 0, 0], real);
      const { at, sure } = standsAt(m, { l: lDeg, b: bDeg });
      expect(sure).toBe(true);
      [x, y, 0].forEach((v, i) => expect(at[i]).toBeCloseTo(v, 3));
    }
  });

  it("is a guess where the galaxy is round or shows us its edge", () => {
    const { lDeg: l, bDeg: b } = seenFrom([0, 0, 0], [3e6, 4e6 + 9000, 1e6]);
    expect(standsAt(model(1, [0.6, 0, 0.8]), { l, b }).sure).toBe(false);
    const edge = standsAt(model(3, [0.8, -0.6, 0]), { l, b });
    expect(edge.sure).toBe(false);
    expect(Math.hypot(...edge.at)).toBeLessThan(0.3);
  });

  it("has a star of ours beside it, the same one each time", () => {
    const m = model(3, [0.6, 0, 0.8]);
    for (const at of [[0.4, 0.1, 0], [-0.3, 0.5, 0], [0.05, 0, 0]] as const) {
      const star = beside(m, at, "cluster")!;
      const there = starIn({ ...m, apart: null }, star.size, star.cube)!;
      expect(Math.hypot(...there.at.map((v, i) => v - at[i]))).toBeLessThan(0.03);
      expect(beside(m, at, "cluster")).toEqual(star);
    }
    expect(beside(m, [4, 0, 0], "cluster")).toBeNull();
  });
});

describe("the shipped lists", () => {
  let w: World;
  beforeAll(async () => { w = await shippedWorld(); });
  const numbers = (s: string): string[] => (s.match(/\d[\d,.]*\d|\d/g) ?? []).map((n) => n.replace(/,/g, ""));

  it("say nothing with a number that its source does not say", () => {
    expect(all.length).toBeGreaterThan(90);
    for (const { p } of all) {
      for (const n of numbers(`${p.what} ${p.story}`)) expect(numbers(p.source!.quote), `${p.name}: ${n}`).toContain(n);
      expect(`${p.what} ${p.story}`, p.name).not.toMatch(/[—–]|supergiant|magnitude|parsec/);
    }
    expect(new Set(all.map(({ p }) => p.name)).size).toBe(all.length);
  });

  it("name galaxies that are on the map, and put each place on or beside its own", () => {
    const names = w.deepNames!.galaxies;
    const rows = new Map(names.map((n, i) => [n, i]));
    const far: string[] = [];
    let [lone, count] = [0, 0];
    const seat = (row: number): Vec3 => w.universe.placeOf({ kind: "deep", layer: "galaxies", index: row });
    const shapes = fillGaps((w.universe as unknown as { shapes: Int8Array }).shapes, (i, axis) => Math.abs(dot(axis, unit(seat(i)))), (i) => length(seat(i)));
    for (const galaxy of new Set([...told.keys(), ...blasts.keys()])) {
      const row = rows.get(galaxy)!;
      expect(row, galaxy).toBeDefined();
      const [x, y, z, wide, code] = shapes.subarray(5 * row, 5 * row + 5), radiusLy = 100 * 10 ** (wide / 20);
      const m: GalaxyModel = { index: row, at: seat(row), axis: unit([x, y, z]), radiusLy, seed: even(row), heart: 0, recipe: galaxyRecipe(Math.floor(code / 10), code % 10, radiusLy, null, even) };
      for (const p of placesOf(galaxy, told, blasts)) {
        const { at } = standsAt(m, p);
        count++;
        if (Math.hypot(...at) > 1.35) far.push(p.name);
        else if (beside(m, at, p.kind) === null) lone++;
      }
    }
    // Two balls of old stars that circle their galaxy far out, and one star that blew up in the long tail of the Antennae.
    expect(far.filter((n) => all.some(({ p }) => p.name === n)).sort()).toEqual(["Mayall II", "NGC 1466", "SN 2007sr"]);
    expect(count).toBeGreaterThan(1500);
    expect((lone + far.length) / count).toBeLessThan(0.05);
  }, 30_000);

  it("give a star once that both of them have", () => {
    const list = placesOf("Messier 31", told, blasts);
    expect(list.filter((p: RealPlace) => p.name === "SN 1885A")).toHaveLength(1);
    expect(list.at(0)!.source).not.toBeNull();
  });

  it("say who measured each number of a cloud or a cluster, and no number that the story contradicts", () => {
    const measured = [...told.values()].flat().filter((p) => p.look !== null);
    expect(measured.length).toBeGreaterThan(40);
    for (const { name, look, story } of measured) {
      const { from, ...fields } = look!;
      const known = Object.entries(fields).filter(([, v]) => v !== null).map(([k]) => k);
      expect([...from.keys()].sort(), name).toEqual(known.sort());
      if (look!.short !== null) expect(look!.long, name).toBeGreaterThanOrEqual(look!.short);
      const suns = /as much as ([\d,]+) Suns/.exec(story), age = /about ([\d.]+) (million|billion) years old/.exec(story);
      if (suns) expect(look!.suns, name).toBe(Number(suns[1].replaceAll(",", "")));
      if (age) expect(look!.age, name).toBeCloseTo(Number(age[1]) * (age[2] === "million" ? 1e6 : 1e9), 0);
    }
    const tarantula = told.get("Large Magellanic Cloud")!.find((p) => p.name === "Tarantula Nebula")!.look!;
    expect([tarantula.long, tarantula.from.get("long")]).toEqual([20, expect.stringContaining("Chen")]);
  });

  it.each([["a number too large", { age: 1e12, from: { age: 0 } }], ["nobody's number", { age: 5, from: {} }], ["a source that is not there", { age: 5, from: { age: 3 } }]])("refuses %s", (_, look) => {
    const p = { name: "X", kind: "cloud", what: "x", story: "x", l: 1, b: 1, page: "x", quote: "x", read: "x", look };
    expect(() => parsePlaces({ format: "star-search-galaxy-places", version: 1, sources: ["one"], galaxies: { G: [p] } })).toThrow();
  });
});
