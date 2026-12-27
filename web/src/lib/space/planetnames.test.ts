// Study tier: SUPPORTING
//
// Tests for the names of planets and their stars: what is refused, whose name changes, and what a card says.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { namesLine, NO_PLANET_NAMES, parsePlanetNames, renamed } from "./planetnames";

const names = parsePlanetNames(JSON.parse(readFileSync("public/data/map/planet-names.json", "utf-8")));

describe("names of planets and their stars", () => {
  it("says the official name and the full one, and nothing where there is no other", () => {
    expect(namesLine("51 Peg b", names)).toEqual(["Its official name is Dimidium. Written in full, its other name is 51 Pegasi b."]);
    expect(namesLine("11 UMi b", names)).toEqual(["Written in full, its name is 11 Ursae Minoris b."]);
    expect(namesLine("TRAPPIST-1 e", names)).toEqual([]);
    expect(namesLine("51 Peg b", NO_PLANET_NAMES)).toEqual([]);
  });

  it("gives a star with a bare number the name people use, and leaves the others alone", () => {
    const [id] = [...names.stars].find(([, s]) => s.name === "TOI-198")!;
    const text = { proper: ["", "Sirius"], name: ["HIP 738", "Alp CMa"] };
    expect(renamed(text, [id, 32349], names)).toEqual({ proper: ["", "Sirius"], name: ["TOI-198", "Alp CMa"] });
    expect(renamed(text, [id, 32349], NO_PLANET_NAMES)).toBe(text);
  });

  it("refuses what is not such a list", () => {
    const good = { format: "star-search-planet-names", version: 1, planets: {}, stars: {}, hosts: {} };
    expect(parsePlanetNames(good).planets.size).toBe(0);
    for (const wrong of [null, [], { ...good, version: 2 }, { ...good, stars: { x1: { name: "a" } } }, { ...good, hosts: { a: "" } }, { ...good, planets: { a: { official: 3 } } }, { ...good, hosts: { a: "x".repeat(61) } }])
      expect(() => parsePlanetNames(wrong)).toThrow();
  });
});
