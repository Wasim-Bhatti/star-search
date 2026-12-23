// Study tier: PLUMBING
//
// Specifies how a light curve is read from its binary file: `n` float32 times, then `n`
// float32 relative fluxes, little-endian, found only through the index entry (with the
// release's `offset`). The first and last values of the three fixtures are the numbers read
// from the files by a different route (Python's `struct`, 2026-12-15), written out here.
import { describe, expect, it } from "vitest";
import { DataError, parseLightCurveIndex, type LightCurveEntry } from "../data";
import { fixtureBytes, fixtureJson, fixtureSource } from "../data/testing";
import { decodeLightCurve, loadLightCurve } from "./read";

const index = parseLightCurveIndex(fixtureJson("lightcurves/index.json"));
const entryOf = (tic: number): LightCurveEntry => {
  const e = index.byTic.get(tic)?.[0];
  if (e === undefined) throw new Error(`no entry ${tic}`);
  return e;
};
const ALGOL = 346783960;
const POLARIS = 303256075;
const PROXIMA = 388857263;

/** A one-curve buffer written by hand, little-endian. */
function bytesOf(times: number[], fluxes: number[], padBefore = 0): ArrayBuffer {
  const b = new ArrayBuffer(padBefore + 8 * times.length);
  const v = new DataView(b);
  times.forEach((t, i) => v.setFloat32(padBefore + 4 * i, t, true));
  fluxes.forEach((f, i) => v.setFloat32(padBefore + 4 * (times.length + i), f, true));
  return b;
}
const entry = (n: number, offset = 0): LightCurveEntry => ({ ticId: 1, sector: 2, file: "x.bin", offset, n, cadenceS: 120, t0Btjd: 1, packed: null });

describe("the three fixture curves", () => {
  it.each([
    [ALGOL, 1831, 0.00486125098541379, 23.63136100769043, 1.0219656229019165, 0.9859640598297119],
    [POLARIS, 1832, 0.005555645562708378, 24.790435791015625, 1.0173497200012207, 0.9865299463272095],
    [PROXIMA, 1949, 0.0034723191056400537, 22.546157836914062, 1.0001698732376099, 0.9998992681503296],
  ])("TIC %s has n points from the index, and its first and last values match the file", (tic, n, t0, t1, f0, f1) => {
    const e = entryOf(tic);
    const c = decodeLightCurve(fixtureBytes(`lightcurves/${e.file}`), e);
    expect(e.n).toBe(n);
    expect(c.n).toBe(n);
    expect(c.time).toHaveLength(n);
    expect(c.flux).toHaveLength(n);
    expect(c.time[0]).toBeCloseTo(t0, 6);
    expect(c.time[n - 1]).toBeCloseTo(t1, 5);
    expect(c.flux[0]).toBeCloseTo(f0, 6);
    expect(c.flux[n - 1]).toBeCloseTo(f1, 6);
    expect(c.ticId).toBe(tic);
  });
  it("carries the sector and the cadence of the index entry", () => {
    const c = decodeLightCurve(fixtureBytes("lightcurves/346783960_s0018.bin"), entryOf(ALGOL));
    expect(c.sector).toBe(18);
    expect(c.cadenceS).toBe(120);
  });
  it("times only ever go forward", () => {
    const c = decodeLightCurve(fixtureBytes("lightcurves/388857263_s0011.bin"), entryOf(PROXIMA));
    for (let i = 1; i < c.n; i++) expect(c.time[i]!).toBeGreaterThan(c.time[i - 1]!);
  });
});

describe("the layout", () => {
  it("reads times first and fluxes second, as little-endian float32", () => {
    const c = decodeLightCurve(bytesOf([0, 0.5, 1], [1, 0.25, 1.5]), entry(3));
    expect([...c.time]).toEqual([0, 0.5, 1]);
    expect([...c.flux]).toEqual([1, 0.25, 1.5]);
  });
  it("reads a curve that starts part-way into a bigger file (the release's shards), by the index's offset", () => {
    const c = decodeLightCurve(bytesOf([0, 1], [1, 2], 12), entry(2, 12));
    expect([...c.time]).toEqual([0, 1]);
    expect([...c.flux]).toEqual([1, 2]);
  });
  it("copies the numbers, so the caller may drop the file's buffer", () => {
    const b = bytesOf([0, 1], [1, 2]);
    const c = decodeLightCurve(b, entry(2));
    new DataView(b).setFloat32(0, 99, true);
    expect(c.time[0]).toBe(0);
  });
  it("keeps a missing flux (NaN) as NaN and does not repair it", () => {
    const c = decodeLightCurve(bytesOf([0, 1, 2], [1, Number.NaN, 1]), entry(3));
    expect(Number.isNaN(c.flux[1])).toBe(true);
  });
});

describe("a damaged file is refused, with the file and the rule", () => {
  const refuse = (fn: () => unknown, rule: string) => {
    let caught: unknown;
    try {
      fn();
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(DataError);
    expect((caught as DataError).rule).toBe(rule);
    expect((caught as DataError).file).toContain("lightcurves/x.bin");
  };
  it("too short for n points", () => refuse(() => decodeLightCurve(bytesOf([0, 1], [1, 1]), entry(3)), "length"));
  it("an offset that runs past the end", () => refuse(() => decodeLightCurve(bytesOf([0, 1], [1, 1]), entry(2, 8)), "length"));
  it("a time that goes backwards or stands still", () => {
    refuse(() => decodeLightCurve(bytesOf([0, 2, 1], [1, 1, 1]), entry(3)), "order");
    refuse(() => decodeLightCurve(bytesOf([0, 1, 1], [1, 1, 1]), entry(3)), "order");
  });
  it("a time that is not a number", () => refuse(() => decodeLightCurve(bytesOf([0, Number.NaN, 2], [1, 1, 1]), entry(3)), "finite"));
  it("an infinite time", () => refuse(() => decodeLightCurve(bytesOf([0, 1, Number.POSITIVE_INFINITY], [1, 1, 1]), entry(3)), "finite"));
});

describe("loading through the index", () => {
  it("fetches the file the index names, from the fixed base, and decodes it", async () => {
    const log: string[] = [];
    const c = await loadLightCurve(fixtureSource({}, log), entryOf(ALGOL));
    expect(log).toEqual(["lightcurves/346783960_s0018.bin"]);
    expect(c.n).toBe(1831);
  });
  it("refuses a file bigger than a shard may be", async () => {
    const huge = new Uint8Array(9 * 1024 * 1024);
    await expect(loadLightCurve(fixtureSource({ "lightcurves/346783960_s0018.bin": huge }), entryOf(ALGOL))).rejects.toBeInstanceOf(DataError);
  });
});

describe("the compact form, for every star at once", () => {
  const json = (over: Record<string, unknown> = {}) => ({
    format: "star-search-lightcurves", version: 2, byte_order: "little", stars_per_file: 2, cadence_s: 120,
    curves: { tic_id: [7, 8, 9], sector: [1, 2, 3], t0_btjd: [1, 2, 3], step_s: [1800, 1800, 3600], n: [2, 4, 3], low: [0.9, 0.5, 1], high: [1.1, 1.5, 1] },
    ...over,
  });
  it("finds each curve in its file and turns whole numbers back into light, leaving gaps out", () => {
    const i = parseLightCurveIndex(json());
    expect(i.curves.map((c) => [c.file, c.offset])).toEqual([["c000.bin", 0], ["c000.bin", 4], ["c001.bin", 0]]);
    const file = Uint16Array.from([1, 2, 0, 65535, 32767, 65534]).buffer;
    const c = decodeLightCurve(file, i.byTic.get(8)![0]);
    expect(c.n).toBe(3);
    expect([...c.time].map((t) => Math.round(t * 48))).toEqual([0, 2, 3]);
    [0.5, 1, 1.5].forEach((v, k) => expect(c.flux[k]).toBeCloseTo(v, 4));
    expect(() => decodeLightCurve(file.slice(0, 10), i.byTic.get(8)![0])).toThrow(/length|bytes/);
  });
  it("refuses lists of different lengths, a star listed twice, and numbers out of range", () => {
    const curves = json().curves;
    for (const bad of [{ ...curves, n: [2, 4] }, { ...curves, tic_id: [7, 7, 9] }, { ...curves, n: [2, -4, 3] }, { ...curves, low: [0, "x", 1] }, null])
      expect(() => parseLightCurveIndex(json({ curves: bad }))).toThrow(DataError);
    expect(() => parseLightCurveIndex(json({ stars_per_file: 0 }))).toThrow(DataError);
  });
});
