// Study tier: SUPPORTING
//
// The quasars that people know by name: what each is called, its story, and what its black hole weighs.
//
// Approach and trade-offs:
//   The cubes know a quasar only by its number in a survey, and the rows in them move with each rebuild. So this list is
//   kept by survey and number, and whoever shows a point of the cubes asks here with those two. A point may also be a
//   galaxy with a "PGC" name of its own, which is asked for by that. The list is one small file, fetched after the first
//   picture, because the map draws the same without it.
import { DataError, type Source } from "../data";
import type { Listed } from "./galaxytiles";

export const QUASARS_FILE = "famous-quasars.json";
/** `measured`: from gas that whirls near it. `estimated`: by a rule of thumb, from its light. A weight is never shown without that word, nor without `doubt` where there is one. */
export type HoleWeight = { readonly suns: number; /** Where the source gives a range: its upper end. */ readonly to: number | null; readonly how: "measured" | "estimated"; readonly source: string; readonly doubt: string; readonly doubtSource: string };
export type FamousQuasar = {
  readonly name: string; readonly also: readonly string[]; readonly blazar: boolean; readonly redshift: number; readonly what: string; readonly story: string;
  readonly sources: readonly string[]; readonly hole: HoleWeight | null; /** Two for a quasar that we see twice. */ readonly listed: readonly Listed[];
};

export function parseQuasars(json: unknown): readonly FamousQuasar[] {
  const bad = (what: string): never => { throw new DataError(QUASARS_FILE, "shape", what); };
  const { format, version, quasars } = (typeof json === "object" && json !== null ? json : bad("not an object")) as Record<string, unknown>;
  if (format !== "star-search-famous-quasars" || version !== 1 || !Array.isArray(quasars) || quasars.length > 500) return bad("not a list of famous quasars");
  return quasars.map((q: Record<string, unknown>, i) => {
    const text = (v: unknown, most: number, least = 1): string => (typeof v === "string" && v.length >= least && v.length <= most ? v : bad(`quasar ${i}: a text`));
    const link = (v: unknown): string => (/^https:\/\/[\w./-]+$/.test(text(v, 200)) ? (v as string) : bad(`quasar ${i}: a link`));
    const suns = (v: unknown): number => (typeof v === "number" && v >= 1e5 && v <= 1e12 ? v : bad(`quasar ${i}: a weight`));
    const list = <T>(v: unknown, most: number, read: (v: unknown) => T): T[] => (Array.isArray(v) && v.length <= most ? v.map(read) : bad(`quasar ${i}: a list`));
    const weight = (v: unknown): HoleWeight => {
      const h = (typeof v === "object" && v !== null ? v : bad(`quasar ${i}: its hole`)) as Record<string, unknown>;
      if (h.how !== "measured" && h.how !== "estimated") return bad(`quasar ${i}: how it was weighed`);
      return { suns: suns(h.suns), to: h.to === null ? null : suns(h.to), how: h.how, source: link(h.source), doubt: text(h.doubt, 300, 0), doubtSource: h.doubt === "" ? "" : link(h.doubt_source) };
    };
    const listed = list(q.listed, 4, (v): Listed => {
      const l = v as Record<string, unknown>;
      return /^[a-z0-9]{2,9}$/.test(text(l.list, 9)) && /^\d{1,20}$/.test(text(l.number, 20)) && /^[rq][0-7]{1,12}$/.test(text(l.way, 13)) ? { list: l.list as string, number: l.number as string, way: l.way as string } : bad(`quasar ${i}: where it is`);
    });
    if (listed.length === 0 || !(q.kind === "quasar" || q.kind === "blazar")) return bad(`quasar ${i}: what it is`);
    return { name: text(q.name, 60), also: list(q.also, 9, (v) => text(v, 60)), blazar: q.kind === "blazar", redshift: typeof q.redshift === "number" && q.redshift > 0 && q.redshift < 20 ? q.redshift : bad(`quasar ${i}: its redshift`), what: text(q.what, 120), story: text(q.story, 900), sources: list(q.source, 9, link), hole: q.hole === null ? null : weight(q.hole), listed };
  });
}

/** By survey and number, as `Universe.quasarOf` asks for them. */
export const byNumber = (quasars: readonly FamousQuasar[]): ReadonlyMap<string, FamousQuasar> => new Map(quasars.flatMap((q) => q.listed.map((l) => [`${l.list} ${l.number}`, q] as const)));
export const loadQuasars = async (space: Source): Promise<readonly FamousQuasar[]> => parseQuasars(await space.json(QUASARS_FILE, 200_000));
