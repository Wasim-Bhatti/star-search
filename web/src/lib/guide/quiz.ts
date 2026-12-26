// Study tier: SUPPORTING
//
// "Which one?": two things from our own map and one question, such as which star is wider. The
// answer is what somebody measured, and it is shown with its source.
//
// Approach and trade-offs:
//   A question is asked only when the measurements can answer it. Every number has a margin, so the
//   two must stay apart even if both are off by three times their margin, and the larger must be
//   at least half as big again, or the answer would be a matter of luck. That throws away most
//   pairs, and what is left is safe to call right or wrong.
//   Things are drawn by lot from those with a name, because a guess about a name you know is
//   worth more than one about two catalogue numbers.
import { widthSeen } from "../data";
import type { Target } from "../space/engine";
import { refsFor, type RefId } from "./cite";
import type { World } from "./subject";

export type Side = { readonly target: Target; readonly name: string; readonly value: number; /** The truth is within this many times, either way, for about two in three. */ readonly factor: number; readonly refs: readonly RefId[]; readonly from: string; /** For a star: how hot it is, for its colour. */ readonly kelvin?: number };
export type Topic = { readonly id: string; /** Whether the values are widths, which can be drawn side by side to scale. */ readonly width?: boolean; readonly ask: string; readonly why: string; readonly show: (value: number) => string; readonly sides: (w: World) => readonly Side[] };
export type Question = { readonly topic: Topic; readonly pair: readonly [Side, Side]; /** 0 or 1. */ readonly answer: number };

const round = (x: number, figures = 2): string => Number(x.toPrecision(figures)).toLocaleString("en-GB", { maximumSignificantDigits: figures });
/** The named stars, with one of their numbers. */
function namedStars(w: World, value: (row: number) => number, factor: (row: number) => number, source: "dist_source" | "radius_source" | "lum_source" | "teff_source"): Side[] {
  const out: Side[] = [];
  for (let row = 0; row < w.stars.rows; row++) {
    const name = w.names?.proper[row] ?? "";
    const v = value(row);
    // why the pairs are left out: the width of two stars seen as one is the width of neither.
    if (name === "" || !(v > 0) || !(factor(row) >= 1) || /^E|\bE[ABW]?\b|ELL/.test(w.stars.label("vsx_type", row) ?? "")) continue;
    const from = w.stars.label(source, row) ?? "";
    out.push({ target: { kind: "star", row }, name, value: v, factor: factor(row), from, refs: refsFor(from), kelvin: w.stars.column("teff_k")[row] });
  }
  return out;
}
const column = (w: World, name: "radius_rsun" | "radius_factor" | "lum_lsun" | "lum_factor" | "dist_lo_pc" | "dist_hi_pc" | "teff_k" | "teff_is_estimate") => w.stars.column(name);

export const TOPICS: readonly Topic[] = [
  {
    id: "wider", width: true, ask: "Which star is wider?", why: "A cool giant can be wider than a hot star that looks just as bright.",
    show: (v) => `${round(v)} times as wide as the Sun`,
    sides: (w) => namedStars(w, (r) => column(w, "radius_rsun")[r], (r) => column(w, "radius_factor")[r], "radius_source"),
  },
  {
    id: "farther", ask: "Which star is farther away?", why: "A star can look bright because it is near, or because it gives out a lot of light.",
    show: (v) => `${round(v)} light years away`,
    sides: (w) => namedStars(w, (r) => w.stars.derived.distLy[r], (r) => Math.sqrt(column(w, "dist_hi_pc")[r] / column(w, "dist_lo_pc")[r]), "dist_source"),
  },
  {
    id: "brighter", ask: "Which star gives out more light?", why: "This is the light it really gives out, not how bright it looks from here.",
    show: (v) => `${round(v)} times the light of the Sun`,
    sides: (w) => namedStars(w, (r) => column(w, "lum_lsun")[r], (r) => column(w, "lum_factor")[r], "lum_source"),
  },
  {
    id: "hotter", ask: "Which star is hotter?", why: "Blue stars are the hottest and red ones the coolest, the other way round from water taps.",
    show: (v) => `about ${round(v, 3)} K at its surface`,
    sides: (w) => namedStars(w, (r) => (column(w, "teff_is_estimate")[r] === 1 ? NaN : column(w, "teff_k")[r]), () => 1.05, "teff_source"),
  },
  {
    id: "planet", width: true, ask: "Which planet is wider?", why: "Both were measured as they passed in front of their stars.",
    show: (v) => `${round(v)} times as wide as the Earth`,
    sides: (w) => {
      const rowOf = new Map(Array.from(w.stars.column("star_id"), (id, row) => [id, row] as const));
      return [...(w.planets ?? [])].flatMap(([id, planets]) => {
        const row = rowOf.get(id);
        if (row === undefined || !(w.stars.derived.distLy[row] > 0)) return [];
        // The archive's margins are not in our file. Widths of such planets are usually good to 5%, and we allow three times that.
        return planets.flatMap((p, index) => (widthSeen(p) ? [{ target: { kind: "planet", row, index } as const, name: p.name, value: p.radiusEarth!, factor: 1.05, from: "NASA Exoplanet Archive", refs: ["exoplanets"] as const }] : []));
      });
    },
  },
];

/** Whether two measurements are far enough apart that their order is not in doubt. */
export function apart(a: Side, b: Side): boolean {
  const ratio = Math.max(a.value, b.value) / Math.min(a.value, b.value);
  return ratio >= 1.5 && Math.log(ratio) > 3 * Math.hypot(Math.log(a.factor), Math.log(b.factor));
}

/** The next question, drawn with `random` (0 to 1); null when the data has no two things to compare. `before` is not asked again at once. */
export function nextQuestion(w: World, random: () => number, before: Question | null = null, topics = TOPICS): Question | null {
  const one = <T,>(list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(random() * list.length))];
  for (let tries = 0; tries < 60; tries++) {
    const topic = one(topics.length > 1 ? topics.filter((t) => t.id !== before?.topic.id) : topics);
    const sides = sidesOf(topic, w);
    if (sides.length < 2) continue;
    const [a, b] = [one(sides), one(sides)];
    if (a.name === b.name || !apart(a, b)) continue;
    // why this limit: with one side 40 times the other there is nothing to think about.
    if (Math.max(a.value, b.value) / Math.min(a.value, b.value) > 40) continue;
    return { topic, pair: [a, b], answer: a.value > b.value ? 0 : 1 };
  }
  return null;
}
const kept = new WeakMap<World, Map<string, readonly Side[]>>();
function sidesOf(topic: Topic, w: World): readonly Side[] {
  const lists = kept.get(w) ?? new Map<string, readonly Side[]>();
  kept.set(w, lists);
  const found = lists.get(topic.id) ?? topic.sides(w);
  lists.set(topic.id, found);
  return found;
}
