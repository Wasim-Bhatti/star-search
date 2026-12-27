// Study tier: SUPPORTING
//
// The finer map of dust that the site ships: that its bricks land where they belong in the block on the card, and that it
// goes over into the wide map without an edge.
// Approach and trade-offs: a stand-in for the card keeps what it is given in a plain list, so the very bytes that a card would
// hold are looked at. The slow way they are held against is one brick at a time, number by number.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Source } from "../data";
import { DUST, dustAt, loadDust } from "./dust";
import { bringFine, FINE, loadBricks, parseFine } from "./finedust";
import type { GL } from "./gl/kit";

const DIR = "public/data/space/";
const disk = {
  base: DIR,
  json: async (path: string) => JSON.parse(readFileSync(DIR + path, "utf8")) as unknown,
  bytes: async (path: string) => new Uint8Array(readFileSync(DIR + path)).buffer,
} as unknown as Source;
const file = (await disk.json("dust/index.json", 1e5)) as Record<string, unknown>;
const index = parseFine(file);

const held = new Uint8Array(FINE.wide * FINE.wide * FINE.high);
let clashes = 0;
/** As much of a card as the loader uses. */
const card = (largest: number): GL => ({
  MAX_3D_TEXTURE_SIZE: 1, getParameter: () => largest, createTexture: () => ({}), bindTexture: () => {}, pixelStorei: () => {}, texImage3D: () => {}, texParameteri: () => {},
  texSubImage3D: (_t: number, _l: number, x: number, y: number, z: number, w: number, h: number, d: number, _f: number, _k: number, bytes: Uint8Array, from: number) => {
    for (let k = 0; k < d; k++) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const at = ((z + k) * FINE.wide + y + j) * FINE.wide + x + i, value = bytes[from + (k * h + j) * w + i];
      if (held[at] !== 0 && held[at] !== value) clashes++;
      held[at] = value;
    }
  },
}) as unknown as GL;
const texture = await bringFine(card(2048), disk);
const density = (x: number, y: number, z: number): number => (held[(z * FINE.wide + y) * FINE.wide + x] / 255) ** 2 * FINE.mostMagPerLy;

describe("the finer dust", () => {
  it("puts neighbours together so that the layer they share is the same in both", () => {
    expect(texture).not.toBeNull();
    expect(clashes).toBe(0);
  });
  it("has each number of a brick where the brick says it is", async () => {
    for (const { at, file: f, place } of index.bricks.filter((_, i) => i % 97 === 0)) {
      const bytes = (await loadBricks(disk, index, f)).subarray(place * 32 ** 3, (place + 1) * 32 ** 3);
      for (const [i, j, k] of [[0, 0, 0], [31, 0, 5], [7, 19, 30], [16, 16, 16]])
        expect(held[((at[2] * 31 + k) * FINE.wide + at[1] * 31 + j) * FINE.wide + at[0] * 31 + i]).toBe(bytes[(k * 32 + j) * 32 + i]);
    }
  });
  it("says at its rim what the wide map says there", async () => {
    const wide = await loadDust(disk);
    let [off, sum, n] = [0, 0, 0];
    for (let a = 0; a < FINE.wide; a += 7) for (let z = 40; z < 116; z += 9) for (const [x, y] of [[0, a], [FINE.wide - 1, a], [a, 0], [a, FINE.wide - 1]]) {
      const there = dustAt(wide, [(x / (FINE.wide - 1) * 2 - 1) * FINE.half[0], (y / (FINE.wide - 1) * 2 - 1) * FINE.half[1], (z / (FINE.high - 1) * 2 - 1) * FINE.half[2]])!;
      off += Math.abs(density(x, y, z) - there);
      sum += there;
      n++;
    }
    expect(n).toBeGreaterThan(2000);
    expect(off / sum).toBeLessThan(0.05);
  });
  it("is left out where a card takes no block of this size", async () => {
    expect(await bringFine(card(256), disk)).toBeNull();
  });
  it("covers no more than the wide map", () => {
    expect(FINE.half[0] * 2).toBeLessThan(DUST.across);
    expect(FINE.half[2] * 2).toBeLessThan(DUST.tall);
  });
  it.each([
    ["another version", { version: 2 }], ["another step", { step_pc: 10 }], ["a missing file", { files: [1] }],
    ["a brick outside the block", { bricks: [[16, 0, 0, 0, 0, 1], ...(file.bricks as unknown[]).slice(1)] }],
    ["a brick behind the end of its file", { bricks: [[0, 0, 0, 0, 9999, 1], ...(file.bricks as unknown[]).slice(1)] }],
    ["fewer bricks than the files hold", { bricks: [] }],
  ])("refuses %s", (_, change) => {
    expect(() => parseFine({ ...file, ...change })).toThrow();
  });
});
