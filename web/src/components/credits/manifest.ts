// Study tier: PLUMBING
//
// Reads `stars/manifest.json` for the credits list: the sources the star files were built
// from, each with its release and licence, and the date of the build. The file is checked
// before anything is shown: its shape, how long each text is, how many sources there are.
// A file that fails raises F1's `DataError`, and the page then says the list could not be
// loaded. Everything is shown as text, never as markup.
//
// Plain words, for the change summary: this file reads the list of data sources from the
// manifest and refuses a file that is the wrong shape, so a damaged file gives a plain
// "could not load" message and never a wrong credit.
import { DataError, type Source } from "../../lib/data";

const FILE = "stars/manifest.json";
export const MAX_MANIFEST_BYTES = 128 * 1024;
const MAX_SOURCES = 40;
const MAX_TEXT = 400;
const BUILT_AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

export type CreditSource = {
  readonly name: string;
  /** The release or version, when the manifest gives one. */
  readonly release: string | null;
  /** The licence as the manifest writes it, when it gives one. */
  readonly licence: string | null;
};
export type Credits = {
  readonly product: string;
  /** The build date as `YYYY-MM-DD`. */
  readonly builtOn: string;
  readonly stars: number | null;
  readonly selection: string | null;
  readonly sources: readonly CreditSource[];
};

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const fail = (rule: string, detail: string): never => {
  throw new DataError(FILE, rule, detail);
};
function text(o: Record<string, unknown>, key: string): string {
  const v = o[key];
  if (typeof v !== "string" || v.trim() === "" || v.length > MAX_TEXT) return fail("type", `${key} must be text of 1 to ${MAX_TEXT} characters`);
  return v;
}
function optionalText(o: Record<string, unknown>, key: string): string | null {
  return o[key] === undefined ? null : text(o, key);
}

/** Checks the parsed manifest and keeps only what the credits show. */
export function parseManifest(json: unknown): Credits {
  if (!isRecord(json)) return fail("type", "the file is not a JSON object");
  const builtAt = text(json, "built_at");
  if (!BUILT_AT.test(builtAt)) return fail("date", "built_at is not a UTC date and time");
  if (!Array.isArray(json.sources) || json.sources.length < 1 || json.sources.length > MAX_SOURCES)
    return fail("length", `sources must be a list of 1 to ${MAX_SOURCES} entries`);
  const sources = (json.sources as unknown[]).map((s): CreditSource => {
    if (!isRecord(s)) return fail("type", "a source is not an object");
    return { name: text(s, "name"), release: optionalText(s, "release"), licence: optionalText(s, "licence") };
  });
  const counts = json.counts;
  const stars = isRecord(counts) && typeof counts.stars === "number" && Number.isSafeInteger(counts.stars) && counts.stars >= 0 ? counts.stars : null;
  return { product: text(json, "product"), builtOn: builtAt.slice(0, 10), stars, selection: optionalText(json, "selection"), sources };
}

/** Fetches and checks the manifest through F1's source (same site, fixed folder, capped size). */
export async function loadManifest(source: Source): Promise<Credits> {
  return parseManifest(await source.json(FILE, MAX_MANIFEST_BYTES));
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "2026-12-14" as "14 December 2026". */
export function plainDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${String(d)} ${MONTHS[m - 1] ?? ""} ${String(y)}`;
}
