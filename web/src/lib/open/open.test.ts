// Study tier: SUPPORTING
//
// Tests for opening a visitor's own table.
//
// Approach and trade-offs:
//   The FITS and VOTable files are written by Astropy, and the places it finds for the same rows
//   are the answers ours must match (tests/test_open_tables.py). Broken files are made here by
//   cutting and changing good ones: each must end in a plain sentence and never in a crash.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readFits } from "./fits";
import { guess, openTable, placeRows, readText, redshiftToLy, TableError, unitOf, type Placed } from "./table";

const file = (name: string): ArrayBuffer => {
  const b = readFileSync(join(import.meta.dirname, "fixtures", name));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const truth = JSON.parse(new TextDecoder().decode(file("expected.json"))) as { stars: number[][]; galaxies: number[][] };
const near = (p: Placed, want: number[][]) => want.forEach((w, i) => {
  const size = Math.hypot(...w);
  w.forEach((x, k) => expect(Math.abs(p.at[3 * i + k] - x) / size, `row ${i}`).toBeLessThan(2e-4));
});

describe("a FITS table", () => {
  const t = readFits(file("stars.fits"));
  it("is read as Astropy wrote it, past the picture before it", () => {
    expect(t.rows).toBe(5);
    expect(t.columns.map((c) => c.name)).toEqual(["Name", "RAJ2000", "DEJ2000", "Plx", "e_Plx", "Hits", "Big"]); // "Pair" holds lists and is passed over
    expect(t.columns[0].text).toEqual(["Sirius", "Vega", "Barnard's Star", "Too far", "Behind us"]);
    expect(t.columns[1].numbers![0]).toBe(101.28715533);
    expect(t.columns[1].unit).toBe("deg");
    expect([...t.columns[5].numbers!]).toEqual([5, -2, 700, 0, 32000]);
    expect(t.columns[6].numbers![0]).toBe(2 ** 40);
  });
  it("puts each star where Astropy does, and leaves out the ones nobody can place", () => {
    const m = guess(t);
    expect(m).toMatchObject({ name: 0, ra: 1, dec: 2, parallax: 3, parallaxError: 4 });
    const p = placeRows(t, m, "pc");
    expect([...p.row]).toEqual([0, 1, 2]);
    expect(p.leftOut).toBe(2);
    near(p, truth.stars);
  });
  it("has the walkthrough's sum right", () => expect(5760 + 3 * (4 + 8 + 8) + 4).toBe(5824));
  it("says so in words when the file is cut short, wherever that is", () => {
    const whole = file("stars.fits");
    for (const at of [10, 80, 2879, 2880, 5000, 8640, 11000, whole.byteLength - 2880]) expect(() => readFits(whole.slice(0, at)), `cut at ${at}`).toThrow(TableError);
  });
  it("does not believe a header that promises more than the file holds", () => {
    for (const [key, value] of [["NAXIS2", "99999999"], ["NAXIS1", "7"], ["TFIELDS", "-3"], ["NAXIS2", "1e999"], ["TFORM2", "'9Z'"]] as const) {
      const bytes = new Uint8Array(file("stars.fits").slice(0));
      const text = new TextDecoder("latin1").decode(bytes);
      const table = text.indexOf("XTENSION= 'BINTABLE'");
      const at = text.indexOf(key.padEnd(8) + "=", table);
      bytes.set(new TextEncoder().encode(`${key.padEnd(8)}= ${value}`.padEnd(80)), at);
      expect(() => readFits(bytes.buffer), key).toThrow(TableError);
    }
  });
});

describe("text tables", () => {
  it("reads commas, tabs and VizieR's own layout", () => {
    const a = readText('name,ra,dec,dist\n"Smith, J",10,20,5\nB,30,-40,\n');
    expect(a.columns[0].text).toEqual(["Smith, J", "B"]);
    expect(a.columns[3].numbers![1]).toBeNaN();
    const b = readText("#remark\nRAJ2000\tDEJ2000\tPlx\ndeg\tdeg\tmas\n-----\t-----\t---\n10.5\t-3\t12\n");
    expect(b.rows).toBe(1);
    expect(b.columns[2].unit).toBe("mas");
  });
  it("refuses what is not a table, in words", () => {
    for (const bad of ["", "hello", "one\ntwo\nthree"]) expect(() => readText(bad)).toThrow(TableError);
  });
  it("does not run or trust anything in the cells", () => {
    const t = readText("name,ra,dec\n=1+1,1,2\n<img src=x>,3,4\n");
    expect(t.columns[0].text).toEqual(["=1+1", "<img src=x>"]);
  });
});

describe("places", () => {
  it("turns redshifts into the distances Astropy gives", () => {
    truth.galaxies.forEach((w, i) => expect(redshiftToLy([0.1, 1, 6][i]) / Math.hypot(...w)).toBeCloseTo(1, 2)); // good to a thousandth: ours leaves out that neutrinos have weight
  });
  it("knows the unit of a distance from its name or unit", () => {
    expect(unitOf({ name: "dist_kpc", unit: "" })).toBe("kpc");
    expect(unitOf({ name: "D", unit: "Mpc" })).toBe("Mpc");
    expect(unitOf({ name: "dist_ly", unit: "" })).toBe("ly");
    expect(unitOf(undefined)).toBe("pc");
  });
  it("puts things with no distance on a ball, and says so", () => {
    const t = readText("ra,dec\n1,2\n200,-80\n");
    const p = placeRows(t, guess(t), "pc");
    expect(Math.hypot(p.at[0], p.at[1], p.at[2])).toBeCloseTo(1000, 2);
    expect(p.how).toContain("gives no distances");
  });
  it("asks for the columns it cannot do without", () => {
    const t = readText("name,colour\na,red\n");
    expect(() => placeRows(t, guess(t), "pc")).toThrow(/right ascension/);
  });
  it("refuses files that are too big or zipped before reading them", async () => {
    await expect(openTable(new File([new Uint8Array([0x1f, 0x8b, 8])], "a.fits.gz"))).rejects.toThrow(/zipped/);
    await expect(openTable({ size: 4e8 } as File)).rejects.toThrow(/300 MB/);
  });
});
