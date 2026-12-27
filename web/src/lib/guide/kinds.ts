// Study tier: SUPPORTING
//
// The field guide: the kinds of things there are on this map, how to tell which kind something is,
// and where to find one.
//
// Approach and trade-offs:
//   A kind is decided from measured numbers by the same rules the drawing uses (`kindOf`,
//   HyperLEDA's type), never from a list of examples, so whatever you come across counts. The borders
//   between kinds of stars are round numbers of ours, where nature has a slope; astronomers
//   draw them by the lines in a star's light. A planet counts where its width was measured as it
//   crossed its star, or where it is so heavy that it can only be a giant.
import { widthSeen, type Planet } from "../data";
import type { Report, Target } from "../space/engine";
import { kindOf, KIND_WORDS, type StarKind } from "../space/starlook";
import { deepRow, type World } from "./subject";

export type Kind = { readonly id: string; readonly group: "Stars" | "Planets" | "Galaxies" | "Clusters" | "Nebulae" | "Black holes"; readonly name: string; readonly what: string };
const star = (kind: StarKind, name: string): Kind => ({ id: kind, group: "Stars", name, what: KIND_WORDS[kind].replace(/^(?:White|Red|Orange) dwarf: (.)/, (_, c: string) => c.toUpperCase()).replace(/^A (?:giant|supergiant|blue star): (.)/, (_, c: string) => c.toUpperCase()) });
export const KINDS: readonly Kind[] = [
  star("red dwarf", "Red dwarf"), star("orange dwarf", "Orange dwarf"), star("Sun-like star", "Star like the Sun"), star("white star", "White star"), star("blue star", "Blue star"),
  star("subgiant", "Subgiant"), star("giant", "Giant"), star("supergiant", "Supergiant"), star("white dwarf", "White dwarf"),
  { id: "rocky", group: "Planets", name: "Rocky planet", what: "Less than about twice as wide as the Earth, and made mostly of rock and metal." },
  { id: "between", group: "Planets", name: "In-between planet", what: "Two to six times as wide as the Earth, probably with deep air. Uranus and Neptune are among them. Other stars have many that are smaller than those two, a size the Solar System lacks." },
  { id: "giant planet", group: "Planets", name: "Giant planet", what: "Mostly gas, like Jupiter and Saturn." },
  { id: "hot giant", group: "Planets", name: "Hot giant", what: "A giant so near its star that it glows with heat. The first planet found round a star like the Sun, 51 Pegasi b, was one." },
  { id: "round galaxy", group: "Galaxies", name: "Round galaxy", what: "Mostly old, orange stars, with little gas left to make new ones. Also called elliptical." },
  { id: "lens galaxy", group: "Galaxies", name: "Lens-shaped galaxy", what: "A disc like a spiral's, but smooth and without arms." },
  { id: "spiral galaxy", group: "Galaxies", name: "Spiral galaxy", what: "A turning disc with arms, where new stars are born." },
  { id: "barred galaxy", group: "Galaxies", name: "Barred spiral", what: "A spiral with a straight bar of stars across its middle. Our own galaxy is one." },
  { id: "shapeless galaxy", group: "Galaxies", name: "Galaxy with no clear shape", what: "Often small, and often pulled about by a bigger neighbour." },
  { id: "dwarf galaxy", group: "Galaxies", name: "Dwarf galaxy", what: "Round, small and so faint that most on this map were found after the year 2000. The nearest ones circle our own galaxy." },
  { id: "young cluster", group: "Clusters", name: "Open cluster", what: "A loose family of stars, born together." },
  { id: "old cluster", group: "Clusters", name: "Globular cluster", what: "A tight ball of old stars. The biggest hold millions." },
  { id: "glowing cloud", group: "Nebulae", name: "Glowing cloud", what: "Gas that shines because hot young stars light it up. Stars are born in clouds like these." },
  { id: "supernova remnant", group: "Nebulae", name: "Supernova remnant", what: "What is left of a star that exploded, still flying apart." },
  { id: "planetary nebula", group: "Nebulae", name: "Planetary nebula", what: "The outer layers that a dying star has blown off. It has nothing to do with planets." },
  { id: "dust cloud", group: "Nebulae", name: "Dust cloud", what: "Cold dust and gas. We see it where a star lights it up, or where it hides the light behind it." },
  { id: "newborn star", group: "Nebulae", name: "Star being born", what: "A star that is still gathering its gas, deep inside a cloud of dust." },
  { id: "shed cloud", group: "Nebulae", name: "Cloud from a heavy star", what: "Gas and dust that a very heavy star has thrown off while it still shines." },
  { id: "sleeping hole", group: "Black holes", name: "Sleeping black hole", what: "Next to nothing falls in, so it is dark. Only the wobble of the star beside it gives it away." },
  { id: "feeding hole", group: "Black holes", name: "Feeding black hole", what: "It pulls gas from the star beside it. On its way in the gas gets so hot that it shines in X-rays." },
  { id: "galaxy heart", group: "Black holes", name: "Black hole of a galaxy", what: "It weighs millions or billions of Suns, and sits in the middle of a galaxy." },
];

const CLOUDS = { hii: "glowing cloud", remnant: "supernova remnant", planetary: "planetary nebula", dust: "dust cloud", birth: "newborn star", shed: "shed cloud" } as const;
export const GALAXIES = [null, "round galaxy", "lens galaxy", "spiral galaxy", "barred galaxy", "shapeless galaxy", "dwarf galaxy"] as const;
/** A width of six Earths, or a weight of fifty: past either a planet is mostly gas. "Hot" is over 1,000 kelvin, about where rock begins to glow, and a year under 20 days. */
export function planetKind(p: Planet): string | null {
  // why: a limit still tells a small world, but never a wide one. The heart of a star that a pulsar ate weighs as much as Jupiter and is no giant.
  if (p.atMost) return p.radiusEarth !== null && p.radiusEarth < 2 ? "rocky" : null;
  const wide = widthSeen(p) ? p.radiusEarth : null;
  if (wide !== null && wide <= 6) return wide < 2 ? "rocky" : "between";
  if (wide === null && !(p.massEarth !== null && p.massEarth >= 50)) return null;
  return p.kelvin !== null && p.kelvin > 1000 && p.periodD !== null && p.periodD < 20 ? "hot giant" : "giant planet";
}

/** Which kind you have come to; null where we cannot say from measurements. */
export function kindHere(r: Pick<Report, "target" | "heart">, w: World): string | null {
  const t = r.target;
  const near = r.heart === "near";
  const beside = w.universe.sleeper(t);
  if (beside !== null) return beside.feeds === null ? "sleeping hole" : "feeding hole";
  if (near) return "galaxy heart";
  if (t.kind === "sun") return "Sun-like star";
  if (t.kind === "star") return measured(w, t.row) ? kindOf(w.universe.starNumbers(t.row)) : null;
  if (t.kind === "planet") return planetKind(w.universe.planetsOf(t.row)[t.index]);
  if (t.kind === "world") return planetKind(w.universe.hosts[t.host].planets[t.index]);
  if (t.kind === "body") return t.name === "Jupiter" || t.name === "Saturn" ? "giant planet" : t.name === "Uranus" || t.name === "Neptune" ? "between" : ["Mercury", "Venus", "Earth", "Mars"].includes(t.name) ? "rocky" : null;
  if (t.kind === "nebula") {
    const cloud = w.universe.cloud(t.index);
    return cloud === null ? null : CLOUDS[cloud.kind];
  }
  const deep = deepRow(t, w);
  if (deep === null) return null;
  return deep.layer === "clusters" ? "young cluster" : deep.layer === "globulars" ? "old cluster" : GALAXIES[w.universe.galaxyType(deep.index)] ?? null;
}
/** Whether a star's warmth and width are both known, and not filled in for drawing. */
const measured = (w: World, row: number): boolean => w.stars.column("teff_k")[row] > 0 && w.stars.column("radius_rsun")[row] > 0;

/** Places where one of a kind can be seen: named ones first, since a name is something to remember. `chance` is from 0 to 1. */
export function findOne(kind: string, w: World, not: Target | null, chance: number): { readonly target: Target; readonly heart: boolean } | null {
  const pick = <T,>(some: readonly T[]): T | null => some[Math.min(some.length - 1, Math.floor(chance * some.length))] ?? null;
  const at = (target: Target | null, heart = false) => (target === null ? null : { target, heart });
  const u = w.universe;
  const group = KINDS.find((k) => k.id === kind)?.group;
  if (group === "Stars") {
    const rows: number[] = [];
    for (let row = 0; row < w.stars.rows; row++) if (w.stars.derived.distLy[row] > 0 && measured(w, row) && !(not?.kind === "star" && not.row === row) && kindOf(u.starNumbers(row)) === kind) rows.push(row);
    const named = rows.filter((row) => (w.names?.proper[row] ?? "") !== "");
    const row = pick(named.length > 0 ? named : rows);
    return at(row === null ? null : { kind: "star", row });
  }
  if (group === "Planets") {
    const found: Target[] = [];
    const rowOf = new Map(Array.from(w.stars.column("star_id"), (id, row) => [id, row] as const));
    for (const [id, planets] of w.planets ?? []) {
      const row = rowOf.get(id);
      if (row === undefined || !(w.stars.derived.distLy[row] > 0)) continue;
      planets.forEach((p, index) => {
        if (planetKind(p) === kind) found.push({ kind: "planet", row, index });
      });
    }
    u.hosts.forEach((h, host) => h.planets.forEach((p, index) => {
      if (planetKind(p) === kind) found.push({ kind: "world", host, index });
    }));
    return at(pick(found));
  }
  if (group === "Nebulae") {
    const found: Target[] = [];
    // why 49: the list begins with the famous ones, and there is more to see in those. Three kinds have only famous ones, and stand at its end.
    for (let index = 0, cloud = u.cloud(0); cloud !== null; cloud = u.cloud(++index)) if (CLOUDS[cloud.kind] === kind && (index < 49 || cloud.kind === "dust" || cloud.kind === "birth" || cloud.kind === "shed")) found.push({ kind: "nebula", index });
    return at(pick(found));
  }
  if (kind === "sleeping hole" || kind === "feeding hole") {
    const { near } = w.space.measured;
    const first = w.space.index.landmarks.length - near.length;
    return at(pick(near.flatMap((s, i): Target[] => ((s.feeds !== null) === (kind === "feeding hole") ? [{ kind: "mark", index: first + i }] : []))));
  }
  if (kind === "galaxy heart") return at(pick([...w.space.measured.galaxies.keys()].map((index): Target => ({ kind: "deep", layer: "galaxies", index }))), true);
  const layer = kind === "young cluster" ? "clusters" : kind === "old cluster" ? "globulars" : "galaxies";
  const names = w.deepNames?.[layer] ?? [];
  const type = GALAXIES.indexOf(kind as (typeof GALAXIES)[number]);
  const rows = names.flatMap((n, index) => ((kind === "dwarf galaxy" || /^(?:Messier|NGC|IC) /.test(n)) && (type < 0 || u.galaxyType(index) === type) ? [index] : []));
  const famous = rows.filter((index) => names[index].startsWith("Messier"));
  const index = pick(famous.length > 3 ? famous : rows);
  return at(index === null ? null : { kind: "deep", layer, index });
}
