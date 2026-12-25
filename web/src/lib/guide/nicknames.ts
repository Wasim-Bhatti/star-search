// Study tier: PLUMBING
//
// Adds to the search what the guide knows: the nebulae, and the names people really use. "Black Eye
// Galaxy" finds Messier 64, and "Epsilon Eridani" its star. The names come from Wikipedia's titles
// and OpenNGC, by way of `guide.py`.
import type { Source } from "../data";
import { formatLy } from "../render";
import { keysFor, type Entry } from "../search";
import { CLOUDS_FILE, parseClouds, type CloudList } from "../space/models/clouds";
import type { Known } from "./articles";
import type { World } from "./subject";

const KIND = { hii: "glowing cloud", remnant: "what a star's explosion left", planetary: "shell of a dying star" } as const;
export function cloudEntries({ famous, list }: CloudList): Entry[] {
  return list.map((c, index) => {
    const others = c.also.split(", ");
    // "M 42" for a Messier object is typed "M42" or "Messier 42"; "M 2-9" is another list's name.
    const messier = others.flatMap((n) => (/^M \d+$/.test(n) ? [n.replace("M ", "Messier ")] : []));
    const rank = index < famous ? -20 : c.name.startsWith("WISE") ? 60 : 40;
    return { target: { kind: "nebula", index }, label: c.name, note: `${KIND[c.kind]}, ${formatLy(Number(c.ly.toPrecision(2)))} light years`, keys: keysFor(c.name, ...others, ...messier), rank };
  });
}
export const loadCloudEntries = async (space: Source): Promise<Entry[]> => cloudEntries(parseClouds(await space.json(CLOUDS_FILE, 1_500_000)));

export function withNicknames(entries: readonly Entry[], known: readonly Known[], w: Pick<World, "stars" | "deepNames">): Entry[] {
  const by = new Map(known.map((k) => [k.key, k]));
  const id = w.stars.column("star_id");
  return entries.map((e) => {
    const t = e.target;
    const k = by.get(t.kind === "star" ? `star:${id[t.row]}` : t.kind === "deep" ? `${t.layer}:${w.deepNames?.[t.layer]?.[t.index] ?? ""}` : t.kind === "nebula" ? `nebulae:${e.label}` : "");
    if (k === undefined) return e;
    const [first] = k.also;
    // Galaxies all rank alike, so those that more languages write about come first.
    const rank = t.kind === "deep" ? e.rank - Math.min(30, k.languages / 2) : e.rank;
    return { ...e, rank, note: first === undefined ? e.note : `${first}: ${e.note}`, keys: [...new Set([...e.keys, ...keysFor(...k.also)])] };
  });
}
