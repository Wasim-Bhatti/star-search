// Study tier: SUPPORTING
//
// Galaxies of the cosmic web with a measured shape: which files are refused, and that each lands on its own point.
// Approach and trade-offs: small made-up files, so that each wrong one is wrong in one way. The shipped files are
// tried as well, because a row that points at the wrong galaxy would look right on the screen.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkFaces } from "./models/faces";
import { joined, parseOuter } from "./outer";

const who = (...pairs: number[]) => new Uint32Array(pairs).buffer;
const shapes = (n: number) => new Int8Array(5 * n).map((_, i) => i).buffer;

describe("parseOuter", () => {
  it("reads rows and catalogue numbers", () => {
    const o = parseOuter(who(2, 900, 5, 17), shapes(2), 6);
    expect([...o.rows, ...o.pgc]).toEqual([2, 5, 900, 17]);
  });
  it("refuses an empty file, a file cut short, a row that is not there, and rows out of order", () => {
    expect(() => parseOuter(who(), shapes(0), 6)).toThrow(/whole number/);
    expect(() => parseOuter(new ArrayBuffer(12), shapes(1), 6)).toThrow(/whole number/);
    expect(() => parseOuter(who(2, 900, 5, 17), shapes(1), 6)).toThrow(/5 bytes for 2/);
    expect(() => parseOuter(who(2, 900, 6, 17), shapes(2), 6)).toThrow(/row 6/);
    expect(() => parseOuter(who(5, 900, 5, 17), shapes(2), 6)).toThrow(/row 5/);
  });
});

it("stands each one behind the named ones, at its own place in the web", () => {
  const web = Uint16Array.from({ length: 18 }, (_, i) => 100 + i);
  const all = joined(new Uint16Array([1, 2, 3]), new Int8Array([9, 9, 9, 9, 9]), web, parseOuter(who(2, 900, 5, 17), shapes(2), 6));
  expect([...all.rows]).toEqual([1, 2, 3, 106, 107, 108, 115, 116, 117]);
  expect([...all.shapes]).toEqual([9, 9, 9, 9, 9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

it("reads the files the site ships", () => {
  const file = (name: string): ArrayBuffer => new Uint8Array(readFileSync(`public/data/space/${name}`)).buffer;
  const o = parseOuter(file("cosmos-who.bin"), file("cosmos-shapes.bin"), file("cosmos.bin").byteLength / 6);
  expect(o.rows.length).toBeGreaterThan(50_000);
  const numbered = o.pgc.filter((n) => n > 0);
  expect(new Set(numbered).size).toBe(numbered.length);
  expect(checkFaces(file("cosmos-faces.bin"), o.rows.length, "cosmos-faces.bin").length).toBeGreaterThan(0);
});
