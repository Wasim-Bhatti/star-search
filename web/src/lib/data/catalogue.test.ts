// Study tier: PLUMBING
//
// Loading the catalogue from the fixtures: what is fetched, what reads back, the null
// rules, and that a damaged file stops the load with an error that names the file.
import { describe, expect, it } from "vitest";
import { decodeCatalogue, loadCatalogue } from "./catalogue";
import { FIRST_VIEW, isColumnName, COLUMN_NAMES } from "./schema";
import { copyIndex, fixtureBytes, fixtureSource, rawFloat32 } from "./testing";
import { DataError, plainMessage } from "./types";

const rawU32 = (name: string, row: number) => new DataView(fixtureBytes(`stars/${name}.bin`)).getUint32(row * 4, true);

describe("what is fetched", () => {
  it("fetches the index and only the five first-view columns by default", async () => {
    const log: string[] = [];
    const c = await loadCatalogue(fixtureSource({}, log));
    expect(log.sort()).toEqual(
      ["stars/columns.json", ...FIRST_VIEW.map((n) => `stars/${n}.bin`)].sort(),
    );
    expect(c.rows).toBe(50);
    expect(c.has("glon_deg")).toBe(true);
    expect(c.has("abs_mag")).toBe(false);
  });

  it("loads more columns later, once each, and refuses to hand out a column that is not loaded", async () => {
    const log: string[] = [];
    const c = await loadCatalogue(fixtureSource({}, log));
    expect(() => c.column("abs_mag")).toThrow(/not-loaded|not been loaded/);
    await c.loadColumns(["abs_mag", "abs_mag_err", "glon_deg"]);
    await c.loadColumns(["abs_mag"]);
    expect(log.filter((p) => p === "stars/abs_mag.bin")).toHaveLength(1);
    expect(log.filter((p) => p === "stars/glon_deg.bin")).toHaveLength(1);
    expect(c.column("abs_mag")).toHaveLength(50);
  });

  it("loads text.json only when asked, and only once", async () => {
    const log: string[] = [];
    const c = await loadCatalogue(fixtureSource({}, log));
    expect(log).not.toContain("stars/text.json");
    const [a, b] = await Promise.all([c.text(), c.text()]);
    expect(a).toBe(b);
    expect(log.filter((p) => p === "stars/text.json")).toHaveLength(1);
  });

  it("loads every column with 'all', and says it is showing fixtures", async () => {
    const c = await loadCatalogue(fixtureSource(), "all");
    expect(COLUMN_NAMES.every((n) => c.has(n))).toBe(true);
    expect(c.illustrative).toBe(true);
  });

  it("does not call a real release illustrative", async () => {
    // The files say what they are ("sample" in columns.json); where they are served from does not matter.
    const from = fixtureSource();
    const release = async (path: string, max: number) => {
      const json = (await from.json(path, max)) as Record<string, unknown>;
      return path === "stars/columns.json" ? { ...json, sample: undefined } : json;
    };
    expect((await loadCatalogue({ ...from, json: release })).illustrative).toBe(false);
    expect((await loadCatalogue({ ...from, base: "/data/map/" })).illustrative).toBe(true);
  });

  it("asks for a column the index does not have and fails with the column's name", async () => {
    const c = await loadCatalogue(fixtureSource());
    await expect(c.loadColumns(["not_a_column" as never])).rejects.toThrow(/required-column/);
    expect(isColumnName("not_a_column")).toBe(false);
  });
});

describe("what reads back", () => {
  it("every number in the first-view columns equals the bytes in the files, for all 50 stars", async () => {
    const c = await loadCatalogue(fixtureSource());
    for (const name of ["glon_deg", "dist_pc", "mag", "teff_k"] as const) {
      for (let i = 0; i < c.rows; i++) {
        const raw = rawFloat32(name, i);
        const got = c.column(name)[i];
        expect(Object.is(got, raw) || (Number.isNaN(got) && Number.isNaN(raw)), `${name}[${i}]`).toBe(true);
      }
    }
  });

  it("Sirius and Proxima Centauri read back with the values the fixture files hold", async () => {
    const c = await loadCatalogue(fixtureSource(), "all");
    const t = await c.text();
    const sirius = t.name.indexOf("Sirius");
    const proxima = t.name.indexOf("Proxima Centauri");
    expect([sirius, proxima]).toEqual([1, 2]);
    // Hipparcos and HD numbers of Sirius are 32349 and 48915; Proxima has a HIP number only.
    expect([c.column("hip")[sirius], c.column("hd")[sirius]]).toEqual([32349, 48915]);
    expect(c.column("hip")[proxima]).toBe(70890);
    for (const [row, name] of [[sirius, "Sirius"], [proxima, "Proxima Centauri"]] as const) {
      for (const col of ["ra_deg", "dec_deg", "glon_deg", "glat_deg", "dist_pc", "mag", "teff_k", "abs_mag", "pm_ra_mas_yr"] as const) {
        const raw = rawFloat32(col, row);
        expect(c.column(col)[row], `${name} ${col}`).toBe(raw);
      }
      for (const col of ["star_id", "hip", "hd"] as const) expect(c.column(col)[row]).toBe(rawU32(col, row));
    }
    expect(c.column("dec_deg")[sirius]).toBeCloseTo(-16.713, 2);
    expect(c.column("dec_deg")[proxima]).toBeCloseTo(-62.679, 2);
    expect(c.label("dist_source", sirius)).toBe("Hipparcos (van Leeuwen 2007)");
    expect(c.label("dist_source", proxima)).toBe("Gaia DR3");
    expect(c.label("teff_source", sirius)).toBe("TIC (version 20190415)");
    expect(c.rowOfTic(322899250)).toBe(sirius);
    expect(c.rowOfTic(388857263)).toBe(proxima);
    expect(c.rowOfTic(1)).toBeUndefined();
  });

  it("writes missing values the way the format says: 0 for ids, NaN for numbers, text empty", async () => {
    const c = await loadCatalogue(fixtureSource(), "all");
    const t = await c.text();
    const row = t.name.indexOf("Gl 695C"); // no TIC number, no Hipparcos number
    expect(Number.isNaN(c.column("tic_id")[row])).toBe(true);
    expect(c.column("hip")[row]).toBe(0);
    const unknown = t.name.indexOf("Gl 490B");
    expect(c.column("teff_k")[unknown]).toBeNaN();
    expect(t.gaia_dr3[unknown]).toBe("");
  });

  it("a label code of 255 reads as 'no label'", async () => {
    const buffer = fixtureBytes("stars/teff_source.bin").slice(0);
    new Uint8Array(buffer)[3] = 255;
    const c = await loadCatalogue(fixtureSource({ "stars/teff_source.bin": buffer }), "all");
    expect(c.label("teff_source", 3)).toBeNull();
    expect(c.label("teff_source", 1)).not.toBeNull();
  });
});

describe("a damaged file stops the load", () => {
  const damage = async (path: string, bytes: ArrayBuffer | object) => {
    try {
      await loadCatalogue(fixtureSource({ [path]: bytes }), "all");
    } catch (e) {
      if (e instanceof DataError) return e;
      throw e;
    }
    throw new Error("expected the load to fail");
  };

  it("a truncated column names the file and the rule, and no catalogue comes back", async () => {
    const e = await damage("stars/mag.bin", fixtureBytes("stars/mag.bin").slice(0, 196));
    expect([e.file, e.rule]).toEqual(["stars/mag.bin", "truncated"]);
    expect(e.plain).toMatch(/not drawing any stars/);
    expect(plainMessage(e)).toBe(e.plain);
  });

  it("an oversized column", async () => {
    const e = await damage("stars/dist_pc.bin", new Uint8Array(1_000_000).buffer);
    expect([e.file, e.rule]).toEqual(["stars/dist_pc.bin", "oversized"]);
  });

  it("a column with an infinite distance", async () => {
    const b = fixtureBytes("stars/dist_pc.bin").slice(0);
    new DataView(b).setFloat32(8, Infinity, true);
    const e = await damage("stars/dist_pc.bin", b);
    expect([e.file, e.rule]).toEqual(["stars/dist_pc.bin", "finite"]);
  });

  it("a star marked sure with no distance", async () => {
    const b = fixtureBytes("stars/dist_pc.bin").slice(0);
    new DataView(b).setFloat32(4, NaN, true); // Sirius, class sure
    const e = await damage("stars/dist_pc.bin", b);
    expect([e.file, e.rule]).toEqual(["stars/dist_pc.bin", "distance-for-class"]);
  });

  it("an index that is not JSON, or lists another file", async () => {
    const bad = await damage("stars/columns.json", new TextEncoder().encode("not json").buffer);
    expect([bad.file, bad.rule]).toEqual(["stars/columns.json", "not-json"]);
    const i = copyIndex();
    i.rows = 49;
    expect((await damage("stars/columns.json", i)).rule).toBe("bytes");
  });

  it("a text file with the wrong number of rows, only when the text is asked for", async () => {
    const c = await loadCatalogue(fixtureSource({ "stars/text.json": { name: [] } }));
    await expect(c.text()).rejects.toThrow(/stars\/text.json/);
  });

  it("an index or a text file far bigger than any real one is cut off at its cap", async () => {
    const hugeIndex = new TextEncoder().encode(JSON.stringify({ ...copyIndex(), padding: "x".repeat(70_000) }));
    const e = await damage("stars/columns.json", hugeIndex.buffer);
    expect([e.file, e.rule]).toEqual(["stars/columns.json", "oversized"]);
    const c = await loadCatalogue(fixtureSource({ "stars/text.json": new TextEncoder().encode(`{"name":["${"x".repeat(100_000)}"]}`) }));
    await expect(c.text()).rejects.toMatchObject({ file: "stars/text.json", rule: "oversized" });
  });

  it("any other failure still gives the visitor a plain sentence", () => {
    expect(plainMessage(new TypeError("Failed to fetch"))).toMatch(/could not be loaded/);
  });
});

describe("decodeCatalogue on its own", () => {
  it("needs the first-view columns", () => {
    expect(() => decodeCatalogue(copyIndex(), { mag: fixtureBytes("stars/mag.bin") })).toThrow(/required-column/);
  });
  it("refuses a buffer for a column it does not know", () => {
    const buffers = Object.fromEntries(FIRST_VIEW.map((n) => [n, fixtureBytes(`stars/${n}.bin`)]));
    expect(() => decodeCatalogue(copyIndex(), { ...buffers, evil: new ArrayBuffer(8) } as never)).toThrow(/column-name/);
  });
  it("cannot fetch more without a source", async () => {
    const buffers = Object.fromEntries(FIRST_VIEW.map((n) => [n, fixtureBytes(`stars/${n}.bin`)]));
    const c = decodeCatalogue(copyIndex(), buffers);
    await expect(c.loadColumns(["hip"])).rejects.toThrow(/no-source/);
    await expect(c.text()).rejects.toThrow(/no-source/);
  });
});
