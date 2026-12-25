// Study tier: PLUMBING
//
// Adds the names people really use to the search: "Black Eye Galaxy" finds Messier 64, and
// "Epsilon Eridani" its star. The list comes from Wikipedia's titles and OpenNGC, by way of `guide.py`.
import { keysFor, type Entry } from "../search";
import type { Known } from "./articles";
import type { World } from "./subject";

export function withNicknames(entries: readonly Entry[], known: readonly Known[], w: Pick<World, "stars" | "deepNames">): Entry[] {
  const by = new Map(known.map((k) => [k.key, k]));
  const id = w.stars.column("star_id");
  return entries.map((e) => {
    const t = e.target;
    const k = by.get(t.kind === "star" ? `star:${id[t.row]}` : t.kind === "deep" ? `${t.layer}:${w.deepNames?.[t.layer]?.[t.index] ?? ""}` : "");
    if (k === undefined) return e;
    const [first] = k.also;
    // Galaxies all rank alike, so those that more languages write about come first.
    const rank = t.kind === "deep" ? e.rank - Math.min(30, k.languages / 2) : e.rank;
    return { ...e, rank, note: first === undefined ? e.note : `${first}: ${e.note}`, keys: [...new Set([...e.keys, ...keysFor(...k.also)])] };
  });
}
