// Study tier: PLUMBING
//
// The three small files beside the star columns: they read from the fixtures, and each
// check refuses a damaged file by name.
import { describe, expect, it } from "vitest";
import { loadCatalogue } from "./catalogue";
import {
  lightCurvePath, loadLightCurveIndex, loadLightFeatures, loadMatches, parseLightCurveIndex, parseLightFeatures,
  parseMatches,
} from "./sidefiles";
import { fixtureJson, fixtureSource } from "./testing";
import { DataError } from "./types";

type Obj = Record<string, unknown>;
const copy = (path: string) => structuredClone(fixtureJson(path)) as Obj;
/** The entry of one star (by TIC) in a damaged `stars` object, and one curve in a damaged index. */
const star = (j: Obj, tic = "346783960") => (j.stars as Record<string, Obj>)[tic];
const stars = (j: Obj) => j.stars as Record<string, unknown>;
const curve = (j: Obj, i = 0) => (j.curves as Obj[])[i];
const list = (o: Obj, key: string) => o[key] as unknown[];
function refused(fn: () => unknown): DataError {
  try {
    fn();
  } catch (e) {
    if (e instanceof DataError) return e;
    throw e;
  }
  throw new Error("expected a refusal");
}

describe("light_features.json", () => {
  it("reads Algol, Polaris and Proxima, and knows the values are illustrative", async () => {
    const f = await loadLightFeatures(fixtureSource());
    expect(f.illustrative).toBe(true);
    expect(f.byTic.size).toBe(3);
    expect(f.byTic.get(346783960)).toEqual({ periodD: 2.867343, amplitude: 0.23308, sector: 18 });
    expect(f.byTic.get(388857263)?.periodD).toBeNull();
  });
  it("checks every TIC against the catalogue when asked", async () => {
    const c = await loadCatalogue(fixtureSource(), "all");
    const known = (t: number) => c.rowOfTic(t) !== undefined;
    expect(() => parseLightFeatures(copy("light_features.json"), known)).not.toThrow();
    const j = copy("light_features.json");
    stars(j)["999999999"] = { period_d: 1, amplitude: 0.1, sector: 1 };
    expect(refused(() => parseLightFeatures(j, known)).rule).toBe("tic-in-catalogue");
  });
  const cases: [string, string, (j: Obj) => unknown][] = [
    ["not an object", "type", () => []],
    ["no stars", "type", (j) => ({ ...j, stars: undefined })],
    ["a key that is not a TIC number", "tic", (j) => { stars(j).abc = star(j); return j; }],
    ["a key with a sign", "tic", (j) => { stars(j)["-5"] = star(j); return j; }],
    ["a key too big to be exact", "range", (j) => { stars(j)["9007199254740993"] = star(j); return j; }],
    ["an entry that is not an object", "type", (j) => { stars(j)["346783960"] = 5; return j; }],
    ["an infinite amplitude (1e999 in the text)", "finite", () => JSON.parse(JSON.stringify(copy("light_features.json")).replace("0.23308", "1e999"))],
    ["a negative amplitude", "finite", (j) => { star(j).amplitude = -1; return j; }],
    ["a period of zero", "finite", (j) => { star(j).period_d = 0; return j; }],
    ["a period as text", "finite", (j) => { star(j).period_d = "2.8"; return j; }],
    ["a sector of 0", "range", (j) => { star(j).sector = 0; return j; }],
    ["a missing method_version", "type", (j) => { delete j.method_version; return j; }],
  ];
  it.each(cases)("refuses %s", (_w, rule, damage) => {
    expect(refused(() => parseLightFeatures(damage(copy("light_features.json")))).rule).toBe(rule);
  });
});

describe("matches.json", () => {
  it("reads ten matches for each of three stars", async () => {
    const m = await loadMatches(fixtureSource());
    expect(m.illustrative).toBe(true);
    const algol = m.byTic.get(346783960);
    expect(algol?.matches).toHaveLength(10);
    expect(algol?.matches[0]).toBe(322899250);
    expect(algol?.distances[9]).toBe(1);
  });
  it("accepts matches that are all in the fixture catalogue, and refuses one that is not", async () => {
    const c = await loadCatalogue(fixtureSource(), "all");
    const known = (t: number) => c.rowOfTic(t) !== undefined;
    expect(() => parseMatches(copy("matches.json"), known)).not.toThrow();
    const j = copy("matches.json");
    list(star(j), "matches")[3] = 123456789;
    expect(refused(() => parseMatches(j, known)).rule).toBe("tic-in-catalogue");
  });
  const cases: [string, string, (j: Obj) => unknown][] = [
    ["lists of different lengths", "length", (j) => { list(star(j), "distances").pop(); return j; }],
    ["no matches at all", "length", (j) => { star(j).matches = []; return j; }],
    ["a thousand matches", "length", (j) => { star(j).matches = Array(1000).fill(5); star(j).distances = Array(1000).fill(1); return j; }],
    ["a match that is not a TIC number", "range", (j) => { list(star(j), "matches")[2] = -3; return j; }],
    ["a match that is a fraction", "range", (j) => { list(star(j), "matches")[2] = 4.5; return j; }],
    ["a negative distance", "finite", (j) => { list(star(j), "distances")[0] = -0.1; return j; }],
    ["distances out of order", "order", (j) => { list(star(j), "distances")[4] = 0.01; return j; }],
    ["a non-object entry", "type", (j) => { stars(j)["346783960"] = []; return j; }],
  ];
  it.each(cases)("refuses %s", (_w, rule, damage) => {
    expect(refused(() => parseMatches(damage(copy("matches.json")))).rule).toBe(rule);
  });
});

describe("lightcurves/index.json", () => {
  it("lists three curves and finds them by TIC, with the path built from the index", async () => {
    const idx = await loadLightCurveIndex(fixtureSource());
    expect(idx.curves).toHaveLength(3);
    const algol = idx.byTic.get(346783960)?.[0];
    expect(algol).toMatchObject({ sector: 18, n: 1831, offset: 0, cadenceS: 120 });
    expect(algol && lightCurvePath(algol)).toBe("lightcurves/346783960_s0018.bin");
  });
  it("lets a sharded release say which file and where in it", () => {
    const j = copy("lightcurves/index.json");
    curve(j).file = "shard_001.bin";
    curve(j).offset = 14648;
    const e = parseLightCurveIndex(j).curves[0];
    expect([lightCurvePath(e), e.offset]).toEqual(["lightcurves/shard_001.bin", 14648]);
  });
  const cases: [string, string, (j: Obj) => unknown][] = [
    ["not an object", "type", () => 5],
    ["the wrong format", "format", (j) => ({ ...j, format: "x" })],
    ["a file name that climbs out", "file-name", (j) => { curve(j).file = "../../x.bin"; return j; }],
    ["a file name that is a URL", "file-name", (j) => { curve(j).file = "https://evil.example/a.bin"; return j; }],
    ["a file that is not .bin", "file-name", (j) => { curve(j).file = "a.html"; return j; }],
    ["more than 2000 points", "range", (j) => { curve(j).n = 2001; return j; }],
    ["zero points", "range", (j) => { curve(j).n = 0; return j; }],
    ["an offset that is not a multiple of 4", "range", (j) => { curve(j).offset = 3; return j; }],
    ["a negative offset", "range", (j) => { curve(j).offset = -4; return j; }],
    ["a TIC that is text", "range", (j) => { curve(j).tic_id = "346783960"; return j; }],
    ["a curve listed twice", "duplicate", (j) => { (j.curves as Obj[]).push({ ...curve(j) }); return j; }],
    ["a cadence of 0", "finite", (j) => { curve(j).cadence_s = 0; return j; }],
    ["curves that are not a list", "length", (j) => ({ ...j, curves: {} })],
  ];
  it.each(cases)("refuses %s", (_w, rule, damage) => {
    expect(refused(() => parseLightCurveIndex(damage(copy("lightcurves/index.json")))).rule).toBe(rule);
  });
});
