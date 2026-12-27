// Study tier: SUPPORTING
//
// The wonders: well-known things with a true story each, sorted into chapters, and which one to go
// to next.
//
// Approach and trade-offs:
//   A list of seventy names is a chore and a random one has no thread. So "next" always leads
//   outward: from where you are to something at least twice as far from home that you have not
//   found, and from the edge back to the Moon. A round of about a dozen presses then crosses the
//   whole universe, and each press makes home smaller. Until it is found, a wonder shows only its
//   riddle: a fact about it that does not name it. Nothing is locked. A riddle can be pressed too, since
//   someone who cannot guess it should be shown, not stopped.
import { length, minus } from "../space/frame";
import type { Target } from "../space/engine";
import type { Stories } from "../space/stories";
import { bodyNamed } from "../space/worlds";
import type { World } from "./subject";
import type { Tale } from "./tales";

export type Chapter = { readonly id: "worlds" | "stars" | "planets" | "families" | "clouds" | "holes" | "galaxies" | "abroad" | "quasars"; readonly name: string; readonly line: string };
export const CHAPTERS: readonly Chapter[] = [
  { id: "worlds", name: "Round our own Sun", line: "The Sun, its planets and their moons." },
  { id: "stars", name: "Other suns", line: "Stars with a name and a story." },
  { id: "planets", name: "Worlds of other suns", line: "Planets that go round other stars." },
  { id: "families", name: "Families of stars", line: "Stars that were born together and stay together." },
  { id: "clouds", name: "Clouds that shine", line: "Where stars begin, and what they leave behind." },
  { id: "holes", name: "What gives no light", line: "Black holes, found by what they do to their neighbours." },
  { id: "galaxies", name: "Other galaxies", line: "Islands of stars, from next door to the edge." },
  { id: "abroad", name: "Stars of other galaxies", line: "Single stars in galaxies next to ours." },
  { id: "quasars", name: "Quasars", line: "Far galaxies that shine because gas falls towards the black hole inside them." },
];
export type Wonder = {
  readonly name: string; readonly target: Target; readonly chapter: Chapter["id"]; /** Light years from home. */ readonly ly: number; readonly riddle: string;
  /** What is left to do on the spot, where flying there is not enough. */ readonly then: string | null;
};

const HEARTS: Readonly<Record<string, { layer: "mark"; name: string } | { layer: "galaxies"; name: string }>> = {
  "The black hole in the Milky Way": { layer: "mark", name: "Centre of the Milky Way" },
  "The black hole in Messier 87": { layer: "galaxies", name: "Messier 87" },
};
/** Where a wonder stands, by the name on its card; null while the list it is in has not come. */
export function wonderAt(name: string, w: World): Target | null {
  if (name === "The Sun") return { kind: "sun" };
  if (bodyNamed(name) !== undefined) return { kind: "body", name };
  const heart = Object.hasOwn(HEARTS, name) ? HEARTS[name] : undefined;
  if (heart?.layer === "galaxies") {
    const index = w.deepNames?.galaxies?.indexOf(heart.name) ?? -1;
    return index < 0 ? null : { kind: "deep", layer: "galaxies", index };
  }
  const index = w.space.index.landmarks.findIndex((m) => m.name === (heart?.name ?? name));
  if (index >= 0) return { kind: "mark", index };
  for (let i = 0, c = w.universe.cloud(0); c !== null; c = w.universe.cloud(++i)) if (c.name === name) return { kind: "nebula", index: i };
  for (const layer of ["clusters", "globulars", "galaxies"] as const) {
    const at = w.deepNames === null ? undefined : rowsOf(w.deepNames[layer] ?? []).get(name);
    if (at !== undefined) return { kind: "deep", layer, index: at };
  }
  // Some wonders have only the name of a survey, such as TRAPPIST-1: those stand in the second list.
  const row = w.names === null ? undefined : (rowsOf(w.names.proper).get(name) ?? rowsOf(w.names.name).get(name));
  return row !== undefined && w.stars.derived.distLy[row] > 0 ? { kind: "star", row } : planetNamed(name, w);
}

/** Where each name stands in its list, made once for each list: hundreds of wonders are looked for among 115,000 stars, each time another part of the map comes. */
const tables = new WeakMap<readonly unknown[], ReadonlyMap<string, number>>();
function rowsOf(list: readonly string[]): ReadonlyMap<string, number> {
  const have = tables.get(list);
  if (have !== undefined) return have;
  const made = new Map<string, number>();
  list.forEach((name, row) => { if (name !== "" && !made.has(name)) made.set(name, row); });
  tables.set(list, made);
  return made;
}
/** The same for the planets of far stars: which star, and which of its planets. */
const farPlanets = new WeakMap<readonly unknown[], ReadonlyMap<string, readonly [host: number, index: number]>>();
function planetsRound(hosts: World["universe"]["hosts"]): ReadonlyMap<string, readonly [number, number]> {
  const have = farPlanets.get(hosts);
  if (have !== undefined) return have;
  const made = new Map(hosts.flatMap((h, host) => h.planets.map((p, index) => [p.name, [host, index] as const] as const)));
  farPlanets.set(hosts, made);
  return made;
}

/** A planet of another star by its name, such as "51 Pegasi b": the near ones stand with our own stars, the rest in the long list. */
function planetNamed(name: string, w: World): Target | null {
  for (const [id, planets] of w.planets ?? []) {
    const index = planets.findIndex((p) => p.name === name);
    if (index < 0) continue;
    const row = w.stars.column("star_id").indexOf(id);
    return row < 0 ? null : { kind: "planet", row, index };
  }
  const far = planetsRound(w.universe.hosts).get(name);
  return far === undefined ? null : { kind: "world", host: far[0], index: far[1] };
}

const chapterOf = (t: Target, name: string, w: World): Chapter["id"] =>
  Object.hasOwn(HEARTS, name) || w.universe.sleeper(t) !== null ? "holes" : t.kind === "sun" || t.kind === "body" ? "worlds" : t.kind === "star" ? "stars" : t.kind === "planet" || t.kind === "world" ? "planets" : t.kind === "nebula" ? "clouds"
    : (t.kind === "mark" && w.universe.clusterRow(t.index) !== null) || (t.kind === "deep" && t.layer !== "galaxies") ? "families" : "galaxies";
/** A fact that does not give the name away: none of the name's own words stand in it. Of two stars with one story, such as those of Alpha Centauri, each asks its own. */
function riddleOf(name: string, facts: readonly { readonly says: string }[], asked: Set<string>): string {
  const words = name.toLowerCase().split(/[^a-z0-9]+/).filter((x) => x.length > 3 && !["star", "stars", "nebula", "galaxy", "cluster", "black", "hole"].includes(x));
  const fair = facts.filter((f) => !words.some((x) => f.says.toLowerCase().includes(x)));
  const { says } = fair.find((f) => !asked.has(f.says)) ?? fair[0] ?? facts[0];
  asked.add(says);
  return says;
}
/** All wonders that have a place on the map now, nearest to home first. */
export function wondersOf(stories: Stories, w: World, tales: readonly Tale[] = []): readonly Wonder[] {
  const home = w.universe.placeOf({ kind: "body", name: "Earth" });
  const asked = new Set<string>();
  const far = tales.map(({ facts, ...t }): Wonder => ({ ...t, riddle: riddleOf(t.name, facts, asked), then: null }));
  return [...stories].flatMap(([name, story]): Wonder[] => {
    const target = wonderAt(name, w);
    if (target === null) return [];
    const ly = length(minus(w.universe.placeOf(target), home));
    return [{ name, target, ly, chapter: chapterOf(target, name, w), riddle: riddleOf(name, story.facts, asked), then: Object.hasOwn(HEARTS, name) ? "Then press \"Go to its black hole\"." : null }];
  }).concat(far).sort((a, b) => a.ly - b.ly);
}
/** The next one outward from `hereLy`; from the edge, home again. When all are found it goes round once more. */
export function nextWonder(all: readonly Wonder[], found: ReadonlySet<string>, hereLy: number, but: string | null = null): Wonder | null {
  const fresh = all.filter((x) => !found.has(x.name) && x.name !== but);
  const from = fresh.length > 0 ? fresh : all.filter((x) => x.name !== but);
  return from.find((x) => x.ly > 2 * hereLy) ?? from[0] ?? null;
}

const LIGHT_SECOND = 3.169e-8;
/** Where a distance falls on the chart from home (0) to the edge (1): each step to the right is ten times farther. */
export const outward = (ly: number): number => Math.max(0, Math.min(1, Math.log(Math.max(ly, LIGHT_SECOND) / LIGHT_SECOND) / Math.log(4.7e10 / LIGHT_SECOND)));
