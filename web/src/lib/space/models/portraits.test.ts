// Study tier: SUPPORTING
//
// Photographs of single galaxies: the list is read strictly, and each galaxy finds its own field.
//
// Approach and trade-offs:
//   The list is made by hand here, small enough to check by eye. What the card draws from it cannot be
//   tested without one, so `glitches.mjs` films it.
import { describe, expect, it } from "vitest";
import { everyPortrait, facing, FAMOUS, parsePortraits, Portraits, sharp } from "./portraits";
import type { GL } from "../gl/kit";

const survey = { name: "A survey", credit: "Its people", licence: "CC BY 4.0", link: "https://example.org/" };
const file = (photos: unknown[], more: object = {}) => ({ format: "star-search-photos", version: 1, surveys: { legacy: survey }, photos, ...more });
const good = file([[7, 0.25, "legacy", 0.9, 10], [3, 0.1, "legacy", 0.2, 100]]);

describe("the list of photographs", () => {
  it("knows the field, the width and the survey of each, and which are seen from their edge", () => {
    const all = parsePortraits(good, 10);
    expect(all.get(7)).toMatchObject({ sheet: 1, cell: 0, flat: false, survey });
    expect(all.get(7)!.half).toBeCloseTo((0.25 * Math.PI) / 180, 12);
    expect(all.get(3)).toMatchObject({ cell: 1, flat: true });
  });
  it("knows a crash by its missing disc", () => {
    const all = parsePortraits(file([[7, 0.2, "legacy", 0, 0, 5], [3, 0.1, "legacy", 0.2, 100]]), 10);
    expect(all.get(7)).toMatchObject({ flat: true, crash: true, second: 5 });
    expect(all.get(3)!.crash).toBeUndefined();
    const p = new Portraits({} as GL, () => undefined);
    p.set(all);
    expect([5, 7, 3].map((row) => p.shownIn(row))).toEqual([7, 7, 3]); // who asks for the second of a pair comes to both
    for (const second of [10, -1, 1.5, "5"]) expect(() => parsePortraits(file([[7, 0.2, "legacy", 0, 0, second]]), 10)).toThrow();
  });
  it("is refused when anything in it is not as agreed", () => {
    for (const bad of [null, {}, file([[10, 0.25, "legacy", 0.9, 10]]), file([[7.5, 0.25, "legacy", 0.9, 10]]), file([[7, -1, "legacy", 0.9, 10]]), file([[7, 0.25, "other", 0.9, 10]]), file(["7"]), file([], { version: 2 }), file([], { surveys: { legacy: { ...survey, link: "javascript:alert(1)" } } })])
      expect(() => parsePortraits(bad, 10), JSON.stringify(bad)).toThrow();
  });
  it("wins over the eight that we had, and a ball is never laid on a disc", () => {
    const all = everyPortrait([7, -1, 5], parsePortraits(good, 10), (row) => row === 7);
    expect([...all.keys()].sort()).toEqual([3, 5, 7]);
    expect(all.get(7)).toMatchObject({ sheet: 1, flat: true });
    expect(all.get(5)).toMatchObject({ sheet: 0, cell: 2, survey: null });
    expect(all.get(5)!.half).toBeCloseTo((FAMOUS[2][1] * Math.PI) / 180, 12);
  });
  it("lays Andromeda's on its disc, though it lies nearer to its edge than others may", () => {
    expect(everyPortrait([3], parsePortraits(good, 10), () => false).get(3)).toMatchObject({ sheet: 1, flat: false });
    expect(everyPortrait([-1, 3], parsePortraits(good, 10), () => false).get(3)).toMatchObject({ flat: true });
  });
  it("knows how sharp each file is by how wide the galaxy looks", () => {
    expect([1.7, 0.62, 0.42, 0.09, 0.06].map((degrees) => sharp((degrees * Math.PI) / 180))).toEqual([2048, 2048, 1024, 1024, 512]);
  });
});

describe("what a galaxy wears", () => {
  it("keeps it waiting only while a photograph of its own may still come", () => {
    const p = new Portraits({} as GL, () => undefined);
    expect(p.settled(1)).toBe(false); // nobody knows yet whether it has one
    p.set(everyPortrait([], parsePortraits(good, 10), () => false));
    expect([p.settled(1), p.settled(7)]).toEqual([true, false]);
    p.sheets[1].lost = true;
    expect([p.settled(7), p.of(7), p.of(1)]).toEqual([true, null, null]);
  });
  it("is of use from our side, and from the other end of the same line", () => {
    expect([facing(1), facing(-1), facing(0), facing(Math.cos((30 * Math.PI) / 180))]).toEqual([1, 1, 0, 0]);
    expect(facing(Math.cos((18 * Math.PI) / 180))).toBeGreaterThan(0.3);
  });
});
