// Study tier: SUPPORTING
//
// The list of voids the site ships, and which one a place is in.
// Approach and trade-offs: held to facts any book gives, not to the numbers of the file itself.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { crowdingAt, loadCrowding } from "./crowding";
import type { Source } from "../data";
import { place, type Vec3 } from "./frame";
import { parseVoids, voidAt } from "./voids";

const file = JSON.parse(readFileSync("public/data/space/voids.json", "utf8")) as { voids: object[] };
const voids = parseVoids(file);
const gz = readFileSync("public/data/space/density.bin");
const map = await loadCrowding({ bytes: async () => gz.buffer.slice(gz.byteOffset, gz.byteOffset + gz.byteLength) } as unknown as Source);
const here = (p: Vec3) => voidAt(voids, p, crowdingAt(map, p));
const named = (name: string) => voids.find((v) => v.name === name)!;

describe("the voids", () => {
  it("refuses a broken list", () => {
    const [one] = file.voids;
    for (const all of [null, [], {}, { ...file, version: 2 }, { ...file, voids: [1] }]) expect(() => parseVoids(all)).toThrow();
    for (const wrong of [{ name: 3 }, { l: -1 }, { b: 91 }, { ly: "far" }, { radius_ly: 0 }, { kind: "big" }, { crowd: -1 }, { note: 5 }]) expect(() => parseVoids({ ...file, voids: [{ ...one, ...wrong }] }), JSON.stringify(wrong)).toThrow();
  });
  it("puts us at the edge of the Local Void and not in the one in Boötes", () => {
    const [local, bootes] = [named("Local Void"), named("Boötes Void")];
    expect(local.ly - local.radiusLy).toBeGreaterThan(0);
    expect(local.ly - local.radiusLy).toBeLessThan(2e7);
    expect(bootes.ly).toBeGreaterThan(6e8);
    expect(here([0, 0, 0])).toBeNull();
    expect(here(local.at)).toBe(local);
    expect(here(bootes.at)).not.toBeNull();
  });
  it("names the smallest that holds a place, and none in the Virgo Cluster", () => {
    const small = voids.reduce((a, b) => (b.radiusLy < a.radiusLy ? b : a));
    expect(voidAt(voids, small.at, null)).toBe(small);
    expect(voidAt(voids, small.at, 1.2)).toBeNull();
    expect(here(place(283.8, 74.4, 5.4e7))).toBeNull();
  });
  it("lies where our own map finds few galaxies", () => {
    const found = voids.map((v) => crowdingAt(map, v.at)).filter((x): x is number => x !== null);
    expect(found.length).toBeGreaterThan(300);
    expect(found.filter((x) => x < 1).length / found.length).toBeGreaterThan(0.9);
  });
});
