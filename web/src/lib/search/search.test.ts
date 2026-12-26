// Study tier: PLUMBING
//
// What the search must do, in small made-up lists.
import { describe, expect, it } from "vitest";
import { find, keysFor, plain, type Entry } from "./search";

let row = 0;
const star = (label: string, rank: number, ...more: string[]): Entry => ({ target: { kind: "star", row: row++ }, label, note: "star", keys: keysFor(label, ...more), rank });
const names = (list: readonly Entry[], q: string, limit?: number) => find(list, q, limit).map((e) => e.label);

describe("making a text plain", () => {
  it("drops capitals, accents, spaces and punctuation, and keeps other alphabets", () => {
    expect(plain("Barnard's Star")).toBe("barnardsstar");
    expect(plain("Hip-14 576")).toBe("hip14576");
    expect(plain("Boötes É")).toBe("bootese");
    expect(plain("α Centauri")).toBe("αcentauri");
    expect(plain(" - ' ")).toBe("");
  });
  it("keeps each text once and no empty ones", () => expect(keysFor("Vega", "", "VEGA", "HIP 91262")).toEqual(["vega", "hip91262"]));
});

describe("finding", () => {
  const list = [
    star("Barnard's Star", 9, "HIP 87937"), star("Vega", 0, "HIP 91262", "HD 172167"), star("Star of Vega", 30), star("Navega", 40),
    star("TRAPPIST-1", 18, "TRAPPIST-1 e"), star("GJ 7", 30), star("HIP 77", 30), star("GJ 777", 30),
  ];
  it("puts the whole name first, then a start, a later word, then the middle of a word", () => {
    expect(names(list, "vega")).toEqual(["Vega", "Star of Vega", "Navega"]);
    expect(names(list, "star")[0]).toBe("Star of Vega");
    expect(names(list, "star")).toContain("Barnard's Star");
  });
  it("does not mind how a number is written", () => {
    for (const q of ["HIP 91262", "hip91262", "Hip-91262", "91262"]) expect(names(list, q)).toEqual(["Vega"]);
  });
  it("a number on its own is a whole catalogue number, not part of one", () => {
    expect(names(list, "7")).toEqual(["GJ 7"]);
    expect(names(list, "77")).toEqual(["HIP 77"]);
  });
  it("finds a star by one of its planets", () => expect(names(list, "trappist-1 e")).toEqual(["TRAPPIST-1"]));
  it("offers planets to somebody who knows none by name, and a planet by its own name", () => {
    const worlds: Entry[] = [
      { target: { kind: "planet", row: 1, index: 3 }, label: "TRAPPIST-1 e", note: "", keys: keysFor("TRAPPIST-1 e", "exoplanet"), rank: 40 },
      { target: { kind: "world", host: 1, index: 0 }, label: "Kepler-16 b", note: "", keys: keysFor("Kepler-16 b", "exoplanet"), rank: 50 },
    ];
    expect(names(worlds, "exoplanet")).toEqual(["TRAPPIST-1 e", "Kepler-16 b"]);
    expect(names(worlds, "kepler 16b")).toEqual(["Kepler-16 b"]);
  });
  it("offers nothing for nothing, and nothing for a name we do not hold", () => {
    expect(names(list, "  ")).toEqual([]);
    expect(names(list, "'")).toEqual([]);
    expect(names(list, "Vegga")).toEqual([]);
  });
  it("lists better known first within a group, and stops at the limit", () => {
    const many = [star("Alpha two", 5), star("Alpha one", 1), star("Alpha three", 3)];
    expect(names(many, "alpha")).toEqual(["Alpha one", "Alpha three", "Alpha two"]);
    expect(names(many, "alpha", 2)).toHaveLength(2);
  });
  it("treats what is typed as text, never as a pattern", () => expect(() => find(list, "(.*[")).not.toThrow());
});
