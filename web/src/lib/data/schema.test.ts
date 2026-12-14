// Study tier: PLUMBING
//
// Every check at the boundary, each tried with a malformed, a truncated and an oversized
// file: `columns.json`, a column file and `text.json`. A refusal must name the file and
// the rule (`DataError`), never a vague "bad data".
import { describe, expect, it } from "vitest";
import { MAX_ROWS, parseColumnIndex, parseTextFile, viewColumn, type ColumnName } from "./schema";
import { copyIndex, entryOf, fixtureBytes, fixtureJson, type IndexJson } from "./testing";
import { DataError } from "./types";

/** Runs `fn`, which must be refused, and returns the error. */
function refused(fn: () => unknown): DataError {
  try {
    fn();
  } catch (e) {
    if (e instanceof DataError) return e;
    throw e;
  }
  throw new Error("expected the file to be refused, but it was accepted");
}
const index = () => parseColumnIndex(fixtureJson("stars/columns.json"));

describe("columns.json", () => {
  it("accepts the fixture index", () => {
    const i = index();
    expect(i.rows).toBe(50);
    expect(i.columns.size).toBe(37);
    expect(i.text).toEqual(["name", "proper", "spect", "tyc", "gaia_dr3", "vsx_name", "tess_sectors"]);
  });

  const cases: [string, string, (i: IndexJson) => unknown][] = [
    ["a list, not an object", "type", () => []],
    ["null", "type", () => null],
    ["the wrong format", "format", (i) => ({ ...i, format: "something-else" })],
    ["version 2", "version", (i) => ({ ...i, version: 2 })],
    ["big-endian", "byte-order", (i) => ({ ...i, byte_order: "big" })],
    ["rows 0", "rows", (i) => ({ ...i, rows: 0 })],
    ["rows negative", "rows", (i) => ({ ...i, rows: -50 })],
    ["rows fractional", "rows", (i) => ({ ...i, rows: 50.5 })],
    ["rows as text", "rows", (i) => ({ ...i, rows: "50" })],
    ["rows past the limit", "rows", (i) => ({ ...i, rows: MAX_ROWS + 1 })],
    ["columns not a list", "columns", (i) => ({ ...i, columns: {} })],
    ["too many columns", "columns", (i) => ({ ...i, columns: [...i.columns, ...i.columns] })],
    ["an entry that is not an object", "column-entry", (i) => ({ ...i, columns: ["dist_pc"] })],
    ["an unexpected column name", "column-name", (i) => { entryOf(i, "hip").name = "evil"; return i; }],
    ["a column named like an object property", "column-name", (i) => { entryOf(i, "hip").name = "constructor"; return i; }],
    ["a column named __proto__", "column-name", (i) => { entryOf(i, "hip").name = "__proto__"; return i; }],
    ["a column listed twice", "column-duplicate", (i) => { Object.assign(entryOf(i, "hip"), { name: "hd", file: "hd.bin" }); return i; }],
    ["a file name that climbs out of the folder", "file-name", (i) => { entryOf(i, "hip").file = "../hip.bin"; return i; }],
    ["a file name with another host in it", "file-name", (i) => { entryOf(i, "hip").file = "//evil.example/hip.bin"; return i; }],
    ["a column file of the wrong type", "dtype", (i) => { entryOf(i, "dist_pc").dtype = "<f8"; return i; }],
    ["a declared byte count that disagrees with the rows", "bytes", (i) => { entryOf(i, "dist_pc").bytes = 199; return i; }],
    ["categories on a number column", "categories", (i) => { entryOf(i, "dist_pc").categories = ["a"]; return i; }],
    ["a category column without labels", "categories", (i) => { delete entryOf(i, "dist_class").categories; return i; }],
    ["a distance class we do not know", "categories", (i) => { entryOf(i, "dist_class").categories = ["sure", "rough", "maybe"]; return i; }],
    ["the same label twice", "categories", (i) => { entryOf(i, "mag_band").categories = ["V", "V"]; return i; }],
    ["a label that is not text", "categories", (i) => { entryOf(i, "mag_band").categories = ["V", 5]; return i; }],
    ["a first-view column missing", "required-column", (i) => ({ ...i, columns: i.columns.filter((c) => c.name !== "teff_k") })],
    ["a text entry of the wrong shape", "text-index", (i) => ({ ...i, text: { file: "http://evil.example/text.json", columns: [], null: "" } })],
    ["an unexpected text column", "text-index", (i) => ({ ...i, text: { ...i.text, columns: ["name", "password"] } })],
  ];
  it.each(cases)("refuses %s", (_what, rule, damage) => {
    const e = refused(() => parseColumnIndex(damage(copyIndex())));
    expect(e.rule).toBe(rule);
    expect(e.file).toBe("stars/columns.json");
    expect(e.message).toContain(`(rule: ${rule})`);
  });

  it("refuses a column file name that no folder holds, with the column and the file in the message", () => {
    const i = copyIndex();
    entryOf(i, "hip").file = "hip.bin?x=1";
    expect(refused(() => parseColumnIndex(i)).message).toContain("hip: file is");
  });
});

describe("a column file", () => {
  const i = index();
  const good = (name: ColumnName) => fixtureBytes(`stars/${name}.bin`);
  const edit = (name: ColumnName, change: (v: DataView) => void) => {
    const b = good(name).slice(0);
    change(new DataView(b));
    return b;
  };

  it("is viewed without a copy: the typed array shares the fetched buffer", () => {
    const b = good("dist_pc");
    expect(viewColumn(i, "dist_pc", b).buffer).toBe(b);
  });

  it.each([
    ["dist_pc", 4], ["tic_id", 8], ["dist_class", 1], ["near", 1], ["hip", 4],
  ] as [ColumnName, number][])("%s: one value short is truncated, one value long is oversized", (name, size) => {
    const b = good(name);
    const short = refused(() => viewColumn(i, name, b.slice(0, b.byteLength - size)));
    expect(short.rule).toBe("truncated");
    expect(short.file).toBe(`stars/${name}.bin`);
    const long = refused(() => viewColumn(i, name, new Uint8Array([...new Uint8Array(b), ...new Uint8Array(size)]).buffer));
    expect(long.rule).toBe("oversized");
  });

  it("refuses an empty file and a file cut in the middle of a number", () => {
    expect(refused(() => viewColumn(i, "dist_pc", new ArrayBuffer(0))).rule).toBe("truncated");
    expect(refused(() => viewColumn(i, "dist_pc", good("dist_pc").slice(0, 199))).rule).toBe("truncated");
  });

  it("refuses a file that is far too big without reading its values", () => {
    expect(refused(() => viewColumn(i, "dist_pc", new ArrayBuffer(50_000_000))).rule).toBe("oversized");
  });

  const bad: [ColumnName, string, number][] = [
    ["dist_pc", "infinite", Infinity],
    ["dist_pc", "infinite", -Infinity],
    ["dist_pc", "range", -3],
    ["dist_pc", "range", 0],
    ["dist_pc", "range", 1e9],
    ["glon_deg", "finite", NaN],
    ["glon_deg", "range", 400],
    ["glat_deg", "range", 91],
    ["ra_deg", "finite", NaN],
    ["mag", "finite", NaN],
    ["mag", "range", 1e30],
    ["teff_k", "range", 0],
    ["teff_k", "range", -5],
    ["teff_k", "finite", Infinity],
  ];
  it.each(bad)("%s: a value that breaks the %s rule is refused", (name, rule, value) => {
    const b = edit(name, (v) => v.setFloat32(4 * 7, value, true));
    const e = refused(() => viewColumn(i, name, b));
    expect(e.rule).toBe(rule === "infinite" ? "finite" : rule);
    expect(e.message).toContain("row 7");
  });

  it("allows NaN where the format says a value may be missing", () => {
    const b = edit("teff_k", (v) => v.setFloat32(0, NaN, true));
    expect(viewColumn(i, "teff_k", b)[0]).toBeNaN();
    const d = edit("dist_hi_pc", (v) => v.setFloat32(0, NaN, true));
    expect(viewColumn(i, "dist_hi_pc", d)[0]).toBeNaN();
  });

  it("refuses a TIC ID that is not a whole number, or is negative, or is infinite", () => {
    for (const value of [12.5, -4, Infinity, 2 ** 60]) {
      const b = edit("tic_id", (v) => v.setFloat64(8 * 3, value, true));
      expect(refused(() => viewColumn(i, "tic_id", b)).rule).toMatch(/finite|range|integer/);
    }
  });

  it("refuses a yes/no value that is neither 0 nor 1", () => {
    const b = edit("near", (v) => v.setUint8(9, 2));
    expect(refused(() => viewColumn(i, "near", b)).rule).toBe("bool");
  });

  it("refuses a category code with no label, and a missing distance class", () => {
    const labels = (entryOf(copyIndex(), "dist_class").categories as string[]).length;
    const b = edit("dist_class", (v) => v.setUint8(9, labels));
    expect(refused(() => viewColumn(i, "dist_class", b)).rule).toBe("category-code");
    const none = edit("dist_class", (v) => v.setUint8(9, 255));
    expect(refused(() => viewColumn(i, "dist_class", none)).message).toContain("no distance class");
    // 255 is allowed where a label may be missing.
    const ok = edit("teff_source", (v) => v.setUint8(9, 255));
    expect(viewColumn(i, "teff_source", ok)[9]).toBe(255);
  });

  it("refuses a column the index does not list", () => {
    const i2 = parseColumnIndex({ ...copyIndex(), columns: copyIndex().columns.filter((c) => c.name !== "hip") });
    expect(refused(() => viewColumn(i2, "hip", good("hip"))).rule).toBe("required-column");
  });
});

describe("text.json", () => {
  const i = index();
  const text = () => structuredClone(fixtureJson("stars/text.json")) as Record<string, unknown[]>;

  it("accepts the fixture text", () => {
    const t = parseTextFile(text(), i);
    expect(t.name[1]).toBe("Sirius");
    expect(t.gaia_dr3[2]).toBe("5853498713190525696");
  });

  const cases: [string, string, (t: Record<string, unknown[]>) => unknown][] = [
    ["a list, not an object", "type", () => []],
    ["a missing column", "type", (t) => { delete t.name; return t; }],
    ["a column that is not a list", "type", (t) => ({ ...t, name: "Sirius" })],
    ["an unexpected column", "column-name", (t) => ({ ...t, password: [] })],
    ["too few values (truncated)", "length", (t) => { t.name = t.name.slice(0, 49); return t; }],
    ["too many values (oversized)", "length", (t) => { t.name = [...t.name, "extra"]; return t; }],
    ["a value that is not text", "type", (t) => { t.name[3] = 7; return t; }],
    ["null in place of text", "type", (t) => { t.proper[3] = null; return t; }],
    ["a very long name", "length", (t) => { t.name[3] = "x".repeat(121); return t; }],
    ["a Gaia ID with letters", "id-text", (t) => { t.gaia_dr3[2] = "58534987131905256x6"; return t; }],
    ["a Gaia ID of 20 digits", "length", (t) => { t.gaia_dr3[2] = "58534987131905256961"; return t; }],
    ["a Gaia ID with a minus sign", "id-text", (t) => { t.gaia_dr3[2] = "-5853498713"; return t; }],
    ["a Gaia ID written as a number", "type", (t) => { t.gaia_dr3[2] = 5853498713190525952; return t; }],
    ["a sector list that is not numbers", "id-text", (t) => { t.tess_sectors[0] = "18;abc"; return t; }],
    ["a Tycho number of the wrong shape", "id-text", (t) => { t.tyc[0] = "not-a-tyc"; return t; }],
    ["a control character in a name", "control-character", (t) => { t.name[0] = "Al\u0000gol"; return t; }],
    ["a line separator in a name", "control-character", (t) => { t.name[0] = "Al" + String.fromCharCode(0x2028) + "gol"; return t; }],
  ];
  it.each(cases)("refuses %s", (_what, rule, damage) => {
    const e = refused(() => parseTextFile(damage(text()), i));
    expect(e.rule).toBe(rule);
    expect(e.file).toBe("stars/text.json");
  });

  it("refuses text when the index lists no text file", () => {
    const { text: _text, ...without } = copyIndex();
    expect(refused(() => parseTextFile(text(), parseColumnIndex(without))).rule).toBe("text-index");
  });
});
