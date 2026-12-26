// Study tier: SUPPORTING
//
// The guide: for a thing on the map, the encyclopedia article about it, who found it and when, how
// bright it looks, and the other names people know it by. Built by `starsearch.mapdata.guide`.
//
// Approach and trade-offs:
//   5,800 entries are too much to fetch for one card, so they lie in 64 files, and a sum over the
//   letters of a thing's key says which file it is in: one small fetch, and no list to keep in
//   step. The files are ours. Asking the encyclopedia itself would be fresher, but would tell
//   another site what each visitor looks at.
//   What an article says is shown as a quotation with the number of the exact version it was read
//   in, so anybody can check it, even after the article has changed.
import { DataError, type Source } from "../data";

export const GUIDE_BASE = "/data/guide/";
const SHARDS = 64;
export type Article = { readonly title: string; readonly revision: number; readonly item: string; readonly says: string };
export type Entry = {
  readonly article: Article | null;
  /** Who found it, and when, by Wikidata. */
  readonly by: string | null;
  readonly year: number | null;
  /** The address of a better source for that than Wikidata, which has a wrong date for some. */
  readonly foundIn?: string;
  /** How bright it looks from the Earth, all its light together. */
  readonly mag: number | null;
};
export type GuidePage = { readonly read: string; readonly entry: Entry | null };
/** A thing with other names than ours, or that people in many languages have written about. */
export type Known = { readonly key: string; readonly languages: number; readonly also: readonly string[] };

/** Which file a key is in: the FNV-1a hash, as in `guide.py`. */
export function shardOf(key: string): number {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(key)) h = Math.imul(h ^ b, 0x01000193);
  return (h >>> 0) % SHARDS;
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isText = (x: unknown, most: number): x is string => typeof x === "string" && x.length > 0 && x.length <= most;
const isWhole = (x: unknown, most: number): x is number => typeof x === "number" && Number.isInteger(x) && x > 0 && x <= most;

function head(json: unknown, file: string): Record<string, unknown> & { read: string } {
  if (!isRecord(json) || json.format !== "star-search-guide" || json.version !== 1 || typeof json.read !== "string" || !/^\d{4}-\d\d-\d\d$/.test(json.read))
    throw new DataError(file, "format", "not a version 1 star-search-guide file");
  return json as Record<string, unknown> & { read: string };
}

/** One entry of a file, checked. A wrong part is left out rather than shown. */
function parseEntry(e: unknown): Entry | null {
  if (!isRecord(e)) return null;
  const whole = isText(e.title, 200) && isWhole(e.revision, 1e12) && isText(e.says, 600) && typeof e.item === "string" && /^(?:Q\d{1,12})?$/.test(e.item);
  return {
    article: whole ? { title: e.title as string, revision: e.revision as number, item: e.item as string, says: e.says as string } : null,
    by: isText(e.by, 200) ? e.by : null,
    year: isWhole(e.year, 2100) ? e.year : null,
    ...(isText(e.found_source, 200) && /^https:\/\/[\w./-]+$/.test(e.found_source) ? { foundIn: e.found_source } : {}),
    mag: typeof e.mag === "number" && Math.abs(e.mag) < 40 ? e.mag : null,
  };
}
export function parseShard(json: unknown, key: string, file = "articles"): GuidePage {
  const j = head(json, file);
  const entries = isRecord(j.entries) ? j.entries : {};
  return { read: j.read, entry: Object.hasOwn(entries, key) ? parseEntry(entries[key]) : null };
}

const asked = new WeakMap<Source, Map<string, Promise<unknown>>>();
/** Fetches a file once; one that failed can be asked for again. */
function once(source: Source, file: string, most: number): Promise<unknown> {
  const files = asked.get(source) ?? new Map<string, Promise<unknown>>();
  asked.set(source, files);
  let p = files.get(file);
  if (p === undefined) {
    p = source.json(file, most);
    p.catch(() => files.delete(file));
    files.set(file, p);
  }
  return p;
}
export async function guidePage(source: Source, key: string): Promise<GuidePage> {
  const file = `articles/${shardOf(key)}.json`;
  return parseShard(await once(source, file, 1_000_000), key, file);
}
export function parseKnown(json: unknown): Known[] {
  const j = head(json, "names.json");
  const rows = Array.isArray(j.names) ? j.names.slice(0, 20_000) : [];
  return rows.flatMap((r: unknown) =>
    Array.isArray(r) && isText(r[0], 120) && typeof r[1] === "number" && r.slice(2).every((n) => isText(n, 120)) ? [{ key: r[0], languages: r[1], also: r.slice(2) as string[] }] : []);
}
export const knownThings = async (source: Source): Promise<Known[]> => parseKnown(await once(source, "names.json", 2_000_000));

/** The very version we read. The host is ours to choose and never comes from the file. */
export const versionOf = (a: Article): string => `https://en.wikipedia.org/w/index.php?oldid=${a.revision}`;
export const itemOf = (a: Article): string | null => (a.item === "" ? null : `https://www.wikidata.org/wiki/${a.item}`);

/** "Found by William Herschel in 1785." or null when we do not know. */
export function foundWords(e: Entry): string | null {
  if (e.foundIn !== undefined && e.by !== null && e.year !== null) return `First written about by ${e.by}, in about ${e.year}.`; // known to people long before
  if (e.by !== null) return `Found by ${e.by}${e.year === null ? "" : ` in ${e.year}`}.`;
  return e.year === null ? null : `Found in ${e.year}.`;
}
