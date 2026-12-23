// Study tier: PLUMBING
//
// Readers for the three small JSON files beside the star columns: `light_features.json`
// (period and amplitude), `matches.json` (stars with similar light) and
// `lightcurves/index.json` (where each light curve is). Each reader checks its file at the
// boundary and returns plain maps keyed by TESS Input Catalog ID. Light curves are found
// only through the index: the release will shard them, so nobody builds a file name by hand.
//
// Plain words, for the change summary: these three functions read three small files and
// refuse any that are the wrong shape, so a damaged file gives an error that names it
// instead of a wrong number on the screen.
import type { Source } from "./source";
import { DataError } from "./types";

const MAX_SIDE_BYTES = 16 * 1024 * 1024;
const MAX_ENTRIES = 200_000;
const TIC_KEY = /^[1-9]\d{0,15}$/;
const FILE_NAME = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}\.bin$/;

const isRecord = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);
const fail = (file: string, rule: string, detail: string): never => {
  throw new DataError(file, rule, detail);
};
const text = (file: string, o: Record<string, unknown>, key: string, max = 300): string => {
  const v = o[key];
  if (typeof v !== "string" || v.length > max) return fail(file, "type", `${key} must be text of at most ${max} characters`);
  return v;
};
const whole = (file: string, v: unknown, what: string, min: number, max: number): number => {
  if (typeof v !== "number" || !Number.isSafeInteger(v) || v < min || v > max)
    return fail(file, "range", `${what} must be a whole number from ${min} to ${max}`);
  return v;
};
const real = (file: string, v: unknown, what: string, min: number, max: number): number => {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max)
    return fail(file, "finite", `${what} must be a finite number from ${min} to ${max}`);
  return v;
};
function ticOf(file: string, key: string): number {
  if (!TIC_KEY.test(key)) return fail(file, "tic", `the key ${JSON.stringify(key.slice(0, 30))} is not a TIC number`);
  return whole(file, Number(key), "a TIC number", 1, Number.MAX_SAFE_INTEGER);
}
function stars(file: string, json: unknown): [Record<string, unknown>, Record<string, unknown>] {
  if (!isRecord(json)) return fail(file, "type", "the file is not a JSON object");
  const s = json.stars;
  if (!isRecord(s)) return fail(file, "type", "stars must be an object");
  if (Object.keys(s).length > MAX_ENTRIES) return fail(file, "length", `more than ${MAX_ENTRIES} stars`);
  return [json, s];
}

// ---- light_features.json ---------------------------------------------------------------

export type LightFeature = { readonly periodD: number | null; readonly amplitude: number | null; readonly sector: number };
export type LightFeatures = {
  readonly methodVersion: string;
  readonly periodSource: string;
  readonly amplitudeDefinition: string;
  /** True while the values are the fixtures' (`method_version` starts "fixture-illustrative"). */
  readonly illustrative: boolean;
  readonly byTic: ReadonlyMap<number, LightFeature>;
};

/** `knownTic`, when given, must say yes for every key: a star the catalogue does not hold is refused. */
export function parseLightFeatures(json: unknown, knownTic?: (tic: number) => boolean): LightFeatures {
  const file = "light_features.json";
  const [top, s] = stars(file, json);
  const byTic = new Map<number, LightFeature>();
  for (const [key, v] of Object.entries(s)) {
    const tic = ticOf(file, key);
    if (knownTic !== undefined && !knownTic(tic)) return fail(file, "tic-in-catalogue", `TIC ${tic} is not in the catalogue`);
    if (!isRecord(v)) return fail(file, "type", `the entry for TIC ${tic} is not an object`);
    byTic.set(tic, {
      periodD: v.period_d === null ? null : real(file, v.period_d, `period_d of TIC ${tic}`, 1e-6, 1e6),
      amplitude: v.amplitude === null ? null : real(file, v.amplitude, `amplitude of TIC ${tic}`, 0, 100),
      sector: whole(file, v.sector, `sector of TIC ${tic}`, 1, 500),
    });
  }
  const methodVersion = text(file, top, "method_version");
  return {
    methodVersion,
    periodSource: text(file, top, "period_source"),
    amplitudeDefinition: text(file, top, "amplitude_definition"),
    illustrative: methodVersion.startsWith("fixture-illustrative"),
    byTic,
  };
}

// ---- matches.json ----------------------------------------------------------------------

export type Matches = {
  readonly methodVersion: string;
  readonly builtAt: string;
  readonly illustrative: boolean;
  /** For each star: the TIC IDs of its closest matches, closest first, and their distances in fingerprint space. */
  readonly byTic: ReadonlyMap<number, { readonly matches: readonly number[]; readonly distances: readonly number[] }>;
};

export function parseMatches(json: unknown, knownTic?: (tic: number) => boolean): Matches {
  const file = "matches.json";
  const [top, s] = stars(file, json);
  const byTic = new Map<number, { matches: number[]; distances: number[] }>();
  for (const [key, v] of Object.entries(s)) {
    const tic = ticOf(file, key);
    if (knownTic !== undefined && !knownTic(tic)) return fail(file, "tic-in-catalogue", `TIC ${tic} is not in the catalogue`);
    if (!isRecord(v) || !Array.isArray(v.matches) || !Array.isArray(v.distances))
      return fail(file, "type", `the entry for TIC ${tic} needs a matches list and a distances list`);
    if (v.matches.length < 1 || v.matches.length > 50 || v.matches.length !== v.distances.length)
      return fail(file, "length", `TIC ${tic}: matches and distances must be lists of the same length, 1 to 50`);
    const matches = (v.matches as unknown[]).map((m) => whole(file, m, `a match of TIC ${tic}`, 1, Number.MAX_SAFE_INTEGER));
    const distances = (v.distances as unknown[]).map((d) => real(file, d, `a distance of TIC ${tic}`, 0, 1e9));
    for (let i = 0; i < matches.length; i++) {
      if (knownTic !== undefined && !knownTic(matches[i])) return fail(file, "tic-in-catalogue", `match ${matches[i]} of TIC ${tic} is not in the catalogue`);
      if (i > 0 && distances[i] < distances[i - 1]) return fail(file, "order", `TIC ${tic}: matches must be listed closest first`);
    }
    byTic.set(tic, { matches, distances });
  }
  const methodVersion = text(file, top, "method_version");
  return { methodVersion, builtAt: text(file, top, "built_at", 40), illustrative: methodVersion.startsWith("fixture-illustrative"), byTic };
}

// ---- lightcurves/index.json ------------------------------------------------------------

export type LightCurveEntry = {
  readonly ticId: number;
  readonly sector: number;
  /** File name under `lightcurves/`. The release may name a shard here and give an `offset`. */
  readonly file: string;
  /** Byte offset of this curve inside the file (0 when the file holds one curve). */
  readonly offset: number;
  /** Number of points: `n` float32 times, then `n` float32 relative fluxes. */
  readonly n: number;
  readonly cadenceS: number;
  readonly t0Btjd: number;
  /**
   * Null for the first format (`n` float32 times, then `n` float32 fluxes). For the second, `n` uint16
   * on an even grid `stepS` seconds apart: `low + v / 65534 x (high - low)`, and 65535 for a gap.
   */
  readonly packed: { readonly stepS: number; readonly low: number; readonly high: number } | null;
};
export type LightCurveIndex = { readonly curves: readonly LightCurveEntry[]; readonly byTic: ReadonlyMap<number, readonly LightCurveEntry[]> };

export function parseLightCurveIndex(json: unknown): LightCurveIndex {
  const file = "lightcurves/index.json";
  if (!isRecord(json)) return fail(file, "type", "the file is not a JSON object");
  if (json.format !== "star-search-lightcurves") return fail(file, "format", "format is not star-search-lightcurves");
  if (json.version === 2) return parsePackedIndex(json);
  if (json.version !== 1) return fail(file, "version", "version is not 1 or 2");
  if (json.byte_order !== "little") return fail(file, "byte-order", "byte_order is not little");
  if (!Array.isArray(json.curves) || json.curves.length > MAX_ENTRIES) return fail(file, "length", "curves must be a list");
  const curves: LightCurveEntry[] = [];
  const byTic = new Map<number, LightCurveEntry[]>();
  const seen = new Set<string>();
  for (const c of json.curves as unknown[]) {
    if (!isRecord(c)) return fail(file, "type", "a curve entry is not an object");
    const ticId = whole(file, c.tic_id, "tic_id", 1, Number.MAX_SAFE_INTEGER);
    const sector = whole(file, c.sector, `sector of TIC ${ticId}`, 1, 500);
    const name = c.file;
    if (typeof name !== "string" || !FILE_NAME.test(name)) return fail(file, "file-name", `TIC ${ticId}: the file name is not a plain .bin name`);
    const n = whole(file, c.n, `n of TIC ${ticId}`, 1, 2000);
    const offset = c.offset === undefined ? 0 : whole(file, c.offset, `offset of TIC ${ticId}`, 0, 2 ** 40);
    if (offset % 4 !== 0) return fail(file, "range", `TIC ${ticId}: offset must be a multiple of 4`);
    const key = `${ticId}/${sector}`;
    if (seen.has(key)) return fail(file, "duplicate", `TIC ${ticId} sector ${sector} is listed twice`);
    seen.add(key);
    const entry: LightCurveEntry = {
      ticId, sector, file: name, offset, n,
      cadenceS: real(file, c.cadence_s, `cadence_s of TIC ${ticId}`, 1, 86400),
      t0Btjd: real(file, c.t0_btjd, `t0_btjd of TIC ${ticId}`, -1e5, 1e5),
      packed: null,
    };
    curves.push(entry);
    const list = byTic.get(ticId);
    if (list === undefined) byTic.set(ticId, [entry]);
    else list.push(entry);
  }
  return { curves, byTic };
}

/** Version 2: one list per column, the curves end to end in files of `stars_per_file`, so offsets are sums. */
function parsePackedIndex(json: Record<string, unknown>): LightCurveIndex {
  const file = "lightcurves/index.json";
  if (json.byte_order !== "little") return fail(file, "byte-order", "byte_order is not little");
  const perFile = whole(file, json.stars_per_file, "stars_per_file", 1, 1000);
  const cadenceS = real(file, json.cadence_s, "cadence_s", 1, 86400);
  const c = json.curves;
  if (!isRecord(c)) return fail(file, "type", "curves must be an object of lists");
  const count = Array.isArray(c.tic_id) ? c.tic_id.length : -1;
  if (count < 0 || count > MAX_ENTRIES) return fail(file, "length", "tic_id must be a list");
  const column = (name: string): unknown[] => {
    const v = c[name];
    return Array.isArray(v) && v.length === count ? v : fail(file, "length", `${name} must be a list as long as tic_id`);
  };
  const [tic, sector, t0, step, n, low, high] = ["tic_id", "sector", "t0_btjd", "step_s", "n", "low", "high"].map(column);
  const curves: LightCurveEntry[] = [];
  const byTic = new Map<number, readonly LightCurveEntry[]>();
  let offset = 0;
  for (let i = 0; i < count; i++) {
    if (i % perFile === 0) offset = 0;
    const ticId = whole(file, tic[i], "tic_id", 1, Number.MAX_SAFE_INTEGER);
    if (byTic.has(ticId)) return fail(file, "duplicate", `TIC ${ticId} is listed twice`);
    const entry: LightCurveEntry = {
      ticId, offset, cadenceS,
      sector: whole(file, sector[i], `sector of TIC ${ticId}`, 1, 500),
      file: `c${String(Math.floor(i / perFile)).padStart(3, "0")}.bin`,
      n: whole(file, n[i], `n of TIC ${ticId}`, 1, 5000),
      t0Btjd: real(file, t0[i], `t0_btjd of TIC ${ticId}`, -1e5, 1e5),
      packed: {
        stepS: whole(file, step[i], `step_s of TIC ${ticId}`, 1, 86400),
        low: real(file, low[i], `low of TIC ${ticId}`, -1e6, 1e6),
        high: real(file, high[i], `high of TIC ${ticId}`, -1e6, 1e6),
      },
    };
    offset += 2 * entry.n;
    curves.push(entry);
    byTic.set(ticId, [entry]);
  }
  return { curves, byTic };
}

/** The path to fetch for a curve, relative to the source's base. Always through the index. */
export const lightCurvePath = (e: LightCurveEntry): string => `lightcurves/${e.file}`;

/** Fetches and checks `light_features.json`. */
export async function loadLightFeatures(source: Source, knownTic?: (tic: number) => boolean): Promise<LightFeatures> {
  return parseLightFeatures(await source.json("light_features.json", MAX_SIDE_BYTES), knownTic);
}
/** Fetches and checks `matches.json`. */
export async function loadMatches(source: Source, knownTic?: (tic: number) => boolean): Promise<Matches> {
  return parseMatches(await source.json("matches.json", MAX_SIDE_BYTES), knownTic);
}
/** Fetches and checks `lightcurves/index.json`. */
export async function loadLightCurveIndex(source: Source): Promise<LightCurveIndex> {
  return parseLightCurveIndex(await source.json("lightcurves/index.json", MAX_SIDE_BYTES));
}
