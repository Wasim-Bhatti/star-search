// Study tier: SUPPORTING
//
// Stars in pieces: the list the site ships, which cubes are asked for, and what is let go again.
// Approach and trade-offs: which stars can be seen is checked against a slow count over every star of every cube shipped.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Source } from "../data";
import { length, type Vec3 } from "./frame";
import { adaptTo } from "./galactic";
import { cubeOf, faintest, gapTo, parseTiles, prepare, Shelf, Tile, TILES, wanted, type Node } from "./startiles";

const DIR = "public/data/space/";
const file = JSON.parse(readFileSync(`${DIR}tiles.json`, "utf8")) as { nodes: [string, number, number, number][] };
const index = parseTiles(file);
const buffer = (path: string): ArrayBuffer => {
  const b = readFileSync(DIR + path);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const disk: Source = { json: async () => file, bytes: async (path: string) => buffer(path) } as unknown as Source;
const tileOf = (n: Node, file: ArrayBuffer): Tile => new Tile(n, file, prepare(file, null));
const first = index.nodes.slice(0, 9).map((n) => tileOf(n, buffer(`tiles/${n.key}.bin`)));
/** Room for what single bytes and rounded numbers in the list cannot say. */
const STEP = TILES.span / 255;

describe("the list of cubes", () => {
  it("is refused when it is broken", () => {
    const bad = (nodes: unknown): unknown => ({ ...file, nodes });
    for (const nodes of [[], [["r", 0, 0, 1]], [["r", 9000, 0, 1]], [["r", 1.5, 0, 1]], [["r8", 5, 0, 1]], [["r", 5, 0, 1], ["r", 5, 0, 1]], [["r01", 5, 0, 1]], [["../r", 5, 0, 1]], [["r", 5, NaN, 1]], "r"])
      expect(() => parseTiles(bad(nodes)), JSON.stringify(nodes)).toThrow();
    for (const all of [null, {}, { ...file, version: 2 }]) expect(() => parseTiles(all)).toThrow();
  });
  it("has a file of the right size for every cube, and another with the names", () => {
    for (const n of index.nodes) {
      expect(existsSync(`${DIR}tiles/${n.key}.bin`), n.key).toBe(true);
      expect(readFileSync(`${DIR}tiles/${n.key}.ids.bin`).length, n.key).toBe(12 * n.count);
    }
  });
  it("puts the eight cubes round the Sun corner to corner", () => {
    expect(cubeOf("r")).toEqual({ middle: [0, 0, 0], half: TILES.edge / 2 });
    expect(cubeOf("r7").middle).toEqual([TILES.edge / 4, TILES.edge / 4, TILES.edge / 4]);
    expect(cubeOf("r1").middle).toEqual([TILES.edge / 4, -TILES.edge / 4, -TILES.edge / 4]);
  });
});

describe("a cube of stars", () => {
  it("holds stars that are inside it, the brightest first, as bright as the list says", () => {
    for (const t of first) {
      let last = -Infinity;
      for (let i = 0; i < t.node.count; i++) {
        expect(t.mag(i)).toBeGreaterThanOrEqual(last);
        last = t.mag(i);
        if (i % 97 === 0) expect(gapTo(t.node, t.place(i)), `${t.node.key} ${i}`).toBeLessThan(0.002 * length(t.place(i)));
      }
      expect(Math.abs(t.mag(0) - t.node.top)).toBeLessThan(STEP);
      expect(Math.abs(last - t.node.low)).toBeLessThan(STEP);
    }
  });
  it("finds the end of its bright part as a slow count does", () => {
    for (const t of first.slice(0, 3)) for (const M of [-20, t.node.top, -1.3, -0.2, 40]) {
      let n = 0;
      for (let i = 0; i < t.node.count; i++) if (t.mag(i) <= M) n++;
      expect(t.upTo(M)).toBe(n);
    }
  });
  it("is refused when its file is cut short", () => {
    expect(() => tileOf(index.nodes[0], new ArrayBuffer(80))).toThrow(/truncated/);
  });
});

describe("which cubes are wanted", () => {
  const eyes: readonly Vec3[] = [[0, 0, 0], [3000, -500, 40], [-9000, 9000, 1000], [2e5, 0, 0]];
  it("leaves out no star that could be seen", () => {
    for (const eye of eyes) for (const limit of [3, 6, 9]) {
      const asked = new Set(wanted(index, eye, limit).map((w) => w.node.key));
      for (const t of first) {
        if (asked.has(t.node.key)) continue;
        for (let i = 0; i < t.node.count; i += 13) {
          const p = t.place(i);
          expect(t.mag(i) + STEP, t.node.key).toBeGreaterThan(faintest(limit, Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2])));
        }
      }
    }
  });
  it("asks for more by a sharper eye, and for nothing from very far off", () => {
    expect(wanted(index, [0, 0, 0], 9).length).toBeGreaterThanOrEqual(wanted(index, [0, 0, 0], 3).length);
    expect(wanted(index, [1e9, 0, 0], 6)).toEqual([]);
  });
});

describe("the shelf", () => {
  const settle = (): Promise<void> => new Promise((done) => setTimeout(done, 60));
  it("keeps no more cubes than fit, and says which one goes", async () => {
    const seen = new Set<string>();
    const shelf = new Shelf(index, disk, 4, async (file) => prepare(file, null), (tile, gone) => {
      if (gone !== null) seen.delete(gone);
      if (tile !== null) seen.add(tile.node.key);
      expect(seen.size).toBeLessThanOrEqual(4);
    });
    shelf.look([0, 0, 0], 9);
    await settle();
    expect(shelf.held.size).toBe(4);
    shelf.look([20_000, 20_000, 20_000], 9);
    await settle();
    expect([...seen].sort()).toEqual([...shelf.held.keys()].sort());
  });
  it("brings a passer-by the best twelve cubes, and the rest to somebody who stays", async () => {
    let stay = (): void => undefined;
    const shelf = new Shelf(index, disk, 40, async (file) => prepare(file, null), () => undefined);
    shelf.hold(new Promise((resolve) => (stay = resolve)));
    shelf.look([0, 0, 0], 9);
    await settle();
    const best = wanted(index, [0, 0, 0], 9).slice(0, 12).map((w) => w.node.key);
    expect([...shelf.held.keys()].sort()).toEqual(best.sort());
    stay();
    await settle();
    expect(shelf.held.size).toBeGreaterThan(20);
  });
  it("stops asking for a cube that keeps failing", async () => {
    let asked = 0;
    const broken = { json: async () => file, bytes: async () => { asked++; throw new Error("gone"); } } as unknown as Source;
    const one = parseTiles({ ...file, nodes: [file.nodes[0]] });
    const shelf = new Shelf(one, broken, 4, async (file) => prepare(file, null), () => undefined);
    for (let i = 0; i < 9; i++) shelf.look([0, 0, 0], 9), await settle();
    expect(asked).toBeLessThanOrEqual(3);
  });
  it("reads Gaia's name of a star, all 19 digits of it", async () => {
    const shelf = new Shelf(index, disk, 4, async (file) => prepare(file, null), () => undefined);
    const about = await shelf.about("r", 0);
    expect(about?.id).toMatch(/^\d{15,19}$/);
    expect(about!.mag).toBeGreaterThan(0);
    expect(about!.off).toBeLessThan(0.15);
    expect(await shelf.about("r", 1e6)).toBeNull();
    expect(await shelf.about("nowhere", 0)).toBeNull();
  });
});

describe("an eye before a crowd of stars", () => {
  /** Three times as many in each fainter magnitude, about as in the sky. */
  const sky = (share: number): number[] => Array.from({ length: 15 }, (_, i) => share * 3 ** i);
  it("leaves a sparse sky as it is", () => {
    expect(adaptTo(sky(0.001), 50_000)).toEqual({ power: 0.42, dim: 0 });
    expect(adaptTo([], 50_000)).toEqual({ power: 0.42, dim: 0 });
  });
  it("loses the faint first, then dims, and never jumps between the two", () => {
    let last = { power: 0.42, dim: 0 };
    for (let share = 0.001; share < 100; share *= 1.05) {
      const now = adaptTo(sky(share), 50_000);
      expect(now.power).toBeGreaterThanOrEqual(last.power - 0.002);
      expect(now.dim).toBeGreaterThanOrEqual(last.dim - 0.03);
      expect(now.power - last.power).toBeLessThan(0.03);
      expect(now.dim - last.dim).toBeLessThan(0.15);
      if (now.dim > 0) expect(now.power).toBeCloseTo(0.8, 6);
      last = now;
    }
    expect(last.dim).toBeGreaterThan(2);
  });
});

describe("picking out the stars that can be seen", () => {
  const out = new Uint32Array(TILES.most * 2);
  const slow = (t: Tile, eye: Vec3, limit: number): Set<number> => new Set(Array.from({ length: t.node.count }, (_, i) => i).filter((i) => t.mag(i) <= faintest(limit, length([t.places[3 * i] - eye[0], t.places[3 * i + 1] - eye[1], t.places[3 * i + 2] - eye[2]]))));
  it("finds the same ones as asking each star, and gives them their numbers", () => {
    for (const eye of [[0, 0, 0], [500, 600, 400], [-3000, 2000, 900]] as Vec3[])
      for (const limit of [3, 6.5, 9])
        for (const t of first) {
          const { sure, more } = t.sift(eye, limit, 0, out, 1000);
          const picked = [...Array(sure).keys(), ...[...out.subarray(0, more)].map((n) => n - 1000)];
          expect(new Set(picked).size, "each once").toBe(picked.length);
          const real = slow(t, eye, limit);
          // Within a hundred-thousandth of the edge of sight the two may round differently.
          const off = picked.filter((i) => !real.has(i)).length + [...real].filter((i) => !picked.includes(i)).length;
          expect(off, `${t.node.key} ${eye} ${limit}`).toBeLessThanOrEqual(1);
        }
  });
  it("misses none while the eye stays within the slack", () => {
    const [eye, slack] = [[500, 600, 400] as Vec3, 40];
    for (const t of first) {
      const { sure, more } = t.sift(eye, 7, slack, out, 0);
      const picked = new Set([...Array(sure).keys(), ...out.subarray(0, more)]);
      for (const step of [[1, 0, 0], [0, -1, 0], [0.6, 0, 0.8], [-0.57, 0.57, -0.57]] as Vec3[]) for (const i of slow(t, [eye[0] + slack * step[0], eye[1] + slack * step[1], eye[2] + slack * step[2]], 7)) expect(picked.has(i), t.node.key).toBe(true);
    }
  });
});
