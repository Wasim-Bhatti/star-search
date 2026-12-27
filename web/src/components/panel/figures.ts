// Study tier: SUPPORTING
//
// The figures table of the star panel: for one star, the words, the rounding and the source of
// every figure, and the plain sentence for a figure that is missing or rough. Pure functions on
// plain values; nothing here touches the page. `figureInput` is the one bridge from the data
// adapter's typed arrays to those plain values.
//
// Approach and trade-offs:
//   One rule governs the whole table: a figure is shown only if the file holds it, and it
//   is shown as exactly what it is. A missing figure (NaN in the file) and an impossible one (a
//   width or a true brightness of zero or less, which the TIC stores for Proxima Centauri) are
//   the same thing, "not yet known", with the source "none yet"; the table never leaves a
//   cell empty and never writes a guess, so Algol, Betelgeuse, Rigel and Arcturus, which the
//   catalogue has no width or true brightness for, say so. Rounding says how far to trust a
//   number: a distance and a width to two figures, a temperature to three (the same as the
//   portrait's caption, so the two never disagree), and every one of them is "about" or
//   carries its error. A temperature that was estimated from the spectral type says so in
//   the same sentence as the number, and one worked out from colours says that in its note.
//   A distance is worded by its class: "sure" (within about 10%), "rough" (could be out by a
//   third) with the range the file holds, and for "unknown" no number at all, because the
//   map does not place that star in depth and the panel must not contradict it; the same
//   goes for the brightness at 33 light years, which is worked out from that distance. The
//   source column shows a short name (Hipparcos, TIC, Gaia DR3, Derived, AT-HYG, VSX, Star
//   Search) and keeps the catalogue's own full label beside it for the raw data and the copy.
//   The trade-off: short names lose the edition ("TIC (version 20190415)"), so the full label
//   travels with every row. Every figure with a known margin states it in the same words, "give
//   or take", and says "about two in three" nowhere, because a margin is only read if it is short:
//   the page About the data explains what it means. The margins are measured, not claimed
//   (`calibrate.py`). Until 2026-12-24 two star numbers were written here to warn about one
//   famous pair; the catalogue now says which stars need care (`dist_note`), so none are.
//
// Cost: `describeStar` and `rawData` are O(1) per star (a fixed number of rows); `figureInput`
// reads a fixed number of array cells. Nothing is allocated per star other than the result.
import { DIST_ROUGH, DIST_UNKNOWN, LY_PER_PC, type Catalogue, type ColumnName, type LightFeatures, type TextColumns } from "../../lib/data";
import { plainNumber } from "../../lib/portrait";

/** The words for a figure that the catalogue does not have. */
export const NOT_YET_KNOWN = "not yet known";
const NO_SOURCE = "none yet";

/** The columns to load before `figureInput` (the panel loads these when the map starts, in the background). */
export const PANEL_COLUMNS = [
  "star_id", "hip", "hd", "tic_id", "dist_pc", "dist_lo_pc", "dist_hi_pc", "dist_class", "dist_source", "dist_note",
  "teff_k", "teff_source", "teff_is_estimate", "radius_rsun", "radius_factor", "radius_source", "lum_lsun", "lum_factor", "lum_source",
  "abs_mag", "abs_mag_err", "vsx_type", "vsx_period_d", "mag", "mag_band", "has_light_curve",
] as const satisfies readonly ColumnName[];

export type FigureStatus = "measured" | "rough" | "estimate" | "derived" | "unknown";

export type FigureInput = {
  /** What to call the star: its proper name, else its catalogue name, else a plain sentence. */
  name: string;
  hip: number | null;
  hd: number | null;
  tic: number | null;
  /** Distance in parsecs as the file holds it, with its class code (0 sure, 1 rough, 2 unknown) and range. */
  distPc: number | null;
  distLoPc: number | null;
  distHiPc: number | null;
  distClass: number;
  distSource: string | null;
  /** "companion", "disagree" or null: why the distance deserves extra care. */
  distNote: string | null;
  teff: number | null;
  teffSource: string | null;
  tempEstimated: boolean;
  radius: number | null;
  /** The truth is within this many times either way for about two stars in three. */
  radiusFactor: number | null;
  radiusSource: string | null;
  luminosity: number | null;
  luminosityFactor: number | null;
  luminositySource: string | null;
  absMag: number | null;
  absMagErr: number | null;
  vsxType: string | null;
  vsxPeriodD: number | null;
  mag: number | null;
  magBand: string | null;
  hasLightCurve: boolean;
  /** The light-change figures (C5; illustrative in the fixtures), or null when the file has none for this star. */
  lightChange: { amplitude: number | null; periodD: number | null; illustrative: boolean } | null;
  /** True while the catalogue is the 50-star preview. */
  preview: boolean;
};

export type FigureRow = {
  id: string;
  label: string;
  value: string;
  /** One more sentence, when the figure needs it (what "sure" means, what an estimate is). */
  note?: string;
  status: FigureStatus;
  /** The short source, always present: "none yet" when the figure is missing. */
  source: string;
  /** The catalogue's own full label of the source, when it has one. */
  sourceFull?: string;
  /** True for a number that is not from Star Search's own method yet (the fixtures'). */
  illustrative?: boolean;
};

export type StarSummary = {
  name: string;
  /** "Variable star, 90 light years away": the panel's first line. */
  kind: string;
  rows: FigureRow[];
};

const positive = (x: number | null | undefined): x is number => typeof x === "number" && Number.isFinite(x) && x > 0;

/** The catalogue's source labels, shortened. Unknown labels are shown as they are, never invented. */
export function shortSource(label: string | null | undefined): string {
  if (label === null || label === undefined || label.trim() === "" || label === "unknown") return NO_SOURCE;
  if (/^TIC\b/.test(label)) return "TIC";
  if (/^Gaia\b/.test(label)) return "Gaia DR3";
  if (/^Hipparcos\b/.test(label)) return "Hipparcos";
  if (/^AT-HYG\b/.test(label)) return "AT-HYG";
  if (/^10 parsec census\b/.test(label)) return "10 parsec census";
  if (/^Fifth Catalogue\b/.test(label)) return "CNS5";
  if (/\(JMDC\b/.test(label)) return "Measured (JMDC)";
  if (/\(JSDC\b/.test(label)) return "Colours (JSDC)";
  if (/^Published papers/.test(label)) return "Papers (PASTEL)";
  if (/^derived from\b/i.test(label)) return /colou?r|BT-VT|B-V|Tycho/i.test(label) ? "Derived from colours" : "Derived";
  if (/^derived\b/i.test(label)) return "Derived";
  if (/^estimate/i.test(label)) return /spectral type/i.test(label) ? "Spectral type" : "Estimated";
  return label;
}

const VSX_FULL = "AAVSO International Variable Star Index (VSX)";

const VSX_WORDS: Readonly<Partial<Record<string, string>>> = {
  ACV: "a magnetic star with patches that turn in and out of view, Alpha2 Canum Venaticorum type",
  ACYG: "a hot giant that swells and shrinks, Alpha Cygni type",
  BCEP: "a hot, heavy star that swells and shrinks every few hours, Beta Cephei type",
  BE: "a fast-spinning hot star with a ring of gas",
  BY: "a spotted star that dims as it spins, BY Draconis type",
  CEP: "a star that swells and shrinks on a steady beat, Cepheid type",
  CST: "a star that does not vary",
  DCEP: "a star that swells and shrinks on a steady beat, Cepheid type",
  DCEPS: "a star that swells and shrinks on a steady beat, Cepheid type",
  DSCT: "a star that swells and shrinks every few hours, Delta Scuti type",
  DSCTC: "a small star that swells and shrinks quickly, Delta Scuti type",
  E: "eclipsing pair of stars",
  EA: "eclipsing pair of stars, Algol type",
  EB: "eclipsing pair of stars pulled out of round, Beta Lyrae type",
  ELL: "two stars so close that they stretch each other, ellipsoidal type",
  EP: "a star with a planet that passes in front of it",
  EW: "two stars that touch, W Ursae Majoris type",
  GCAS: "a fast-spinning hot star that throws off rings of gas, Gamma Cassiopeiae type",
  GDOR: "a star with slow waves under its surface, Gamma Doradus type",
  HB: "two stars that swing close together and stretch each other, heartbeat type",
  L: "a star whose light changes slowly and without a pattern",
  LB: "a giant whose light changes slowly and without a pattern",
  LC: "a supergiant whose light changes slowly and without a pattern",
  PULS: "a star that swells and shrinks",
  ROT: "a spotted star that dims as it spins",
  RS: "a close pair with a spotted star, RS Canum Venaticorum type",
  SPB: "a hot star that swells and shrinks slowly",
  SPBe: "a hot star that swells and shrinks, with a ring of gas",
  SR: "a giant that swells and shrinks, nearly but not quite on a steady beat",
  SRA: "a giant that swells and shrinks, nearly but not quite on a steady beat",
  SRB: "a giant that swells and shrinks, nearly but not quite on a steady beat",
  SRC: "a supergiant that swells and shrinks, nearly but not quite on a steady beat",
  SRD: "a yellow giant that swells and shrinks, nearly but not quite on a steady beat",
  SRS: "a giant that swells and shrinks quickly, nearly but not quite on a steady beat",
  SXARI: "a hot magnetic star with patches that turn in and out of view, SX Arietis type",
  TTS: "a very young star that is still settling",
  UV: "a small red star that flares, UV Ceti type",
  VAR: "a star whose light changes, kind not sure",
};

/** The plain words for a VSX type code, with the code kept in brackets so it can be checked. A trailing colon means the type is uncertain. */
export function variableWords(code: string): string {
  const uncertain = code.endsWith(":");
  const base = uncertain ? code.slice(0, -1) : code;
  // "SPBe+BE" is both at once, "BY|RS" one or the other, and what follows a slash is a finer kind.
  const parts = [...new Set(base.split(/[+|]/).map((p) => VSX_WORDS[p.split("/")[0]]))].slice(0, 2);
  const words = parts.some((w) => w === undefined) ? undefined : parts.join(base.includes("|") ? ", or " : ", and ");
  if (words === undefined) return `type ${code} in the variable star list`;
  return `${uncertain ? "possibly " : ""}${words} (${code})`;
}

/** The classes of VSX type that are not variable stars, so the first line does not call the star "variable". */
const isVariableType = (code: string): boolean => code.replace(/:$/, "") !== "CST";

const ly = (pc: number): number => pc * LY_PER_PC;
const lightYears = (pc: number): string => `${plainNumber(ly(pc), 2)} light years`;

/** Why some distances deserve extra care (`dist_note`, decided in `base_catalogue.py`). */
const DISTANCE_NOTES: Readonly<Partial<Record<string, string>>> = {
  companion: "It did not move quite like a single star while it was measured. A close companion is the usual reason, though a very bright or restless star can do it too. Our margin allows for it.",
  disagree: "The two telescopes that measured this distance do not agree with each other. We use the one with the smaller margin, but treat it with care.",
};

/** A margin as words: how far the truth may be either way, for about two stars in three. */
function giveOrTake(share: number): string {
  const percent = share * 100;
  return percent < 1 ? "Give or take less than 1%." : `Give or take ${plainNumber(percent, percent < 10 ? 1 : 2)}%.`;
}
/** The same for a margin held as "within this many times", which is the honest shape for a big one. */
const withinFactor = (factor: number | null): string | undefined =>
  factor === null || factor < 1 ? undefined : factor < 1.3 ? giveOrTake(factor - 1) : `Uncertain: the truth may be up to ${plainNumber(factor, 2)} times more or less.`;

function distanceRow(i: FigureInput): FigureRow {
  if (i.distClass === DIST_UNKNOWN || !positive(i.distPc)) {
    return {
      id: "distance", label: "How far away", value: NOT_YET_KNOWN, status: "unknown", source: NO_SOURCE,
      note: "We only know which way it lies, so the map shows it on the outer ring, in its direction only.",
    };
  }
  const source = { source: shortSource(i.distSource), ...(i.distSource !== null ? { sourceFull: i.distSource } : {}) };
  const share = positive(i.distLoPc) && positive(i.distHiPc) ? (i.distHiPc - i.distLoPc) / 2 / i.distPc : null;
  // Under 1% the reason changes nothing a visitor would do, so it is left to the raw data.
  const because = i.distNote === null || (share !== null && share < 0.01) ? undefined : DISTANCE_NOTES[i.distNote];
  const why = because === undefined ? "" : ` ${because}`;
  if (i.distClass === DIST_ROUGH) {
    const range =
      positive(i.distLoPc) && positive(i.distHiPc) && i.distHiPc > i.distLoPc
        ? ` It is probably between ${plainNumber(ly(i.distLoPc), 2)} and ${lightYears(i.distHiPc)}.`
        : "";
    return {
      id: "distance", label: "How far away", value: `about ${lightYears(i.distPc)}`, status: "rough", ...source,
      note: `Rough: it could be out by up to about a third.${range}${why}`,
    };
  }
  return {
    id: "distance", label: "How far away", value: `${plainNumber(ly(i.distPc), share !== null && share < 0.01 ? 3 : 2)} light years`, status: "measured", ...source,
    note: `Sure. ${share === null ? "Measured to within about 10%." : giveOrTake(share)}${why}`,
  };
}

function temperatureRow(i: FigureInput): FigureRow {
  if (!positive(i.teff)) return { id: "temperature", label: "Surface temperature", value: NOT_YET_KNOWN, status: "unknown", source: NO_SOURCE };
  const base = { source: shortSource(i.teffSource), ...(i.teffSource !== null && i.teffSource !== "unknown" ? { sourceFull: i.teffSource } : {}) };
  const number = `about ${plainNumber(i.teff, 3)} K`;
  if (i.tempEstimated) {
    const byColour = /colou?r/i.test(i.teffSource ?? "");
    return {
      id: "temperature", label: "Surface temperature", value: `${number}, estimated from its ${byColour ? "colour" : "spectral type"}`, status: "estimate", ...base,
      note: `Our sources have no measurement of it. This is a typical value for a star of its ${byColour ? "colour" : "type"}.`,
    };
  }
  if (base.source === "Derived from colours" || base.source === "Derived") {
    return { id: "temperature", label: "Surface temperature", value: number, status: "derived", ...base, note: "It was worked out from its colours, not measured directly." };
  }
  return { id: "temperature", label: "Surface temperature", value: number, status: "measured", ...base };
}

/** VSX types that are two stars seen as one point of light: eclipsing (E...) and stretched (ELL) pairs. */
const isClosePair = (code: string | null): boolean => code !== null && code.split(/[+|]/).some((p) => /^(?:E|EA|EB|EW|ELL)(?:[/:]|$)/.test(p));
const PAIR_NOTE = "This is a close pair, and we can only treat its light as if it came from one star. Take this as a rough idea of the brighter one.";

function widthRow(i: FigureInput): FigureRow {
  const note = isClosePair(i.vsxType) ? PAIR_NOTE : withinFactor(i.radiusFactor);
  if (!positive(i.radius)) return { id: "width", label: "Width", value: NOT_YET_KNOWN, status: "unknown", source: NO_SOURCE };
  return {
    id: "width", label: "Width", value: `about ${plainNumber(i.radius, 2)} times the Sun's width`, status: statusOf(i.radiusSource), source: shortSource(i.radiusSource),
    ...(i.radiusSource !== null ? { sourceFull: i.radiusSource } : {}), ...(note !== undefined ? { note } : {}),
  };
}

function brightnessRow(i: FigureInput): FigureRow {
  const margin = isClosePair(i.vsxType) ? "This is the light of a close pair together." : withinFactor(i.luminosityFactor);
  if (!positive(i.luminosity)) {
    return {
      id: "brightness", label: "True brightness", value: NOT_YET_KNOWN, status: "unknown", source: NO_SOURCE,
      note: "We do not have the total light it gives out yet.",
    };
  }
  return {
    id: "brightness", label: "True brightness", value: `about ${plainNumber(i.luminosity, 2)} times the Sun's light`, status: statusOf(i.luminositySource),
    source: shortSource(i.luminositySource), ...(i.luminositySource !== null ? { sourceFull: i.luminositySource } : {}), ...(margin !== undefined ? { note: margin } : {}),
  };
}

const statusOf = (label: string | null): FigureStatus => (shortSource(label).startsWith("Derived") ? "derived" : "measured");

/** Absolute magnitude: how bright the star would look from 10 parsecs, which is about 33 light years. */
function magnitudeAt33Row(i: FigureInput): FigureRow {
  const label = "How bright from 33 light years";
  // The value is worked out from the distance, so a star whose distance is unknown has none.
  if (i.distClass === DIST_UNKNOWN || i.absMag === null || !Number.isFinite(i.absMag)) {
    return { id: "magnitude-at-33", label, value: NOT_YET_KNOWN, status: "unknown", source: NO_SOURCE };
  }
  const err = positive(i.absMagErr) ? i.absMagErr : null;
  const decimals = err !== null && err < 0.05 ? 2 : 1;
  const value = err === null ? i.absMag.toFixed(decimals) : `${i.absMag.toFixed(decimals)}, give or take ${plainNumber(err, 1)}`;
  return {
    id: "magnitude-at-33", label, value, status: "derived", source: "Derived",
    sourceFull: "Derived by Star Search from the star's apparent magnitude and its distance",
    note: "On the magnitude scale, where a lower number is brighter. It lets stars be compared as if side by side.",
  };
}

/** The sample's brightness came through AT-HYG; the full catalogue's is Hipparcos's, or Gaia's for the stars that has not. */
function brightnessSource(i: FigureInput): Pick<FigureRow, "source" | "sourceFull"> {
  if (i.preview) return { source: "AT-HYG", sourceFull: "AT-HYG (the Astronomy Nexus catalogue of nearby stars)" };
  if (i.magBand !== null && /Bright Star/.test(i.magBand)) return { source: "Bright Star Catalogue" };
  if (i.magBand !== null && /census/.test(i.magBand)) return { source: "10 parsec census" };
  return i.magBand !== null && /\bG\b/.test(i.magBand) ? { source: "Gaia DR3" } : { source: "Hipparcos" };
}

function looksRow(i: FigureInput): FigureRow {
  const label = "How bright it looks";
  if (i.mag === null || !Number.isFinite(i.mag)) return { id: "looks", label, value: NOT_YET_KNOWN, status: "unknown", source: NO_SOURCE };
  const band = i.magBand === null ? "" : ` Measured in ${i.magBand === "V" || i.magBand.startsWith("V,") ? "yellow-green (V band)" : i.magBand === "VT" ? "yellow-green (Tycho VT band)" : `${i.magBand} band`} light.`;
  const eye = i.mag <= 6 ? " You can see it without a telescope, on a dark night." : "";
  return {
    id: "looks", label, value: `magnitude ${i.mag.toFixed(1)}`, status: "measured", ...brightnessSource(i),
    note: `A lower number is brighter.${band}${eye}`,
  };
}

function variableRow(i: FigureInput): FigureRow {
  const label = "Variable star type";
  if (i.vsxType === null) return { id: "variable", label, value: "not in the variable star list", status: "unknown", source: "VSX", sourceFull: VSX_FULL };
  const period = positive(i.vsxPeriodD) ? `Repeats about every ${plainNumber(i.vsxPeriodD, 2)} days.` : undefined;
  return { id: "variable", label, value: variableWords(i.vsxType), status: "measured", source: "VSX", sourceFull: VSX_FULL, ...(period !== undefined ? { note: period } : {}) };
}

function lightChangeRow(i: FigureInput): FigureRow {
  const label = "Light changes by";
  const a = i.lightChange?.amplitude;
  if (i.lightChange !== null && a === null) {
    return { id: "dims", label, value: "no steady repeat found", status: "measured", source: "Star Search", note: "We looked at one stretch of about 27 days, for repeats of up to 13 days." };
  }
  if (a === null || a === undefined || !Number.isFinite(a)) {
    return { id: "dims", label, value: "not yet measured", status: "unknown", source: "Star Search" };
  }
  return {
    id: "dims", label, value: `about ${plainNumber(a * 100, 2)}% of its usual light`, status: "measured", source: "Star Search",
    ...(i.lightChange?.illustrative === true ? { illustrative: true } : {}),
    note: "From brightest to dimmest over one repeat, measured by us from its light curve.",
  };
}

/** Where astronomers have published another time, say so beside ours: half and double have a known cause. */
function besidePublished(ours: number, published: number | null): string {
  if (!positive(published) || Math.abs(ours / published - 1) <= 0.02) return "";
  const said = ` The published time is ${plainNumber(published, 3)} days.`;
  return Math.abs((2 * ours) / published - 1) <= 0.02 ? `${said} That is twice ours: two dips that look alike were probably counted as one.` : `${said} We do not know which is right.`;
}

/** How often its light repeats, by our own measurement; no row when we found no steady repeat. */
function repeatRow(i: FigureInput): FigureRow[] {
  const days = i.lightChange?.periodD;
  if (!positive(days)) return [];
  return [
    {
      id: "repeats", label: "Its light repeats every", value: days >= 1 ? `${plainNumber(days, 3)} days` : `${plainNumber(days * 24, 3)} hours`, status: "measured", source: "Star Search",
      ...(i.lightChange?.illustrative === true ? { illustrative: true } : {}),
      note: `Measured by us from one stretch of about 27 days.${besidePublished(days, i.vsxPeriodD)}`,
    },
  ];
}

/** The panel's words for one star. */
export function describeStar(i: FigureInput): StarSummary {
  const variable = i.vsxType !== null && isVariableType(i.vsxType);
  const noun = variable ? "Variable star" : "Star";
  const first = distanceRow(i);
  const away =
    first.status === "unknown" ? "distance not known" : first.status === "rough" ? `${first.value} away (rough)` : `${first.value} away`;
  const rows = [first, temperatureRow(i), widthRow(i), brightnessRow(i), magnitudeAt33Row(i), looksRow(i), variableRow(i)];
  if (i.hasLightCurve) rows.push(...repeatRow(i), lightChangeRow(i));
  return { name: i.name, kind: `${noun}, ${away}`, rows };
}

/** What `rawData` returns: every figure as the file holds it, and every sentence of the table with its source. */
export type RawData = {
  star: string;
  catalogue: Record<string, number | string | null>;
  figures: { figure: string; value: string; note: string | null; source: string; full_source: string | null }[];
  note: string;
};

const numberOrNull = (x: number | null): number | null => (x !== null && Number.isFinite(x) ? x : null);

/** The raw data for the "Open the raw data" and "Copy as data, with sources" actions. Missing is `null`, never 0 or NaN. */
export function rawData(i: FigureInput, s: StarSummary): RawData {
  return {
    star: i.name,
    catalogue: {
      hip: i.hip, hd: i.hd, tic_id: i.tic,
      dist_pc: numberOrNull(i.distPc), dist_lo_pc: numberOrNull(i.distLoPc), dist_hi_pc: numberOrNull(i.distHiPc),
      dist_class: ["sure", "rough", "unknown"][i.distClass] ?? "unknown", dist_source: i.distSource, dist_note: i.distNote,
      teff_k: numberOrNull(i.teff), teff_source: i.teffSource, teff_is_estimate: i.tempEstimated ? 1 : 0,
      radius_rsun: numberOrNull(i.radius), radius_factor: numberOrNull(i.radiusFactor), radius_source: i.radiusSource,
      lum_lsun: numberOrNull(i.luminosity), lum_factor: numberOrNull(i.luminosityFactor), lum_source: i.luminositySource,
      abs_mag: numberOrNull(i.absMag), abs_mag_err: numberOrNull(i.absMagErr),
      vsx_type: i.vsxType, vsx_period_d: numberOrNull(i.vsxPeriodD),
      mag: numberOrNull(i.mag), mag_band: i.magBand, has_light_curve: i.hasLightCurve ? 1 : 0,
    },
    figures: s.rows.map((r) => ({
      figure: r.label, value: r.value, note: r.note ?? null, source: r.source, full_source: r.sourceFull ?? null,
    })),
    note: i.preview
      ? "This is preview data: 50 real stars, with illustrative light-change figures that Star Search's own method did not produce."
      : "Every figure is shown with its source. A figure marked not yet known is missing from the catalogue, not zero.",
  };
}

const category = (stars: Catalogue, name: "dist_source" | "dist_note" | "teff_source" | "radius_source" | "lum_source" | "vsx_type" | "mag_band", row: number): string | null =>
  stars.label(name, row);
const finite = (x: number | undefined): number | null => (x !== undefined && Number.isFinite(x) ? x : null);
const idOrNull = (x: number | undefined): number | null => (x !== undefined && Number.isFinite(x) && x > 0 ? x : null);

/**
 * Reads star `row` out of the catalogue. Needs `PANEL_COLUMNS` loaded and `text` from
 * `stars.text()`. `features` is `light_features.json`, or null when it is not loaded or not there.
 * @throws RangeError if `row` is not a row of the catalogue.
 */
export function figureInput(stars: Catalogue, row: number, text: TextColumns, features: LightFeatures | null): FigureInput {
  if (!Number.isInteger(row) || row < 0 || row >= stars.rows) throw new RangeError(`row ${String(row)} is not in the catalogue`);
  const tic = idOrNull(stars.column("tic_id")[row]);
  const f = tic !== null && features !== null ? features.byTic.get(tic) : undefined;
  const hasLightCurve = stars.column("has_light_curve")[row] === 1;
  const name = text.proper[row] || text.name[row] || "A star with no name yet";
  return {
    name,
    hip: idOrNull(stars.column("hip")[row]),
    hd: idOrNull(stars.column("hd")[row]),
    tic,
    distPc: finite(stars.column("dist_pc")[row]),
    distLoPc: finite(stars.column("dist_lo_pc")[row]),
    distHiPc: finite(stars.column("dist_hi_pc")[row]),
    distClass: stars.derived.distClass[row],
    distSource: category(stars, "dist_source", row),
    distNote: category(stars, "dist_note", row),
    teff: finite(stars.column("teff_k")[row]),
    teffSource: category(stars, "teff_source", row),
    tempEstimated: stars.column("teff_is_estimate")[row] === 1,
    radius: finite(stars.column("radius_rsun")[row]),
    radiusFactor: finite(stars.column("radius_factor")[row]),
    radiusSource: category(stars, "radius_source", row),
    luminosity: finite(stars.column("lum_lsun")[row]),
    luminosityFactor: finite(stars.column("lum_factor")[row]),
    luminositySource: category(stars, "lum_source", row),
    absMag: finite(stars.column("abs_mag")[row]),
    absMagErr: finite(stars.column("abs_mag_err")[row]),
    vsxType: category(stars, "vsx_type", row),
    vsxPeriodD: finite(stars.column("vsx_period_d")[row]),
    mag: finite(stars.column("mag")[row]),
    magBand: category(stars, "mag_band", row),
    hasLightCurve,
    lightChange: hasLightCurve && f !== undefined ? { amplitude: f.amplitude, periodD: f.periodD, illustrative: features?.illustrative === true } : null,
    preview: stars.illustrative,
  };
}
