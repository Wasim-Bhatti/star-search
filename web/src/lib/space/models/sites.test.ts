// Study tier: SUPPORTING
//
// Clouds and clusters inside other galaxies, against what was measured of them.
//
// Approach and trade-offs:
//   The shipped list and the shipped map are used. What a site must give back is the sky that it was made from: the
//   direction of its middle, and the direction and width of its long side as seen from the Earth.
import { describe, expect, it } from "vitest";
import { readJson, shippedWorld } from "../../guide/world.testing";
import { dot, skyFrame, unit } from "../camera";
import { length, minus, place } from "../frame";
import { fromSky } from "../worlds";
import { parsePlaces } from "./placed";
import { galaxyRecipe } from "./recipe";
import { siteOf, type Site } from "./sites";

const NORTH = fromSky(0, 90);
const w = await shippedWorld();
const told = parsePlaces(readJson("space/galaxy-places.json"));
const sitesOf = (galaxy: string): (Site | null)[] => {
  const index = w.deepNames!.galaxies.indexOf(galaxy);
  const [x, y, z, wide, code] = (w.universe as unknown as { shapes: Int8Array }).shapes.subarray(5 * index, 5 * index + 5), radiusLy = 100 * 10 ** (wide / 20);
  const model = { index, at: w.universe.placeOf({ kind: "deep", layer: "galaxies", index }), axis: unit([x, y, z]), radiusLy, seed: 0.5, heart: 0, recipe: galaxyRecipe(Math.floor(code / 10), code % 10, radiusLy, galaxy, () => 0.5) };
  return told.get(galaxy)!.map((p) => siteOf(model, p, NORTH));
};
const all = [...told.keys()].flatMap((g) => sitesOf(g).filter((s): s is Site => s !== null));
const named = (name: string): Site => all.find((s) => s.real.name === name)!;

describe("clouds and clusters inside other galaxies", () => {
  it("stand in the direction in which they are seen from the Earth", () => {
    expect(all.length).toBeGreaterThan(50);
    for (const s of all) expect(dot(unit(s.at), place(s.real.l, s.real.b, 1)), s.real.name).toBeGreaterThan(1 - 1e-9);
  });
  it("are as wide as they were measured, and say so where a usual width is drawn", () => {
    // 20 minutes of arc at 160,000 light years, the usual figure for the Tarantula Nebula, are about 930 light years.
    expect(2 * named("Tarantula Nebula").radiusLy).toBeGreaterThan(850);
    expect(2 * named("Tarantula Nebula").radiusLy).toBeLessThan(1000);
    for (const s of all) expect(s.guessed, s.real.name).toBe(s.real.look?.long == null && (s.real.kind !== "cluster" || s.real.look?.half == null));
  });
  it("point their long side where it was measured, from north through east", () => {
    const n44 = named("N44"), [, west, north] = skyFrame(n44.at, NORTH, 0), long = n44.gas!.axes[2];
    const angle = (Math.atan2(-dot(long, west), dot(long, north)) * 180) / Math.PI;
    expect((angle + 360) % 180).toBeCloseTo(150, 6);
    expect(n44.gas!.recipe.slim).toBeCloseTo(16 / 23, 6);
  });
  it("put R136 inside the Tarantula Nebula, by their measured places alone", () => {
    const [r136, nebula] = [named("R136"), named("Tarantula Nebula")];
    expect(length(minus(r136.at, nebula.at))).toBeLessThan(0.3 * nebula.radiusLy);
    expect(r136.stars!.years).toBe(3e6);
  });
  it("draw nothing for a star, a black hole or a blast", () => {
    for (const s of sitesOf("Large Magellanic Cloud")) if (s !== null) expect(["cloud", "cluster", "remnant"]).toContain(s.real.kind);
    expect(sitesOf("Large Magellanic Cloud").some((s) => s === null)).toBe(true);

  });
});
