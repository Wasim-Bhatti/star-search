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

export type Chapter = { readonly id: "worlds" | "stars" | "planets" | "families" | "clouds" | "holes" | "galaxies"; readonly name: string; readonly line: string };
export const CHAPTERS: readonly Chapter[] = [
  { id: "worlds", name: "Round our own Sun", line: "The Sun, its planets and their moons." },
  { id: "stars", name: "Other suns", line: "Stars with a name and a story." },
  { id: "planets", name: "Worlds of other suns", line: "Planets that go round other stars." },
  { id: "families", name: "Families of stars", line: "Stars that were born together and stay together." },
  { id: "clouds", name: "Clouds that shine", line: "Where stars begin, and what they leave behind." },
  { id: "holes", name: "What gives no light", line: "Black holes, found by what they do to their neighbours." },
  { id: "galaxies", name: "Other galaxies", line: "Islands of stars, from next door to the edge." },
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
  // Some wonders have only the name of a survey, such as TRAPPIST-1: those stand in the second list.
  const own = w.names?.proper.indexOf(name) ?? -1;
  const row = own >= 0 ? own : w.names?.name.indexOf(name) ?? -1;
  return row >= 0 && w.stars.derived.distLy[row] > 0 ? { kind: "star", row } : planetNamed(name, w);
}

/** A planet of another star by its name, such as "51 Pegasi b": the near ones stand with our own stars, the rest in the long list. */
function planetNamed(name: string, w: World): Target | null {
  for (const [id, planets] of w.planets ?? []) {
    const index = planets.findIndex((p) => p.name === name);
    if (index < 0) continue;
    const row = w.stars.column("star_id").indexOf(id);
    return row < 0 ? null : { kind: "planet", row, index };
  }
  for (const [host, h] of w.universe.hosts.entries()) {
    const index = h.planets.findIndex((p) => p.name === name);
    if (index >= 0) return { kind: "world", host, index };
  }
  return null;
}

const chapterOf = (t: Target, name: string, w: World): Chapter["id"] =>
  Object.hasOwn(HEARTS, name) || w.universe.sleeper(t) !== null ? "holes" : t.kind === "sun" || t.kind === "body" ? "worlds" : t.kind === "star" ? "stars" : t.kind === "planet" || t.kind === "world" ? "planets" : t.kind === "nebula" ? "clouds"
    : t.kind === "mark" && w.universe.clusterRow(t.index) !== null ? "families" : "galaxies";
/** A fact that does not give the name away: none of the name's own words stand in it. */
function riddleOf(name: string, facts: readonly { readonly says: string }[]): string {
  const words = name.toLowerCase().split(/[^a-z0-9]+/).filter((x) => x.length > 3 && !["star", "stars", "nebula", "galaxy", "cluster", "black", "hole"].includes(x));
  return (facts.find((f) => !words.some((x) => f.says.toLowerCase().includes(x))) ?? facts[0]).says;
}
/** All wonders that have a place on the map now, nearest to home first. */
export function wondersOf(stories: Stories, w: World): readonly Wonder[] {
  const home = w.universe.placeOf({ kind: "body", name: "Earth" });
  return [...stories].flatMap(([name, story]): Wonder[] => {
    const target = wonderAt(name, w);
    if (target === null) return [];
    const ly = length(minus(w.universe.placeOf(target), home));
    return [{ name, target, ly, chapter: chapterOf(target, name, w), riddle: riddleOf(name, story.facts), then: Object.hasOwn(HEARTS, name) ? "Then press \"Go to its black hole\"." : null }];
  }).sort((a, b) => a.ly - b.ly);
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
