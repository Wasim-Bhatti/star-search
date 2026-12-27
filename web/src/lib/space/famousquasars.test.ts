/**
 * The list of famous quasars, held against the page's own search through the cubes.
 *
 * Study tier: SUPPORTING
 *
 * Approach and trade-offs:
 *   The list is written by a Python program that has its own copy of the way through the cubes. This test asks the page's
 *   `find` for every entry, with the shipped files, so that the two can never disagree unseen. It also compares
 *   the way itself, since a way that is wrong further down would still find the quasar, until the cubes are cut finer.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Source } from "../data";
import { loadRefs, paperAt } from "../guide/cite";
import { find, parseGalaxies, wayTo, CUBES } from "./galaxytiles";
import { prepare, Tile } from "./startiles";

const DIR = "public/data/space/";
const buffer = (path: string): ArrayBuffer => {
  const b = readFileSync(DIR + path);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
type Quasar = { name: string; source: string[]; hole: { source: string; doubt_source: string } | null; listed: { list: string; number: string; way: string }[] };
const { quasars } = JSON.parse(readFileSync(`${DIR}famous-quasars.json`, "utf8")) as { quasars: Quasar[] };
const index = parseGalaxies(JSON.parse(readFileSync(`${DIR}galaxies/galaxies.json`, "utf8")));

describe("the famous quasars", () => {
  it("are all found by the page's own search, along the way that the page itself would write", async () => {
    const disk = { base: DIR, json: async () => null, bytes: async (path: string) => buffer(path) } as unknown as Source;
    for (const { name, listed } of quasars)
      for (const one of listed) {
        const at = await find(disk, index, one);
        expect(at, name).not.toBeNull();
        const node = index.nodes.find((n) => n.key === at!.key)!;
        const tile = new Tile(node, buffer(`galaxies/${node.key}.bin`), prepare(buffer(`galaxies/${node.key}.bin`), null, CUBES), CUBES);
        expect(wayTo(node.key, tile.place(at!.row)), name).toBe(one.way);
      }
    expect(quasars.length).toBeGreaterThanOrEqual(20);
  });
  it("bring their papers with them, so that the Sources tab can cite each", async () => {
    await loadRefs({ json: async () => JSON.parse(readFileSync("public/data/guide/papers.json", "utf8")) as unknown } as unknown as Source);
    const told = quasars.flatMap((q) => [...q.source, q.hole?.source ?? "", q.hole?.doubt_source ?? ""]).filter(Boolean);
    expect(told.filter((url) => paperAt(url) === null)).toEqual([]);
    expect(told.length).toBeGreaterThan(40);
  });
});
