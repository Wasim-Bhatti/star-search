// Study tier: PLUMBING
//
// The outer universe's files: what is refused, that packing keeps a place, and that the files
// in the site are whole and say what they should.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Source } from "../data";
import { deepPlace, broughtBy, loadDeepSky, pack, parseDeepIndex, parseDeepNames, unpack } from "./deep";

const good = () => ({
  format: "star-search-deep", version: 1, log10_min_ly: 1, log10_max_ly: 11, oldest_light_ly: 4.5e10,
  layers: [
    { id: "clusters", file: "clusters.bin", count: 2, bytes: 8 }, { id: "globulars", file: "globulars.bin", count: 1, bytes: 4 },
    { id: "galaxies", file: "galaxies.bin", count: 1, bytes: 4 },
  ] as Record<string, unknown>[],
  landmarks: [{ name: "Andromeda Galaxy", what: "Messier 31", l: 121.17, ly: 2.44e6, source: "a paper" }] as Record<string, unknown>[],
  credits: ["Someone"],
});
const names = { clusters: ["A", "B"], globulars: ["C"], galaxies: ["D"] };

describe("the index", () => {
  it("reads a good one", () => {
    const i = parseDeepIndex(good());
    expect([...i.layers.keys()]).toEqual(["clusters", "globulars", "galaxies"]);
    expect(i.landmarks[0].glonDeg).toBe(121.17);
  });
  it("knows which rows came from another list", () => {
    const g = good();
    const from = (...rows: number[]) => { Object.assign(g.layers[2], { count: 5, bytes: 20, added: rows.map((r) => ({ from: r, source: `a paper for ${r}` })) }); return parseDeepIndex(g).layers.get("galaxies"); };
    expect(broughtBy(parseDeepIndex(g).layers.get("galaxies"), 0)).toBeNull();
    expect([0, 1, 2, 3, 4].map((row) => broughtBy(from(1, 3), row))).toEqual([null, "a paper for 1", "a paper for 1", "a paper for 3", "a paper for 3"]);
    expect(() => from(6)).toThrow(/added/);
    expect(() => from(3, 1)).toThrow(/order/);
  });
  const spoil: [string, (g: ReturnType<typeof good>) => void][] = [
    ["another format", (g) => (g.format = "x")],
    ["another version", (g) => (g.version = 2)],
    ["a layer we do not know", (g) => (g.layers[0].id = "nebulae")],
    ["a layer listed twice", (g) => g.layers.push({ ...g.layers[0] })],
    ["a size that does not match the count", (g) => (g.layers[0].bytes = 12)],
    ["a count that is not whole", (g) => Object.assign(g.layers[0], { count: 1.5, bytes: 6 })],
    ["a file name that points elsewhere", (g) => (g.layers[0].file = "../secret.bin")],
    ["a direction off the circle", (g) => (g.landmarks[0].l = 400)],
    ["a distance that is not a number", (g) => (g.landmarks[0].ly = "far")],
    ["a name that is too long", (g) => (g.landmarks[0].name = "x".repeat(61))],
  ];
  for (const [what, change] of spoil)
    it(`refuses ${what}`, () => {
      const g = good();
      change(g);
      expect(() => parseDeepIndex(g)).toThrow();
    });
  for (const bad of [null, 3, "x", [], {}]) it(`refuses ${JSON.stringify(bad)}`, () => expect(() => parseDeepIndex(bad)).toThrow());
  it("wants one name for every object", () => {
    const i = parseDeepIndex(good());
    expect(parseDeepNames(names, i).clusters).toEqual(["A", "B"]);
    expect(() => parseDeepNames({ ...names, clusters: ["A"] }, i)).toThrow(/clusters/);
    expect(() => parseDeepNames({ ...names, galaxies: [4] }, i)).toThrow(/galaxies/);
  });
});

describe("places", () => {
  it("the centre of the Galaxy is straight up, and a quarter turn is to the left", () => {
    const up = deepPlace(0, 100);
    expect([up.x, up.y]).toEqual([0, -100]);
    const left = deepPlace(90, 100);
    expect(left.x).toBeCloseTo(-100);
    expect(left.y).toBeCloseTo(0);
  });
  it("two small numbers keep a place to 0.01 degrees and 0.03 per cent", () => {
    const i = parseDeepIndex(good());
    const places = [{ glonDeg: 0, ly: 12 }, { glonDeg: 121.17, ly: 2.44e6 }, { glonDeg: 359.999, ly: 4.5e10 }, { glonDeg: 200, ly: 3e8 }];
    const packed = pack(i, places);
    places.forEach((p, k) => {
      const back = unpack(i, packed, k);
      expect(Math.abs(((back.glonDeg - p.glonDeg + 540) % 360) - 180)).toBeLessThan(0.01);
      expect(Math.abs(back.ly / p.ly - 1)).toBeLessThan(3e-4);
    });
  });
});

describe("loading", () => {
  const source = (over: Partial<Source> = {}) => ({
    json: (path: string) => Promise.resolve(path === "deep.json" ? good() : names),
    bytes: (_: string, n: number) => Promise.resolve(new ArrayBuffer(n)),
    ...over,
  }) as Source;
  it("fetches a layer once, keeps it, and refuses one that is cut short", async () => {
    let asked = 0;
    const sky = await loadDeepSky(source({ bytes: (_, n) => (asked++, Promise.resolve(new ArrayBuffer(n!))) }));
    expect(sky.get("clusters")).toBeNull();
    await Promise.all([sky.load("clusters"), sky.load("clusters")]);
    expect(asked).toBe(1);
    expect(sky.get("clusters")).toHaveLength(4);
    await expect((await loadDeepSky(source({ bytes: () => Promise.resolve(new ArrayBuffer(3)) }))).load("clusters")).rejects.toThrow();
    await expect(sky.load("quasars")).rejects.toThrow(/quasars/);
  });
  it("asks again after a failure, for layers and for names", async () => {
    let fail = true;
    const once = <T,>(good: T) => (fail ? Promise.reject(new Error("no network")) : Promise.resolve(good));
    const sky = await loadDeepSky(source({ bytes: (_, n) => once(new ArrayBuffer(n!)), json: (p: string) => (p === "deep.json" ? Promise.resolve(good()) : once(names)) }));
    await expect(sky.load("clusters")).rejects.toThrow();
    await expect(sky.names()).rejects.toThrow();
    fail = false;
    await expect(sky.load("clusters")).resolves.toHaveLength(4);
    await expect(sky.names()).resolves.toMatchObject({ clusters: ["A", "B"] });
  });
});

describe("the files the site ships", () => {
  const dir = "public/data/deep/";
  const read = (f: string) => readFileSync(dir + f);
  const index = parseDeepIndex(JSON.parse(read("deep.json").toString()));
  it("are all there and the size the index says", () => {
    for (const l of index.layers.values()) expect(read(l.file).length).toBe(l.bytes);
    expect(() => parseDeepNames(JSON.parse(read("names.json").toString()), index)).not.toThrow();
  });
  it("put well-known things where they are", () => {
    const at = (name: string) => index.landmarks.find((m) => m.name === name)!;
    expect(at("Andromeda Galaxy").ly / 1e6).toBeCloseTo(2.45, 0);
    expect(at("Centre of the Milky Way").glonDeg).toBe(0);
    expect(at("Centre of the Milky Way").ly).toBeGreaterThan(26_000);
    expect(at("Centre of the Milky Way").ly).toBeLessThan(27_500);
  });
});
