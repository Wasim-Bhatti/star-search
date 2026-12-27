// Study tier: SUPPORTING
//
// The facts on the cards: each can be checked against the sentence it rests on, each belongs to
// something that is really on the map, and the ranking counts right.
//
// Approach and trade-offs:
//   A test cannot tell whether a sentence is true. It can tell that no number was changed or made
//   up on the way from the source to the card, which is the commonest slip.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ours, readProgress } from "../guide/progress";
import { pageOf, parseStories, standsOut } from "./stories";
import { bodyNamed } from "./worlds";

const raw = JSON.parse(readFileSync("public/data/space/facts.json", "utf8")) as { entries: Record<string, { facts: object[] }> };
const stories = parseStories(raw);
const { proper, name } = JSON.parse(readFileSync("public/data/map/stars/text.json", "utf8")) as { proper: string[]; name: string[] };
const { landmarks } = JSON.parse(readFileSync("public/data/space/space.json", "utf8")) as { landmarks: { name: string }[] };
const { near } = JSON.parse(readFileSync("public/data/space/measured.json", "utf8")) as { near: { name: string }[] };
const feeding = (JSON.parse(readFileSync("public/data/space/feeding.json", "utf8")) as { list: { name: string }[] }).list;
const nearby = (JSON.parse(readFileSync("public/data/map/planets.json", "utf8")) as { stars: Record<string, { name: string }[]> }).stars;
const { hosts } = JSON.parse(readFileSync("public/data/space/systems.json", "utf8")) as { hosts: { planets: { name: string; doubt?: boolean }[] }[] };
const far = hosts.flatMap((h) => h.planets);
const clouds = (JSON.parse(readFileSync("public/data/space/nebulae.json", "utf8")) as { list: { name: string }[] }).list;
const { stars: known } = JSON.parse(readFileSync("public/data/map/planet-names.json", "utf8")) as { stars: Record<string, { name: string }> };
const deep = JSON.parse(readFileSync("public/data/deep/names.json", "utf8")) as { clusters: string[]; globulars: string[]; galaxies: string[] };

describe("the facts", () => {
  it("have no number that their source does not have", () => {
    const numbers = (s: string): string[] => (s.match(/\d[\d,.]*\d|\d/g) ?? []).map((n) => n.replaceAll(",", ""));
    for (const [who, s] of stories) for (const f of s.facts) {
      const known = numbers(f.quote);
      for (const n of numbers(f.says)) expect(known, `${who}: ${f.says}`).toContain(n);
    }
  });
  it("belong to something on the map", () => {
    const there = new Set([...proper, ...name, ...Object.values(known).map((s) => s.name), ...landmarks.map((m) => m.name), ...near.map((h) => h.name), ...feeding.map((h) => h.name), ...clouds.map((c) => c.name), ...deep.clusters, ...deep.globulars, ...deep.galaxies, ...Object.values(nearby).flat().map((p) => p.name), ...far.map((p) => p.name), "The Sun", "The black hole in the Milky Way", "The black hole in Messier 87"]);
    expect([...stories.keys()].filter((n) => !there.has(n) && bodyNamed(n) === undefined)).toEqual([]);
  });
  it("say so when astronomers doubt that a planet is there", () => {
    const doubted = far.filter((p) => p.doubt && stories.has(p.name));
    expect(doubted.length).toBeGreaterThan(0);
    for (const p of doubted) expect(stories.get(p.name)!.facts.map((f) => f.says).join(" "), p.name).toMatch(/not yet certain|disputed/);
  });
  it("are short and plain", () => {
    for (const s of stories.values()) for (const f of s.facts) {
      expect(f.says).not.toMatch(/—|–|supergiant|magnitude|parsec/);
      expect(f.says.split(" ").length, f.says).toBeLessThan(32);
    }
  });
  it("link only to Wikipedia, whatever the file says", () => {
    const s = { page: "//evil.example/../x?y#z", read: "2026-12-21", facts: [{ says: "a", quote: "b" }] };
    expect(new URL(pageOf(s)).origin).toBe("https://en.wikipedia.org");
    expect(new URL(pageOf(s)).pathname.startsWith("/wiki/%2F%2Fevil")).toBe(true);
  });
  it("are refused when the file is not what we expect", () => {
    const good = { format: "star-search-facts", version: 1, entries: { A: { page: "A", read: "2026-12-21", facts: [{ says: "a", quote: "b" }] } } };
    expect(parseStories(good).size).toBe(1);
    for (const bad of [null, [], { ...good, version: 2 }, { ...good, entries: { A: { page: "A", read: "yesterday", facts: [{ says: "a", quote: "b" }] } } },
      { ...good, entries: { A: { page: "A", read: "2026-12-21", facts: [] } } }, { ...good, entries: { A: { page: "A", read: "2026-12-21", facts: [{ says: "x".repeat(999), quote: "b" }] } } }])
      expect(() => parseStories(bad)).toThrow();
  });
});

describe("the ranking", () => {
  const values = Float64Array.from({ length: 1000 }, (_, i) => i);
  const rank = (i: number) => standsOut([{ values, more: "wider", less: "narrower" }], i, "stars");
  it("counts right", () => {
    expect(rank(999)).toBe("No other of the 1,000 stars we can compare it with is wider.");
    expect(rank(998)).toBe("Of the 1,000 stars we can compare it with, only 1 is wider.");
    expect(rank(7)).toBe("Of the 1,000 stars we can compare it with, only 7 are narrower.");
    expect(rank(700)).toBe("About 30% of the stars we can compare it with are wider.");
  });
  it("says nothing about what nobody has measured", () => {
    expect(standsOut([{ values: values.map((v) => (v === 5 ? NaN : v)), more: "a", less: "b" }], 5, "stars")).toBeNull();
  });
});

it("the wonders you have found survive only if they are ours", () => {
  const kept = (text: string | null) => ours(readProgress(text, null).found, stories);
  expect(kept('["Sirius","<img src=x>",7]')).toEqual(["Sirius"]);
  for (const bad of [null, "", "{", '{"a":1}', "7"]) expect(kept(bad)).toEqual([]);
});
