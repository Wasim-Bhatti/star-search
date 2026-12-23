// Study tier: SUPPORTING
//
// Asks the catalogue a question: which stars fit these limits? And writes the answer out.
//
// Approach and trade-offs:
//   A question is a set of limits, one pair (from, to) for each measured number and a few yes-or-no
//   ones. A star fits if it meets all of them. A star whose number is not known does not fit a limit
//   on that number: leaving it in would call it something nobody has measured, so it is left out and
//   counted, and the page says how many. (Every limit removes some stars for that reason, and for
//   temperature or width it is not a random few: the unknown ones are mostly faint or odd.)
//   It is one pass over the columns for each limit in use, about a millisecond for 18,000 stars, so
//   the map can follow the numbers as they are typed and no index is needed.
//   The download is plain CSV with its sources in the first lines, after "#", because a file that
//   leaves the site must still say where its numbers came from. Names are quoted, and one that begins
//   with a sign a spreadsheet would run as a formula gets an apostrophe in front.
//
// Cost: O(n x limits in use) time, O(n) space for the answer.
import type { Catalogue, ColumnName, LightFeatures, Planets, TextColumns } from "../data";
import { LY_PER_PC } from "../data";

export const RANGES = ["distance", "temperature", "width", "power", "period", "change"] as const;
export type RangeId = (typeof RANGES)[number];
export const SWITCHES = ["eye", "planets", "variable", "sure"] as const;
export type SwitchId = (typeof SWITCHES)[number];

export type Limits = {
  readonly [K in RangeId]?: { readonly from?: number; readonly to?: number };
} & { readonly [K in SwitchId]?: true };

export type Answer = {
  /** One byte a star: 1 if it fits. */
  readonly fits: Uint8Array;
  readonly count: number;
  /** Stars left out only because a number the question asks about is not known for them. */
  readonly unknown: number;
};

/** What a question needs besides the first columns. */
export const FILTER_COLUMNS = [
  "star_id", "tic_id", "hip", "hd", "ra_deg", "dec_deg", "dist_class", "teff_k", "radius_rsun", "lum_lsun", "naked_eye", "vsx_type", "mag", "abs_mag",
] as const satisfies readonly ColumnName[];

export const isEmpty = (l: Limits): boolean =>
  SWITCHES.every((s) => l[s] !== true) && RANGES.every((r) => l[r]?.from === undefined && l[r]?.to === undefined);

/** The number a limit is about, for one star; NaN when it is not known. Distances in light years, periods in days, change in per cent. */
export function valueOf(stars: Catalogue, features: LightFeatures | null, id: RangeId): (row: number) => number {
  if (id === "distance") return (r) => stars.derived.distLy[r];
  if (id === "period" || id === "change") {
    const tic = stars.column("tic_id");
    return (r) => {
      const f = features?.byTic.get(tic[r]);
      const v = id === "period" ? f?.periodD : f?.amplitude;
      return v === undefined || v === null ? NaN : id === "change" ? v * 100 : v;
    };
  }
  const column = stars.column(id === "temperature" ? "teff_k" : id === "width" ? "radius_rsun" : "lum_lsun");
  return (r) => column[r];
}

function switchOf(stars: Catalogue, planets: Planets | null, id: SwitchId): (row: number) => boolean {
  switch (id) {
    case "eye":
      return (r) => stars.column("naked_eye")[r] === 1;
    case "planets":
      return (r) => planets?.has(stars.column("star_id")[r]) === true;
    case "variable":
      return (r) => {
        const type = stars.label("vsx_type", r);
        return type !== null && !type.startsWith("CST");
      };
    case "sure":
      return (r) => stars.derived.distClass[r] === 0;
  }
}

export function ask(stars: Catalogue, features: LightFeatures | null, planets: Planets | null, limits: Limits): Answer {
  const fits = new Uint8Array(stars.rows).fill(1);
  const notKnown = new Uint8Array(stars.rows);
  for (const id of SWITCHES) {
    if (limits[id] !== true) continue;
    const yes = switchOf(stars, planets, id);
    for (let r = 0; r < stars.rows; r++) if (!yes(r)) fits[r] = 0;
  }
  for (const id of RANGES) {
    const { from = -Infinity, to = Infinity } = limits[id] ?? {};
    if (from === -Infinity && to === Infinity) continue;
    const value = valueOf(stars, features, id);
    for (let r = 0; r < stars.rows; r++) {
      if (fits[r] === 0) continue;
      const v = value(r);
      if (v !== v) notKnown[r] = 1;
      else if (v < from || v > to) fits[r] = 0;
    }
  }
  let count = 0;
  let unknown = 0;
  for (let r = 0; r < stars.rows; r++) {
    if (fits[r] === 0) continue;
    if (notKnown[r] === 1) {
      fits[r] = 0;
      unknown++;
    } else count++;
  }
  return { fits, count, unknown };
}

const cell = (v: string | number | null): string => {
  if (v === null || (typeof v === "number" && !Number.isFinite(v))) return "";
  if (typeof v === "number") return String(Number(v.toPrecision(9)));
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** The stars that fit, as CSV, with what each column is and whose the numbers are at the top. */
export function toCsv(stars: Catalogue, text: TextColumns, features: LightFeatures | null, planets: Planets | null, answer: Answer, question: string, on: string): string {
  const from = (name: "dist_source" | "teff_source" | "radius_source" | "lum_source") => (r: number) => stars.label(name, r) ?? "";
  const about = (name: ColumnName) => (r: number) => (stars.column(name) as ArrayLike<number>)[r];
  const id = (name: "hip" | "hd" | "tic_id") => (r: number) => (stars.column(name)[r] > 0 ? stars.column(name)[r] : null);
  const columns: [string, (r: number) => string | number | null][] = [
    ["name", (r) => text.proper[r] || text.name[r]], ["hip", id("hip")], ["hd", id("hd")], ["tic", (r) => (stars.column("tic_id")[r] > 0 ? String(stars.column("tic_id")[r]) : "")],
    ["gaia_dr3", (r) => text.gaia_dr3[r]], ["ra_deg_j2000", about("ra_deg")], ["dec_deg_j2000", about("dec_deg")],
    ["distance_ly", (r) => stars.derived.distLy[r]], ["distance_low_ly", (r) => stars.column("dist_lo_pc")[r] * LY_PER_PC], ["distance_high_ly", (r) => stars.column("dist_hi_pc")[r] * LY_PER_PC], ["distance_source", from("dist_source")],
    ["magnitude", about("mag")], ["absolute_magnitude_v", about("abs_mag")],
    ["temperature_k", about("teff_k")], ["temperature_source", from("teff_source")],
    ["radius_suns", about("radius_rsun")], ["radius_source", from("radius_source")],
    ["luminosity_suns", about("lum_lsun")], ["luminosity_source", from("lum_source")],
    ["variable_type_vsx", (r) => stars.label("vsx_type", r) ?? ""], ["period_days_star_search", valueOf(stars, features, "period")],
    ["change_percent_star_search", valueOf(stars, features, "change")], ["known_planets", (r) => planets?.get(stars.column("star_id")[r])?.length ?? 0],
  ];
  const lines = [
    `# Star Search, ${on}. ${answer.count} stars: ${question || "every star"}.`,
    "# An empty cell means not known. Each figure's source is in the column after it.",
    "# Data: Gaia DR3 (ESA/Gaia/DPAC), Hipparcos, TIC and TESS (NASA/MAST), VSX (AAVSO), NASA Exoplanet Archive. Periods and changes are measured by Star Search from one TESS sector.",
    "# For non-commercial use, with credit to these sources. The full list is on the page About the data.",
    columns.map(([name]) => name).join(","),
  ];
  for (let r = 0; r < stars.rows; r++) if (answer.fits[r] === 1) lines.push(columns.map(([, get]) => cell(get(r))).join(","));
  return lines.join("\r\n") + "\r\n";
}
