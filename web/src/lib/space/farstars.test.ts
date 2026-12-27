// Study tier: SUPPORTING
//
// The real stars of four other galaxies: that the shipped lists load, that each star stands where the sky has it, and that a
// link, the pointer and the card mean the same one.
// Approach and trade-offs: places are checked twice, against the bytes read in the plainest way and against published places
// in the sky, since a mirrored galaxy would pass the first. The graphics card is a stand-in that takes everything.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { Source } from "../data";
import { fromCode, toCode } from "../../components/space/address";
import { dot, GALAXY_UP, lookOf, project, unit } from "./camera";
import { FAR_GALAXIES, type Target } from "./engine";
import { coverOf, FarStars, parseFar, spreadOf, type FarStar } from "./farstars";
import { parseNamed } from "./farnames";
import { length, minus } from "./frame";
import { Crowd } from "./gl/crowd";
import type { GL } from "./gl/kit";
import type { PointView } from "./gl/points";
import type { Helper } from "./helper";
import { Finder } from "./pointing";
import { rises } from "./sharpness";
import { prepare, Tile, type Box } from "./startiles";
import { fromSky } from "./worlds";

const json = (path: string): unknown => JSON.parse(readFileSync(`public/data/space/${path}`, "utf8"));
const buffer = (path: string): ArrayBuffer => new Uint8Array(readFileSync(`public/data/space/${path}`)).buffer;
const source = { json: async (p: string) => json(p), bytes: async (p: string) => buffer(p) } as unknown as Source;
const helper = { ask: async (_: string, { file, box }: { file: ArrayBuffer; box: Box }) => prepare(file, null, box.pack, box) } as unknown as Helper;
const gl = new Proxy({}, { get: (_, name) => (name === "getProgramParameter" ? (_p: unknown, what: unknown) => (what === "ACTIVE_UNIFORMS" ? 0 : true) : /^[A-Z]/.test(String(name)) ? String(name) : () => ({})) }) as unknown as GL;
const all = await FarStars.open(gl, source, helper, false, () => undefined);
const named = parseNamed(json("far-stars/named.json"));
const called = async (name: string): Promise<FarStar> => {
  const n = named.find((x) => x.name === name)!;
  return (await all.find({ list: n.in, number: n.gaia ?? name.toLowerCase().replace(/[^a-z0-9]/g, "") }))!;
};

describe("the lists of far stars", () => {
  it("load, and every file has the size its list gives", () => {
    let total = 0;
    for (const g of FAR_GALAXIES) {
      const list = parseFar(json(`far-stars/${g}/tiles.json`), g);
      total += list.total;
      for (const n of list.nodes) expect([buffer(`far-stars/${g}/${n.key}.bin`).byteLength, buffer(`far-stars/${g}/${n.key}.ids.bin`).byteLength], `${g} ${n.key}`).toEqual([8 * n.count, 12 * n.count]);
    }
    expect(total).toBeGreaterThan(480_000);
  });
  it("are refused when they are broken", () => {
    const good = json("far-stars/m31/tiles.json") as Record<string, unknown>;
    for (const wrong of [{ version: 1 }, { magnitude: [-12, 4] }, { half: 100_000 }, { half: -2 }, { origin: [0, 0] }, { origin: [0, 0, 1e12] }, { nodes: [] }, { nodes: [["../r", 5, 0, 1]] }, { credits: null }])
      expect(() => parseFar({ ...good, ...wrong }, "m31"), JSON.stringify(wrong)).toThrow();
    const list = json("far-stars/named.json") as { stars: object[] };
    for (const wrong of [{ galaxy: "m87" }, { galaxy: "toString" }, { at: [0, 0] }, { at: [0, 0, 1e9] }, { source: [] }, { source: ["javascript:alert(1)"] }, { source: "https://arxiv.org/" }, { gaia: 5 }, { gaia: "1x" }, { name: "" }, { cube: ["r", -1] }, { gone: "1987" }])
      expect(() => parseNamed({ ...list, stars: [{ ...list.stars[0], ...wrong }] }), JSON.stringify(wrong)).toThrow();
  });
});

describe("a far star", () => {
  it("stands where its bytes say, read in the plainest way", async () => {
    for (const g of FAR_GALAXIES) {
      const { origin, nodes } = parseFar(json(`far-stars/${g}/tiles.json`), g);
      for (const n of [nodes[0], nodes[nodes.length - 1]]) {
        const v = new DataView(buffer(`far-stars/${g}/${n.key}.bin`));
        for (const row of [0, n.count >> 1, n.count - 1]) {
          const star = { in: g, key: n.key, row };
          expect(await all.bring(star)).toBe(true);
          const [low, width] = [n.middle.map((m) => m - n.half), 2 * n.half];
          all.place(star)!.forEach((x, k) => expect(x).toBeCloseTo(origin[k] + low[k] + (v.getUint16(8 * row + 2 * k, true) / 65535) * width, 1)); // a tenth of a light year, for the 32 bits of the places
        }
      }
    }
  });
  it("is seen from here where the sky has it", async () => {
    // Right ascension and declination in degrees, from the papers and SIMBAD, not from our files.
    const sky: [string, number, number][] = [["Hubble's star V1", 10.3638, 41.1696], ["S Doradus", 79.5602, -69.2501], ["R136a1", 84.6766, -69.1009], ["Romano's Star", 23.7929, 30.6951], ["HD 5980", 14.8604, -72.1654]];
    for (const [name, ra, dec] of sky) {
      const star = await called(name);
      expect(await all.bring(star)).toBe(true);
      const off = (Math.acos(Math.min(1, dot(unit(all.place(star)!), fromSky(ra, dec)))) * 180) / Math.PI;
      expect(off, name).toBeLessThan(0.02);
    }
  });
  it("is found by its number, with the cube to look in, and by that alone", async () => {
    const star: FarStar = { in: "m33", key: "r", row: 17 };
    expect(all.listed(star)).toBeNull();
    const { id } = (await all.about(star))!;
    expect(Number.isSafeInteger(Number(id))).toBe(false); // why text: a JavaScript number would open a neighbour
    expect(all.listed(star)).toEqual({ list: "m33", number: id, way: "r" });
    expect(await all.find({ list: "m33", number: id, way: "r" })).toEqual(star);
    const near = String(BigInt(id) + 1n);
    for (const wrong of [{ list: "m33", number: near, way: "r" }, { list: "m33", number: id }, { list: "m33", number: id, way: "r7777777" }, { list: "m31", number: id, way: "r" }, { list: "m87", number: id, way: "r" }, { list: "m33", number: "9".repeat(20), way: "r" }, { list: "m33", number: "nobody" }])
      expect(await all.find(wrong), JSON.stringify(wrong)).toBeNull();
  });
  it("has an address that leads back to it, and strangers' addresses are refused", async () => {
    const back = (code: string): Target | null => fromCode(code, null as never, 0, null, () => 0);
    for (const n of named) {
      const star = await called(n.name);
      const code = toCode({ kind: "far", ...star }, null as never, (t) => (t.kind === "far" ? all.listed(t as FarStar) : null));
      const { kind, ...listed } = back(code) as Extract<Target, { kind: "listed" }>;
      expect([kind, await all.find(listed)], code).toEqual(["listed", star]);
    }
    expect(back("m31-303378141692142720-r12")).toEqual({ kind: "listed", list: "m31", number: "303378141692142720", way: "r12" });
    for (const code of ["m31", "m31-", "m31-12-r9", "m31-../x", "m31-12-R1", "m31-012-r1", "m31-a-b", `m31-${"1".repeat(41)}`, "m87-12-r1"]) expect(back(code), code).toBeNull();
  });
});

describe("a famous far star", () => {
  it("in a cube is the star that the list means", async () => {
    for (const n of named.filter((x) => x.cube !== null)) {
      const star = await called(n.name);
      expect(await all.bring(star)).toBe(true);
      const tile = all.tile(star)!;
      expect((await all.about(star))!.id, n.name).toBe(n.gaia);
      expect(all.story(star)).toEqual(n);
      const { origin } = parseFar(json(`far-stars/${n.in}/tiles.json`), n.in);
      expect(length(minus(minus(all.place(star)!, origin), n.at)), n.name).toBeLessThan((4 * tile.node.half) / 65535);
      expect(tile.mag(star.row)).toBeCloseTo(n.mag!, 1);
    }
  });
  it("in none is drawn all the same, unless its light is gone", async () => {
    for (const n of named.filter((x) => x.cube === null)) {
      const star = await called(n.name);
      expect(all.place(star), n.name).not.toBeNull();
      expect(all.tile(star) === null, n.name).toBe(n.dark);
      if (!n.dark) expect(Math.abs(all.tile(star)!.mag(star.row) - n.mag!)).toBeLessThan(0.04);
    }
    expect(named.filter((n) => n.dark).map((n) => n.name).sort()).toEqual(["M31-2014-DS1", "M31N 2008-12a", "Sanduleak -69 202"]);
  });
  it("says whose distance it has, and claims no light that is gone", async () => {
    const facts = async (name: string) => all.facts(await called(name))!;
    expect((await facts("HV 821")).depth).toBe("beat");
    expect((await facts("HD 5980")).depth).toBe("lot");
    expect(await facts("Hubble's star V1")).toMatchObject({ home: "m31", depth: "disc", mag: -5.02, gaia: "381169658804170880", off: null });
    expect(await facts("M31-2014-DS1")).toMatchObject({ mag: null, kelvin: null, gaia: "369287369785313152" });
    expect(all.facts({ in: "m31", key: "r", row: 5 })).toBeNull(); // before somebody has asked for its number
  });
});

describe("a place", () => {
  it("in one of the four galaxies knows its nearest star, as a slow count does", async () => {
    const star = await called("S Doradus");
    await all.bring(star);
    const at = all.place(star)!;
    expect(all.around(at)).toEqual({ galaxy: "lmc", nearestLy: expect.closeTo(0, 1) });
    const eye = [at[0] + 40, at[1] - 25, at[2] + 10] as const;
    const slow = Math.min(...[star.key, "named"].flatMap((key) => Array.from({ length: all.tile({ ...star, key, row: 0 })!.node.count }, (_, row) => length(minus(all.place({ in: "lmc", key, row })!, eye)))));
    expect(all.around(eye)!.nearestLy).toBeLessThanOrEqual(slow + 1); // other cubes may be here by now, and hold a nearer one
    expect(all.around([0, 0, 0])).toBeNull();
  });
  it("beside a star far out in the long Small Cloud is still in that Cloud", async () => {
    const star = await called("HV 821");
    await all.bring(star);
    const at = all.place(star)!;
    expect(all.around(at)).toEqual({ galaxy: "smc", nearestLy: expect.closeTo(0, 1) });
    expect(all.around([at[0] * 0.7, at[1] * 0.7, at[2] * 0.7])).toBeNull();
    // On the way there no galaxy is round us, and the nearest star is still one of those ahead.
    expect(all.nearest([at[0] * 0.7, at[1] * 0.7, at[2] * 0.7])).toBeLessThan(length(at) * 0.31);
  });
});

describe("the part of the screen that stars cover", () => {
  it("is a circle for a disc from above and a narrow strip from its edge", () => {
    // An even disc of radius 100: the mean of xx is a quarter of the radius squared, so twice the spread is the whole disc.
    const places = Array.from({ length: 4000 }, (_, i) => [100 * Math.sqrt((i + 0.5) / 4000) * Math.cos(i * 2.399963), 100 * Math.sqrt((i + 0.5) / 4000) * Math.sin(i * 2.399963), i % 2 ? 1 : -1]).flat();
    const spread = spreadOf(places);
    expect(coverOf(spread, [1, 0, 0], [0, 1, 0]) / (Math.PI * 100 ** 2)).toBeCloseTo(1, 2);
    expect(coverOf(spread, [1, 0, 0], [0, 0, 1]) / (Math.PI * 100 ** 2)).toBeCloseTo(0.02, 2);
  });
});

describe("a cube of stars that comes", () => {
  it("rises to its light where pictures come fast, and asks for none where they are slow", () => {
    // Until 2026-12-27 every cube asked for half a second of pictures on any machine, and a slow one fetched the rest one picture at a time.
    vi.useFakeTimers({ toFake: ["performance"] });
    const { nodes, pack } = parseFar(json("far-stars/m33/tiles.json"), "m33");
    const [node] = nodes;
    const file = buffer(`far-stars/m33/${node.key}.bin`);
    const crowd = new Crowd(gl, 4, false);
    const more = (cost: number): boolean => crowd.sift([0, 0, 0], 30, 100, Infinity, rises(cost));
    expect(more(12)).toBe(false);
    crowd.add(new Tile(node, file, prepare(file, null, pack), pack));
    expect([more(12), more(200)]).toEqual([true, false]);
    vi.advanceTimersByTime(500);
    expect(more(12)).toBe(false);
    vi.useRealTimers();
  });
});

describe("the pointer", () => {
  it("means far stars that are drawn close to it", () => {
    const { origin } = parseFar(json("far-stars/m33/tiles.json"), "m33");
    const look = lookOf({ focus: origin, dist: 40_000, yaw: 0.4, pitch: 0.7, basis: GALAXY_UP });
    const v: PointView = { look, focal: [2.14 * (900 / 1600), 2.14], shift: [0, 0], pixel: 1 };
    all.draw(v, 40_000, 1 / (2.14 * 450), () => 0.001, null, 0, Infinity, false);
    expect(all.drawn).toBeGreaterThan(1000);
    let hits = 0;
    for (let k = 0; k < 40; k++) {
      const [px, py] = [500 + 15 * k, 300 + 7 * k];
      const finder = new Finder<FarStar>({ look, focal: 2.14, width: 1600, height: 900, shift: [0, 0] }, px, py, 20, (a, b) => a.key === b.key && a.row === b.row);
      all.offer(finder, (s) => s);
      for (const { target } of finder.found) {
        const s = project(look, 2.14, all.place(target)!);
        expect(Math.hypot(800 + s.x * 450 - px, 450 - s.y * 450 - py)).toBeLessThan(29); // 20, and up to 8 more for a bright one
        hits++;
      }
    }
    expect(hits).toBeGreaterThan(40);
  });
});
