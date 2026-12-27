// Study tier: SUPPORTING
//
// Things worth telling somebody about a place, each with where it comes from: facts read in
// Wikipedia for the well-known, and for everything else a place in the ranking on our own map.
//
// Approach and trade-offs:
//   Each fact is written by us in plain words and keeps the sentence it rests on, so that anybody
//   can check one against the other; a test holds every number in it to that sentence. The file is
//   small and fixed. Asking an encyclopedia live would always be fresh, but would tell another
//   site what each visitor looks at, and could put words here that nobody has read.
//   Most stars and galaxies have no article. For them we count: how many others on this map are
//   brighter, wider or nearer. That is true of the map and not of the sky, and the words say so.
import { DataError, type Source } from "../data";

export type Fact = { readonly says: string; readonly quote: string };
export type Story = { readonly page: string; readonly read: string; readonly facts: readonly Fact[] };
/** By the name that stands on the card. */
export type Stories = ReadonlyMap<string, Story>;

const FILE = "facts.json";
const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const fail = (rule: string, detail: string): never => {
  throw new DataError(FILE, rule, detail);
};
const short = (v: unknown, most: number): string => (typeof v === "string" && v.length > 0 && v.length <= most ? v : fail("type", "a text is missing or too long"));

export function parseStories(json: unknown): Stories {
  if (!isRecord(json) || json.format !== "star-search-facts" || json.version !== 1 || !isRecord(json.entries)) return fail("format", "not a version 1 star-search-facts file");
  const entries = Object.entries(json.entries);
  if (entries.length > 5000) return fail("size", "too many entries");
  return new Map(entries.map(([name, e]) => {
    if (!isRecord(e) || !Array.isArray(e.facts) || e.facts.length === 0 || e.facts.length > 12) return fail("type", "an entry has no facts, or too many");
    const read = short(e.read, 10);
    if (!/^\d{4}-\d\d-\d\d$/.test(read)) return fail("type", "a date is not a date");
    const facts = e.facts.map((f: unknown) => (isRecord(f) ? { says: short(f.says, 200), quote: short(f.quote, 300) } : fail("type", "a fact is not an object")));
    return [short(name, 80), { page: short(e.page, 80), read, facts }];
  }));
}
export const loadStories = async (source: Source): Promise<Stories> => parseStories(await source.json(FILE, 4_000_000));

/** The article's address. The host is ours to choose and never comes from the file. */
export const pageOf = (s: Pick<Story, "page">): string => `https://en.wikipedia.org/wiki/${encodeURIComponent(s.page.replaceAll(" ", "_"))}`;

/** One way to rank things: the numbers of all of them, and the words for having more or less than the rest. */
export type Scale = { readonly values: ArrayLike<number>; readonly more: string; readonly less: string };

/** What stands out most about one thing among all `things` ("stars"), as a sentence; null when nothing about it is known. */
export function standsOut(scales: readonly Scale[], index: number, things: string): string | null {
  let best: { share: number; words: string } | null = null;
  for (const { values, more, less } of scales) {
    const mine = values[index];
    if (!Number.isFinite(mine)) continue;
    let [above, below, all] = [0, 0, 0];
    for (let i = 0; i < values.length; i++) {
      if (!Number.isFinite(values[i])) continue;
      all++;
      if (values[i] > mine) above++;
      else if (values[i] < mine) below++;
    }
    if (all < 100) continue;
    const [count, word] = above <= below ? [above, more] : [below, less];
    const n = (x: number): string => x.toLocaleString("en-GB");
    const words = count === 0
      ? `No other of the ${n(all)} ${things} we can compare it with is ${word}.`
      : count / all < 0.02
        ? `Of the ${n(all)} ${things} we can compare it with, only ${n(count)} ${count === 1 ? "is" : "are"} ${word}.`
        : `About ${Math.round((100 * count) / all)}% of the ${things} we can compare it with are ${word}.`;
    if (best === null || count / all < best.share) best = { share: count / all, words };
  }
  return best?.words ?? null;
}
