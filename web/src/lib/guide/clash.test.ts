// Study tier: SUPPORTING
//
// No fact on a card says a number that the card itself contradicts: how old, how heavy, how wide or
// how far away a thing is. NGC 6791 was 3.8 billion years old on its card and 8 billion in its story.
//
// Approach and trade-offs:
//   Our measurements come from catalogues and the facts from Wikipedia, and both are honest about
//   different papers. A child sees only that the card disagrees with itself. So a fact with a number
//   that is a quarter or more away from ours fails here, and a person decides which side is wrong.
//   The sentences are read with a few plain patterns, one for each way we have of saying such a
//   thing. A sentence in new words passes unseen, so the last test counts how many are understood.
import { describe, expect, it } from "vitest";
import { parseStories } from "../space/stories";
import { length } from "../space/frame";
import { widthOf } from "../space/worlds";
import type { Target } from "../space/engine";
import { readJson, shippedWorld } from "./world.testing";
import { wondersOf } from "./wonders";

type Kind = "age" | "suns" | "wide" | "away" | "moons" | "jupiters" | "earths" | "earthsWide" | "jupitersWide";
/** Two numbers this far apart, as a ratio, are one number to a reader. */
const SAME = 1.25;
const [JUPITER_WIDE, JUPITER_WEIGHT, MOON_MINUTES] = [11.2, 317.8, 31];
const N = String.raw`(?:about |some |roughly |only |around |just )*(\d[\d.,]*)(?: to (\d[\d.,]*))?( thousand| million| billion)?`;
const SAID: readonly (readonly [Kind, RegExp])[] = [
  ["age", new RegExp(`${N} years old`)], ["age", new RegExp(`(?:born together|exploded|began to shine|held together for|clusters? of its kind)[^.]*? ${N} years`)],
  ["suns", new RegExp(`(?:weighs?|heavy)(?: as much)? as ${N} Suns`)], ["wide", new RegExp(`${N} light[ -]years? wide`)],
  ["away", new RegExp(`${N} light[ -]years (?:away|from us)`)], ["moons", new RegExp(`${N} times as wide as the full Moon`)],
  ["jupiters", new RegExp(`${N} times as heavy as Jupiter`)], ["earths", new RegExp(`(?:weighs|heavy as) ${N} Earths`)],
  ["jupitersWide", new RegExp(`${N} times as wide as Jupiter`)], ["earthsWide", new RegExp(`${N} times as wide as the Earth`)],
];
const TIMES: Readonly<Record<string, number>> = { "": 1, " thousand": 1e3, " million": 1e6, " billion": 1e9 };
const plain = (s: string): number => Number(s.replaceAll(",", "").replace(/\.$/, ""));
/** Sentences about something else than what the card is of. */
const ASIDE = /a moon that is|star that lights it/;
/** Every number of a kind that a sentence gives: the least and the most it may be. */
function said(says: string): { kind: Kind; low: number; high: number }[] {
  if (ASIDE.test(says)) return [];
  const done = new Set<Kind>();
  return SAID.flatMap(([kind, rule]) => {
    const m = rule.exec(says);
    if (m === null || done.has(kind)) return [];
    done.add(kind);
    const times = TIMES[m[3] ?? ""];
    return [{ kind, low: plain(m[1]) * times, high: plain(m[2] ?? m[1]) * times }];
  });
}

const w = await shippedWorld();
const u = w.universe;
const stories = parseStories(readJson("space/facts.json"));

/** What we have measured ourselves, by kind. Nothing where nobody has. */
function ours(t: Target): Partial<Record<Kind, number>> {
  if (t.kind === "planet" || t.kind === "world") {
    const p = u.systemOf(t)?.planets[t.index];
    if (p === undefined) return {};
    const weight = p.massEarth;
    return {
      ...(weight === null ? {} : { earths: weight, jupiters: weight / JUPITER_WEIGHT }),
      ...(p.radiusEarth === null ? {} : { earthsWide: widthOf(p), jupitersWide: widthOf(p) / JUPITER_WIDE }),
    };
  }
  if (t.kind === "nebula") {
    const c = u.cloud(t.index);
    if (c === null) return {};
    return { away: c.ly, ...(c.age === null ? {} : { age: c.age }), ...(c.long === null ? {} : { moons: c.long / MOON_MINUTES, wide: 2 * Math.tan((c.long / 120) * (Math.PI / 180)) * c.ly }) };
  }
  if (t.kind !== "deep" && t.kind !== "mark") return {};
  const away = length(u.placeOf(t));
  const row = t.kind === "mark" ? u.clusterRow(t.index) : t.layer === "clusters" || t.layer === "globulars" ? { layer: t.layer, index: t.index } : null;
  if (row === null) return { away };
  const n = u.clusterNumbers(row.layer, row.index);
  return { away, ...(n.suns > 0 ? { suns: n.suns } : {}), ...(n.age > 0 ? { age: 10 ** n.age } : row.layer === "globulars" ? { age: 1.2e10 } : {}) };
}

describe("what a fact says and what its card says", () => {
  const seen = wondersOf(stories, w).flatMap(({ name, target }) => {
    const known = ours(target);
    return stories.get(name)!.facts.flatMap(({ says }) => said(says).flatMap((s) => (known[s.kind] === undefined ? [] : [{ name, says, ...s, card: known[s.kind]! }])));
  });
  it("agree", () => {
    const clash = seen.filter((s) => s.card < s.low / SAME || s.card > s.high * SAME).map((s) => `${s.name}: "${s.says}" and ${s.kind} ${s.card.toPrecision(3)}`);
    expect(clash).toEqual([]);
  });
  it("are really compared", () => expect(seen.length, seen.map((s) => `${s.name} ${s.kind}`).join(", ")).toBeGreaterThan(18));
  it("are read as they are meant", () => {
    expect(said("It is one of the oldest clusters of its kind, some 8 billion years old.")).toEqual([{ kind: "age", low: 8e9, high: 8e9 }]);
    expect(said("Its stars are about 50 to 70 million years old.")).toEqual([{ kind: "age", low: 5e7, high: 7e7 }]);
    expect(said("It weighs as much as 551,000 Suns.")).toEqual([{ kind: "suns", low: 551_000, high: 551_000 }]);
    expect(said("It is 5 light-years wide.")).toEqual([{ kind: "wide", low: 5, high: 5 }]);
  });
});
