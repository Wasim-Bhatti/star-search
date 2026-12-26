// Study tier: SUPPORTING
//
// The neighbours of a place: the nearest stars to a star, the moons beside a planet, the nearest
// galaxies to a galaxy.
//
// Approach and trade-offs:
//   A plain walk through all places that keeps the best few. 56,000 galaxies take about a
//   millisecond, once per card, so a tree that finds them faster would only be more to get wrong.
//   Neighbours are of one's own kind: from Sirius the nearest galaxy is a true answer to a question
//   nobody asked. How far apart two things are rests on both distances, and far out those are less
//   sure than the gaps between neighbours, which `loose` says. Two stars that go round each other
//   come out a tenth of a light year apart only because their distances were measured one by one:
//   such a pair is called "beside it", and no number is given.
import { LY_PER_PC } from "../data";
import type { Target } from "../space/engine";
import type { Vec3 } from "../space/frame";
import { BODIES, bodyNamed, bodyPlace, KM_PER_LY } from "../space/worlds";
import { deepRow, type World } from "./subject";

export function nearest(at: Vec3, places: ArrayLike<number>, count: number, skip = -1): { readonly index: number; readonly ly: number }[] {
  const best: { index: number; ly: number }[] = [];
  for (let i = 0; i * 3 < places.length; i++) {
    if (i === skip) continue;
    const ly = Math.hypot(places[3 * i] - at[0], places[3 * i + 1] - at[1], places[3 * i + 2] - at[2]);
    if (!(ly < (best[count - 1]?.ly ?? Infinity))) continue; // why written so: it also leaves out NaN, a place nobody knows
    best.push({ index: i, ly });
    best.sort((a, b) => a.ly - b.ly);
    best.length = Math.min(best.length, count);
  }
  return best;
}

export type Neighbour = { readonly target: Target; readonly name: string; readonly ly: number; /** Too close together for our distances to tell how far apart. */ readonly beside?: boolean };
export type Around = { readonly what: string; readonly list: readonly Neighbour[]; /** Whether the distances are too rough to be sure of the order. */ readonly loose: boolean };

const places = new WeakMap<World["space"], Map<string, Promise<Float64Array>>>();
/** The places of a whole layer, worked out once. */
function placesOf(w: World, layer: "stars" | "clusters" | "globulars" | "galaxies"): Promise<Float64Array> {
  const kept = places.get(w.space) ?? new Map<string, Promise<Float64Array>>();
  places.set(w.space, kept);
  let p = kept.get(layer);
  if (p === undefined) {
    p = (async () => {
      const rows = layer === "stars" ? null : await w.space.layer(layer);
      const n = rows === null ? w.stars.rows : rows.length / 3;
      const out = new Float64Array(3 * n);
      for (let i = 0; i < n; i++) out.set(rows === null ? w.universe.starPlace(i) : w.space.placeOf(rows, i), 3 * i);
      return out;
    })();
    p.catch(() => kept.delete(layer)); // a failed load can be tried again
    kept.set(layer, p);
  }
  return p;
}

/** Whether the gap between two stars is no more than the margins of their distances, and all of it along our line of sight. */
function beside(w: World, a: number, b: number, ly: number): boolean {
  const margin = (row: number): number => ((w.stars.column("dist_hi_pc")[row] - w.stars.column("dist_lo_pc")[row]) / 2) * LY_PER_PC;
  const depth = Math.abs(w.stars.derived.distLy[a] - w.stars.derived.distLy[b]);
  const across = Math.sqrt(Math.max(0, ly * ly - depth * depth));
  return ly < 5 * Math.hypot(margin(a), margin(b)) && across < 0.05; // 0.05 light years: 3,000 times as far as the Earth is from the Sun
}

const COUNT = 6;
/** The neighbours of `t`, or null where there is nothing sensible to list. */
export async function around(t: Target, w: World, days: number): Promise<Around | null> {
  const u = w.universe;
  const name = (x: Target): string => (x.kind === "sun" ? "The Sun" : x.kind === "body" && x.name === "Moon" ? "The Moon" : u.nameOf(x));
  if (t.kind === "body") {
    const here = bodyNamed(t.name)!;
    const at = bodyPlace(here, days);
    const home = here.orbit?.of ?? here.name;
    // A planet with its moons is one family. A world with none has the other planets.
    const family = BODIES.filter((b) => b.name === home || b.orbit?.of === home);
    const others = family.length > 1 ? family : BODIES.filter((b) => b.orbit === undefined);
    const list = others.filter((b) => b !== here).map((b): Neighbour => {
      const p = bodyPlace(b, days);
      return { target: { kind: "body", name: b.name }, name: name({ kind: "body", name: b.name }), ly: Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]) };
    });
    return { what: family.length > 1 ? "Its family of worlds" : "Other planets", list: list.sort((a, b) => a.ly - b.ly).slice(0, COUNT), loose: false };
  }
  const deep = deepRow(t, w);
  // One of Gaia's millions has its star clusters listed: its nearest neighbours are as nameless as itself.
  if (deep !== null || t.kind === "far") {
    const at = u.placeOf(deep === null ? t : { kind: "deep", layer: deep.layer, index: deep.index });
    const layers = deep?.layer === "galaxies" ? (["galaxies"] as const) : (["clusters", "globulars"] as const);
    const found = await Promise.all(layers.map(async (layer) => nearest(at, await placesOf(w, layer), COUNT, layer === deep?.layer ? deep.index : -1).map(({ index, ly }): Neighbour => {
      const target = { kind: "deep", layer, index } as const;
      return { target, name: name(target), ly };
    })));
    const list = found.flat().filter((n) => n.name !== "").sort((a, b) => a.ly - b.ly).slice(0, COUNT);
    return { what: deep?.layer === "galaxies" ? "The nearest galaxies on our map" : "The nearest star clusters on our map", list, loose: (list[0]?.ly ?? Infinity) < 0.1 * Math.hypot(...at) };
  }
  if (t.kind === "nebula") {
    const clouds: Vec3[] = [];
    for (let c = u.cloud(0); c !== null; c = u.cloud(clouds.length)) clouds.push(c.at);
    if (clouds.length === 0) return null;
    const margin = (i: number): number => u.cloud(i)!.off * u.cloud(i)!.ly;
    const list = nearest(clouds[t.index], clouds.flat(), COUNT, t.index).map(({ index, ly }): Neighbour => ({ target: { kind: "nebula", index }, name: name({ kind: "nebula", index }), ly }));
    return { what: "The nearest nebulae on our map", list, loose: (list[0]?.ly ?? Infinity) < 2 * Math.hypot(margin(t.index), margin(list[0]?.target.kind === "nebula" ? list[0].target.index : t.index)) };
  }
  const hole = u.sleeper(t);
  if (hole !== null && hole.feeds !== null) {
    // why holes and not stars: these are so far off that our list of stars has nothing near them.
    const { near } = w.space.measured;
    const first = w.space.index.landmarks.length - near.length;
    const list = nearest(hole.at, near.flatMap((s) => s.at), COUNT, near.indexOf(hole)).map(({ index, ly }): Neighbour => ({ target: { kind: "mark", index: first + index }, name: near[index].name, ly }));
    const next = near.find((s) => s.name === list[0]?.name) ?? hole;
    return { what: "The nearest black holes with a star, on our map", list, loose: (list[0]?.ly ?? Infinity) < 2 * Math.hypot(hole.off * hole.ly, next.off * next.ly) };
  }
  if (t.kind === "sun" || t.kind === "star" || t.kind === "planet" || hole !== null) {
    const row = t.kind === "star" || t.kind === "planet" ? t.row : -1;
    if (row >= 0) await w.stars.loadColumns(["dist_lo_pc", "dist_hi_pc"]);
    const at = row >= 0 ? u.starPlace(row) : u.placeOf(t);
    const list = nearest(at, await placesOf(w, "stars"), COUNT, row).map(({ index, ly }): Neighbour => ({ target: { kind: "star", row: index }, name: name({ kind: "star", row: index }) || "A star with no name yet", ly, beside: row >= 0 && beside(w, row, index, ly) }));
    if (t.kind !== "sun") list.push({ target: { kind: "sun" }, name: "The Sun", ly: Math.hypot(...at) });
    const far = Math.hypot(...at);
    return { what: "The nearest stars on our map", list: list.sort((a, b) => a.ly - b.ly).slice(0, COUNT), loose: far > 300 };
  }
  return null;
}

/** "384,000 km", "1.6 light years", in the unit that a person can picture. */
export function apartWords(ly: number): string {
  const km = ly * KM_PER_LY;
  const n = (x: number, figures: number): string => Number(x.toPrecision(figures)).toLocaleString("en-GB", { maximumSignificantDigits: figures });
  if (km < 1e6) return `${n(km, 3)} km`;
  if (km < 1e11) return `${n(km / 1e6, 3)} million km`;
  if (ly < 1e6) return `${n(ly, 2)} light years`;
  return `${n(ly / 1e6, 2)} million light years`;
}
