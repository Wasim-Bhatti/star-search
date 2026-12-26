// Study tier: SUPPORTING
//
// Checks the 3D view against the files the site really ships: that they load, and that what the
// page says about them in words is so.
//
// Approach and trade-offs:
//   The words in a journey ("most of the figures we know are gone") sound like opinions but can
//   be counted. Each one here is turned into a number worked out from the stars' own places. If
//   the data changes and the sentence stops being true, a test says so before a visitor does.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decodeCatalogue } from "../data";
import { JOURNEYS } from "../../components/space/journeys";
import { SCENE_WORDS } from "../../components/space/facts";
import { dot, unit } from "./camera";
import { length, magnitudeAt, minus, place, seenFrom, SUN_ABSOLUTE_MAG, type Vec3 } from "./frame";
import { parseGalaxies } from "./galaxytiles";
import { loadSpace, parseSpaceIndex, type SpaceIndex } from "./universe";
import { parseHosts } from "./systems";
import { parseVoids } from "./voids";
import { bodyPlace, BODIES } from "./worlds";
import { LY_PER_AU } from "./planets";

const at = (p: string) => `public/data/${p}`;
const json = (p: string): unknown => JSON.parse(readFileSync(at(p), "utf8"));
const bytes = (p: string): ArrayBuffer => new Uint8Array(readFileSync(at(p))).buffer;
const { near } = json("space/measured.json") as { near: { name: string }[] };
const feeding = json("space/feeding.json") as { list: { name: string }[] };
const clouds = json("space/nebulae.json") as { list: { name: string }[] };
const voids = parseVoids(json("space/voids.json"));
const hosts = parseHosts(json("space/systems.json"));
const names = ["glon_deg", "glat_deg", "dist_pc", "dist_class", "mag", "teff_k", "star_id", "hip"] as const;
const stars = decodeCatalogue(json("map/stars/columns.json"), Object.fromEntries(names.map((n) => [n, bytes(`map/stars/${n}.bin`)])));
const index: SpaceIndex = parseSpaceIndex(json("space/space.json"));
const rowOf = new Map([...stars.column("star_id")].map((id, row) => [id, row]));
const starAt = (row: number): Vec3 => place(stars.column("glon_deg")[row], stars.column("glat_deg")[row], stars.derived.distLy[row]);
const hip = (n: number): Vec3 => starAt(stars.column("hip").indexOf(n));

/** Every line of every constellation figure, as two places. */
const lines = index.figures.map((f) => ({
  name: f.name,
  pairs: f.runs.flatMap((r) => r.slice(1).map((id, i) => [rowOf.get(r[i])!, rowOf.get(id)!] as const)).filter(([a, b]) => stars.derived.distLy[a] > 0 && stars.derived.distLy[b] > 0).map(([a, b]) => [starAt(a), starAt(b)] as const),
}));
const angle = (eye: Vec3, a: Vec3, b: Vec3): number => (Math.acos(Math.max(-1, Math.min(1, dot(unit(minus(a, eye)), unit(minus(b, eye)))))) * 180) / Math.PI;
/** The share of figures in which the middle line has changed its length by less than `share`. */
function kept(eye: Vec3, share: number): number {
  const ok = lines.filter((f) => f.pairs.length > 0).map((f) => {
    const change = f.pairs.map(([a, b]) => Math.abs(angle(eye, a, b) / angle([0, 0, 0], a, b) - 1)).sort((x, y) => x - y);
    return change[Math.floor(change.length / 2)] < share;
  });
  return ok.filter(Boolean).length / ok.length;
}
const middle = (xs: number[]): number => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];

describe("the shipped 3D files", () => {
  it("load, and give back known places", async () => {
    const space = await loadSpace({ base: "/data/space/", json: async (p) => json(`space/${p}`), bytes: async (p) => bytes(`space/${p}`) });
    const galaxies = await space.layer("galaxies");
    const listed = (json("deep/names.json") as { galaxies: string[] }).galaxies;
    const m31 = seenFrom([0, 0, 0], space.placeOf(galaxies, listed.indexOf("Messier 31")));
    expect(m31.lDeg).toBeCloseTo(121.17, 1);
    expect(m31.bDeg).toBeCloseTo(-21.57, 1);
    expect(m31.ly / 1e6).toBeGreaterThan(2.35);
    expect(m31.ly / 1e6).toBeLessThan(2.65);
    expect((await space.shapes()).length).toBe((galaxies.length / 3) * 5);
  });
  it("give the row of every landmark, as a slow look at all rows does", async () => {
    const space = await loadSpace({ base: "/data/space/", json: async (p) => json(`space/${p}`), bytes: async (p) => bytes(`space/${p}`) });
    for (const [id, source] of [["galaxies", "Cosmicflows-4"], ["clusters", "Hunt & Reffert 2023"], ["globulars", "Baumgardt & Vasiliev 2021"]] as const) {
      const rows = await space.layer(id);
      const places = Array.from({ length: rows.length / 3 }, (_, i) => space.placeOf(rows, i));
      const marks = space.index.landmarks.filter((m) => m.source === source);
      expect(marks.length).toBeGreaterThan(2);
      for (const m of marks) {
        const off = places.map((p) => length(minus(p, m.at)));
        const slow = off.reduce((best, d, i) => (d < off[best] ? i : best), 0);
        expect(space.rowAt(rows, m.at), m.name).toBe(off[slow] < m.ly * 2e-3 ? slow : -1);
      }
    }
  });
  it("hold one and a half million galaxies", () => {
    expect(SCENE_WORDS.web.what).toContain("One and a half million");
    const cubes = parseGalaxies(json("space/galaxies/galaxies.json")).nodes.filter((n) => n.key.startsWith("r"));
    expect(cubes.reduce((sum, n) => sum + n.count, 0) / 1_500_000).toBeCloseTo(1, 1);
  });
  it("have every stop of every journey", () => {
    for (const j of JOURNEYS)
      for (const s of j.stops) {
        if ("hip" in s.to) expect(length(hip(s.to.hip)), String(s.to.hip)).toBeGreaterThan(1);
        else if ("mark" in s.to) expect([...index.landmarks, ...near, ...feeding.list].map((m) => m.name)).toContain(s.to.mark);
        else if (s.to.kind === "nebula") expect(s.say).toContain(clouds.list[s.to.index].name);
        // why: these stops are places in a list, so a list in another order would fly to the wrong thing.
        else if (s.to.kind === "void") expect(s.say).toContain(voids[s.to.index].name);
        else if (s.to.kind === "host") expect(s.say).toContain(`${hosts[s.to.index].name}, a star`);
        else if (s.to.kind === "world") expect(s.say).toContain(hosts[s.to.host].planets[s.to.index].name);
      }
  });
  it("say true things of the far planets on the way", () => {
    const [dimmer, near, crowd, small, ours] = [hosts[85].planets[0], hosts[142].planets[0], hosts[359], hosts[470].planets[4], hosts[1578].planets[0]];
    expect(dimmer.periodD).toBeCloseTo(3.5, 1);
    expect(near.periodD! * 24).toBeCloseTo(26, 0);
    expect(crowd.planets).toHaveLength(8);
    expect([dimmer, near, small, ours].map((p) => p.doubt ?? false)).toEqual([false, false, true, true]); // the journey says so of the last two
    for (const p of crowd.planets) expect(p.au).toBeLessThan(1);
    expect(small.radiusEarth).toBeLessThan(1.5);
    expect((small.kelvin! / 278.5) ** 4).toBeLessThan(0.5); // a dark ball where we are has 278.5 K, and warmth goes with the fourth root of light
    expect(Math.round(ours.periodD!)).toBe(385);
  });
  it("say eight stops where there are eight", () => {
    expect(JOURNEYS[0].line).toContain("Eight stops");
    expect(JOURNEYS[0].stops).toHaveLength(8);
  });
});

describe("what the journeys say about other skies", () => {
  it("from Alpha Centauri most figures change only a little, and the Sun is a bright star near Cassiopeia", () => {
    const eye = hip(71683);
    // A line a tenth longer or shorter is a little; a quarter is out of shape.
    expect(kept(eye, 0.1)).toBeGreaterThan(0.55);
    expect(kept(eye, 0.25)).toBeGreaterThan(0.8);
    const sun = seenFrom(eye, [0, 0, 0]);
    expect(magnitudeAt(SUN_ABSOLUTE_MAG, 32.6156, sun.ly)).toBeLessThan(0.6);
    // Segin, the end star of Cassiopeia's W (HIP 8886), as seen from there.
    expect(angle(eye, [0, 0, 0], hip(8886))).toBeLessThan(6);
  });
  it("from Vega most have come apart, and from Aldebaran almost none is left", () => {
    expect(kept(hip(91262), 0.25)).toBeLessThan(0.4);
    expect(kept(hip(21421), 0.25)).toBeLessThan(0.08);
  });
  it("from Aldebaran the Sun is at the limit of what an eye can see", () => {
    expect(magnitudeAt(SUN_ABSOLUTE_MAG, 32.6156, length(hip(21421)))).toBeGreaterThan(6);
  });
  it("most stars joined by a line are far apart in space", () => {
    const apart = lines.flatMap((f) => f.pairs.map(([a, b]) => length(minus(a, b))));
    expect(middle(apart)).toBeGreaterThan(60);
    expect(apart.filter((d) => d < 15).length / apart.length).toBeLessThan(0.2);
  });
});

describe("what the page says about the Solar System", () => {
  it("light crosses the whole picture in about half a day", () => {
    // The picture is 62 au away, 50 degrees high and up to twice as wide.
    const across = 2 * 62 * Math.tan((25 * Math.PI) / 180) * 1.78;
    expect((across * 8.317) / 60).toBeGreaterThan(10);
    expect((across * 8.317) / 60).toBeLessThan(16);
  });
  it("Neptune is the farthest planet, Mercury the nearest and smallest, Jupiter the biggest", () => {
    const planets = BODIES.filter((b) => b.orbit === undefined && b.name !== "Pluto").map((b) => ({ ...b, au: length(bodyPlace(b, 9854)) / LY_PER_AU }));
    const by = (f: (b: (typeof planets)[number]) => number) => [...planets].sort((a, b) => f(a) - f(b)).map((b) => b.name);
    expect(by((b) => b.au).at(-1)).toBe("Neptune");
    expect(by((b) => b.au)[0]).toBe("Mercury");
    expect(by((b) => b.radiusKm)[0]).toBe("Mercury");
    expect(by((b) => b.radiusKm).at(-1)).toBe("Jupiter");
    const moons = BODIES.filter((b) => b.orbit !== undefined).sort((a, b) => b.radiusKm - a.radiusKm);
    expect(moons[0].name).toBe("Ganymede");
    expect(moons[0].radiusKm).toBeGreaterThan(planets.find((p) => p.name === "Mercury")!.radiusKm);
  });
});
