// Study tier: SUPPORTING
//
// The cubes of galaxies and quasars that the site ships: that they can be read, that a named galaxy is known again in them,
// and that a number in a link leads to its galaxy, or to a plain no.
// Approach and trade-offs: the shipped files are read and not made-up ones, since both ends of the format are ours. What is
// found by a quick way is held against what the slow way finds: the row that the file itself names, or a look at every row.
import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Source } from "../data";
import { find, halfOf, loadWho, lookOf, namesakes, parseGalaxies, shapesOf, wayTo, whoOf, CUBES } from "./galaxytiles";
import { cubeOf, prepare, Tile, TILES } from "./startiles";
import { parseSpaceIndex } from "./universe";

const DIR = "public/data/space/";
const buffer = (path: string): ArrayBuffer => {
  const b = readFileSync(DIR + path);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const asked: string[] = [];
const disk = { base: DIR, json: async () => null, bytes: async (path: string) => (asked.push(path), buffer(path)) } as unknown as Source;
const file = JSON.parse(readFileSync(`${DIR}galaxies/galaxies.json`, "utf8")) as Record<string, unknown>;
const index = parseGalaxies(file);
const tileOf = (key: string): Tile => {
  const node = index.nodes.find((n) => n.key === key)!;
  const bytes = buffer(`galaxies/${key}.bin`);
  return new Tile(node, bytes, prepare(bytes, null, CUBES), CUBES);
};
const some = index.nodes.filter((_, i) => i % 23 === 0);

describe("the list of cubes of galaxies", () => {
  it("is refused when it is broken, or packed in another way than the shader reads", () => {
    for (const bad of [null, {}, { ...file, version: 2 }, { ...file, half_ly: 1 }, { ...file, log10_ly: [3, 11] }, { ...file, magnitude: [-30, 24] }, { ...file, lists: ["../x"] }, { ...file, pgc: [5, 5] }, { ...file, pgc: [1.5] }, { ...file, nodes: [["r/../x", 5, -20, -19, 1]] }])
      expect(() => parseGalaxies(bad)).toThrow();
  });
  it("has three files of the right size for every cube", () => {
    for (const n of index.nodes) expect([".bin", ".look.bin", ".who.bin"].map((end) => statSync(`${DIR}galaxies/${n.key}${end}`).size / n.count), n.key).toEqual([8, 8, 12]);
  });
  it("keeps galaxies and quasars apart", () => {
    const [r, q] = [halfOf(index, "r"), halfOf(index, "q")];
    expect(r.nodes.length + q.nodes.length).toBe(index.nodes.length);
    expect([r.total > 1.4e6, q.total > 1.5e5]).toEqual([true, true]);
  });
});

describe("a named galaxy", () => {
  it("is known again in the cubes, the same one as the file says, and no other is taken for one", async () => {
    const space = parseSpaceIndex(JSON.parse(readFileSync(`${DIR}space.json`, "utf8")));
    const named = new Uint16Array(buffer("galaxies.bin"));
    const same = namesakes(named, [space.logMin, space.logMax]);
    let [found, wrong] = [0, 0];
    for (const node of halfOf(index, "r").nodes) {
      const [rows, who] = [tileOf(node.key).rows, new Uint8Array(buffer(`galaxies/${node.key}.who.bin`))];
      for (let i = 0; i < node.count; i++) {
        const [mine, true_] = [same(rows, i), whoOf(who, i, index.lists).named ?? -1];
        if (mine >= 0) found++;
        // Two that stand on one spot cannot be told apart by their place, and then either name will do.
        if (mine !== true_ && !(mine >= 0 && true_ >= 0 && named[3 * mine] === named[3 * true_] && named[3 * mine + 1] === named[3 * true_ + 1])) wrong++;
      }
    }
    expect(found).toBe(named.length / 3);
    expect(wrong).toBe(0);
  }, 60_000);
  it("has no disc in the cubes, since its own list draws it", () => {
    const look = new Uint8Array(buffer("galaxies/r.look.bin"));
    const shapes = shapesOf(look, [2]);
    expect([shapes[5 * 1 + 3] > 0, shapes[5 * 2 + 3], shapes[5 * 3 + 3] > 0]).toEqual([true, 0, true]);
  });
});

it("says of each look what nobody measured", () => {
  const look = (flags: number): Uint8Array => new Uint8Array([0, 0, 127, 60, 33, flags, 2 + 16 * 3, 0]);
  expect(lookOf(look(0), 0)).toMatchObject({ radiusLy: 1e5, rough: false, guessed: { size: false, tilt: false, kind: false, colour: false, brightness: false }, face: { arms: { answer: 2 }, bar: { answer: 3 } } });
  expect(lookOf(look(1 + 4), 0).guessed).toEqual({ size: true, tilt: false, kind: true, colour: false, brightness: false });
  expect(lookOf(look(2 + 32 + 64 + 128), 0)).toMatchObject({ rough: true, guessed: { size: false, tilt: true, kind: false, colour: true, brightness: true } });
});

describe("a number in a link", () => {
  it("leads to its galaxy, whatever survey it is from", async () => {
    const lists = new Set<string>();
    for (const node of some) {
      const who = await loadWho(disk, node);
      const tile = tileOf(node.key);
      for (let row = 3; row < node.count; row += 997) {
        const { list, number } = whoOf(who, row, index.lists);
        if (list === "") continue;
        lists.add(list);
        const way = wayTo(node.key, tile.place(row));
        expect(await find(disk, index, list === "pgc" ? { list, number } : { list, number, way }), `${list} ${number}`).toEqual({ key: node.key, row });
      }
    }
    expect([...lists]).toEqual(expect.arrayContaining(["pgc", "desi", "sdss", "quaia"]));
  }, 60_000);
  it("keeps every digit of a number that is longer than JavaScript's own numbers hold", async () => {
    const node = halfOf(index, "q").nodes[0];
    const who = await loadWho(disk, node);
    const [row, number] = Array.from({ length: node.count }, (_, i) => [i, whoOf(who, i, index.lists)] as const).filter(([, w]) => w.list === "quaia" && String(Number(w.number)) !== w.number).map(([i, w]) => [i, w.number] as const)[0];
    expect(BigInt(number)).toBeGreaterThan(2n ** 53n);
    const way = wayTo(node.key, tileOf(node.key).place(row));
    expect(await find(disk, index, { list: "quaia", number, way })).toEqual({ key: node.key, row });
    expect(await find(disk, index, { list: "quaia", number: String(BigInt(number) + 1n), way })).toBeNull();
  });
  it("gets a no where we do not have it, and asks for no file that is not on our list", async () => {
    asked.length = 0;
    for (const listed of [{ list: "pgc", number: "99999999" }, { list: "pgc", number: "0" }, { list: "desi", number: "5" }, { list: "desi", number: "5", way: "r7777777" }, { list: "desi", number: "5", way: "../../secret" }, { list: "nobody", number: "5", way: "r" }, { list: "", number: "5", way: "r" }, { list: "desi", number: "5e3", way: "r" }])
      expect(await find(disk, index, listed), JSON.stringify(listed)).toBeNull();
    for (const path of asked) expect(existsSync(DIR + path) && /^galaxies\/(pgc\/\d+|[rq][0-7]*\.who)\.bin$/.test(path), path).toBe(true);
  });
  it("goes on working when the cubes are cut finer or coarser", () => {
    const { middle, half } = cubeOf("r052", CUBES.edge);
    const at = [middle[0] + half / 3, middle[1] - half / 3, middle[2] + half / 3] as const;
    expect(wayTo("r", at)).toBe(wayTo("r052", at));
    expect(wayTo("r", at).slice(0, 5)).toBe("r0525");
    expect(TILES.edge).not.toBe(CUBES.edge);
  });
});
