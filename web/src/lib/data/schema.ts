// Study tier: SUPPORTING
//
// What the star files must look like before anything else may use them: the table of
// expected columns, and the checks on `columns.json`, on each column file and on
// `text.json`. A file that fails raises a `DataError` that names the file and the rule.
//
// Approach and trade-offs:
//   The files are fetched over the network, so they are input, and input is untrusted
//   even when we made it. Every check is a few explicit lines (no schema library: the
//   rules are short, the bundle budget is tight, and a library's error messages would not
//   name our rules). The checks are strict on purpose: an unknown column name, a wrong
//   type, a byte length that does not match the row count, an infinite number, a NaN where
//   NaN is not allowed, or a category code with no label all refuse the whole file, because
//   a map that draws wrong stars is worse than a map that says "not today". The cost of
//   that strictness is that a new column in the data needs a line here first (and a bump of
//   the format version in `docs/data/MAP_DATA.md`). Numeric ranges are physical sanity
//   bounds (a magnitude of 1e30 is a fault), not astronomy: they are wide on purpose.
//   Category codes are not fixed by the format (the writer sorts the labels it finds), so
//   they are only ever read through the `categories` list in `columns.json`.
//
// Cost: `parseColumnIndex` is O(columns). Viewing a column is O(1) (a typed-array view, no
// copy). Checking a column is one pass, O(rows) time and O(1) extra space. Checking
// `text.json` is one pass over rows x text columns.
import { DataError, DIST_LABELS } from "./types";

/** Most rows any star file may declare: AT-HYG has about 2.5 million stars. */
export const MAX_ROWS = 5_000_000;
/** Largest `columns.json` the loader will read, in bytes. */
export const MAX_INDEX_BYTES = 64 * 1024;

const STARS = "stars/";

type Range = { min: number; max: number; minOpen?: true; nan?: false };
type F32 = { kind: "f32" } & Range;
type F64 = { kind: "f64" } & Range & { integer: true };
type U32 = { kind: "u32" };
type Bool = { kind: "bool" };
type Cat = { kind: "cat"; nullable?: false };

const u32: U32 = { kind: "u32" };
const bool: Bool = { kind: "bool" };
const cat: Cat = { kind: "cat" };
const f32 = (min: number, max: number, o: { minOpen?: true; nan?: false } = {}): F32 => ({
  kind: "f32",
  min,
  max,
  ...o,
});

/**
 * The expected columns, their types and their physical sanity bounds. Missing values are
 * NaN in float columns, 0 in the id columns and 255 in categories (`MAP_DATA.md`, "How a
 * null is written"); `nan: false` marks the columns that every star must have.
 */
const COLUMNS = {
  star_id: u32,
  hip: u32,
  hd: u32,
  tic_id: { kind: "f64", min: 1, max: Number.MAX_SAFE_INTEGER, integer: true } as F64,
  ra_deg: f32(0, 360, { nan: false }),
  dec_deg: f32(-90, 90, { nan: false }),
  glon_deg: f32(0, 360, { nan: false }),
  glat_deg: f32(-90, 90, { nan: false }),
  dist_pc: f32(0, 1e6, { minOpen: true }),
  dist_lo_pc: f32(0, 1e6, { minOpen: true }),
  dist_hi_pc: f32(0, 1e7, { minOpen: true }),
  plx_mas: f32(-1e4, 1e4),
  plx_err_mas: f32(0, 1e4),
  plx_err_used_mas: f32(0, 1e5),
  plx_over_err: f32(-1e9, 1e9),
  mag: f32(-30, 40, { nan: false }),
  abs_mag: f32(-50, 80),
  abs_mag_err: f32(0, 100),
  colour_index: f32(-5, 15),
  teff_k: f32(0, 1e6, { minOpen: true }),
  radius_rsun: f32(0, 1e6, { minOpen: true }),
  radius_factor: f32(1, 1e3),
  lum_lsun: f32(0, 1e12),
  lum_factor: f32(1, 1e4),
  pm_ra_mas_yr: f32(-1e6, 1e6),
  pm_dec_mas_yr: f32(-1e6, 1e6),
  rv_km_s: f32(-3e5, 3e5),
  vsx_period_d: f32(0, 1e7, { minOpen: true }),
  near: bool,
  naked_eye: bool,
  teff_is_estimate: bool,
  has_light_curve: bool,
  dist_class: cat,
  dist_source: cat,
  dist_note: cat,
  teff_source: cat,
  mag_band: cat,
  colour_system: cat,
  radius_source: cat,
  lum_source: cat,
  vsx_type: cat,
} as const;

export type ColumnName = keyof typeof COLUMNS;
type Kind = (typeof COLUMNS)[ColumnName]["kind"];
type ArrayOf<K extends Kind> = {
  u32: Uint32Array;
  f32: Float32Array;
  f64: Float64Array;
  bool: Uint8Array;
  cat: Uint8Array;
}[K];
/** The typed array that holds each column. */
export type ColumnArrays = { [N in ColumnName]: ArrayOf<(typeof COLUMNS)[N]["kind"]> };
export type CategoryName = {
  [N in ColumnName]: (typeof COLUMNS)[N]["kind"] extends "cat" ? N : never;
}[ColumnName];

const ITEM_BYTES: Record<Kind, number> = { u32: 4, f32: 4, f64: 8, bool: 1, cat: 1 };
const DTYPES: Record<Kind, string> = { u32: "<u4", f32: "<f4", f64: "<f8", bool: "u1", cat: "u1" };
const CATEGORY_NULL = 255;

/** The five columns the first view needs (`MAP_DATA.md`: 199,852 bytes for 11,756 rows). */
export const FIRST_VIEW: readonly ColumnName[] = ["glon_deg", "dist_pc", "dist_class", "mag", "teff_k"];

export const COLUMN_NAMES = Object.keys(COLUMNS) as ColumnName[];
export function isColumnName(name: string): name is ColumnName {
  return Object.hasOwn(COLUMNS, name);
}
export function kindOf(name: ColumnName): Kind {
  return COLUMNS[name].kind;
}

// ---- text columns ----------------------------------------------------------------------

type TextSpec = { maxLength: number; pattern?: RegExp };
/**
 * The text columns. `gaia_dr3` is digits only and stays a string from the file to the
 * screen: a 19-digit Gaia ID does not fit in a JavaScript number (15 to 16 digits).
 */
const TEXT: Record<string, TextSpec> = {
  name: { maxLength: 120 },
  proper: { maxLength: 120 },
  spect: { maxLength: 60 },
  tyc: { maxLength: 20, pattern: /^(?:\d{1,5}-\d{1,5}-\d)?$/ },
  gaia_dr3: { maxLength: 19, pattern: /^(?:\d{1,19})?$/ },
  vsx_name: { maxLength: 80 },
  tess_sectors: { maxLength: 1000, pattern: /^(?:\d{1,3}(?:;\d{1,3})*)?$/ },
};
export type TextName = "name" | "proper" | "spect" | "tyc" | "gaia_dr3" | "vsx_name" | "tess_sectors";
export type TextColumns = { readonly [N in TextName]: readonly string[] };
const TEXT_NAMES = Object.keys(TEXT) as TextName[];
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;

// ---- the index -------------------------------------------------------------------------

export type ColumnEntry = {
  /** The file name, always `<name>.bin`. */
  readonly file: string;
  /** Exact byte length of the file: rows x bytes per value. */
  readonly bytes: number;
  /** The labels of a category column, in code order; null for every other kind. */
  readonly categories: readonly string[] | null;
};
export type ColumnIndex = {
  readonly rows: number;
  readonly columns: ReadonlyMap<ColumnName, ColumnEntry>;
  /** True for the 50-star sample: the page then says "Illustrative". */
  readonly sample: boolean;
  /** Text columns `text.json` holds, or null when the index lists no text file. */
  readonly text: readonly TextName[] | null;
};

const isRecord = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);

const INDEX_FILE = `${STARS}columns.json`;
/** The files are little-endian and a typed array reads the machine's own order, so a big-endian machine would read wrong numbers. */
const LITTLE_ENDIAN = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
const fail = (file: string, rule: string, detail: string): never => {
  throw new DataError(file, rule, detail);
};
const show = (x: unknown): string => {
  const s = typeof x === "string" ? JSON.stringify(x) : String(x);
  return s.length > 60 ? `${s.slice(0, 57)}...` : s;
};

/** Checks `columns.json` and returns what the loader may fetch. */
export function parseColumnIndex(json: unknown): ColumnIndex {
  const f = INDEX_FILE;
  if (!isRecord(json)) return fail(f, "type", "the file is not a JSON object");
  if (json.format !== "star-search-columns") return fail(f, "format", `format is ${show(json.format)}`);
  if (json.version !== 1) return fail(f, "version", `version is ${show(json.version)}, expected 1`);
  if (json.byte_order !== "little") return fail(f, "byte-order", `byte_order is ${show(json.byte_order)}`);
  if (!LITTLE_ENDIAN) return fail(f, "byte-order", "this device reads numbers in the other byte order");
  const rows = json.rows;
  if (typeof rows !== "number" || !Number.isSafeInteger(rows) || rows < 1 || rows > MAX_ROWS)
    return fail(f, "rows", `rows is ${show(rows)}, expected a whole number from 1 to ${MAX_ROWS}`);
  if (!Array.isArray(json.columns) || json.columns.length > COLUMN_NAMES.length)
    return fail(f, "columns", `columns must be a list of at most ${COLUMN_NAMES.length} entries`);

  const columns = new Map<ColumnName, ColumnEntry>();
  for (const e of json.columns as unknown[]) {
    if (!isRecord(e)) return fail(f, "column-entry", "a column entry is not an object");
    const name = e.name;
    if (typeof name !== "string" || !isColumnName(name))
      return fail(f, "column-name", `unexpected column name ${show(name)}`);
    if (columns.has(name)) return fail(f, "column-duplicate", `column ${name} is listed twice`);
    const kind = COLUMNS[name].kind;
    if (e.file !== `${name}.bin`) return fail(f, "file-name", `${name}: file is ${show(e.file)}, expected ${name}.bin`);
    if (e.dtype !== DTYPES[kind]) return fail(f, "dtype", `${name}: dtype is ${show(e.dtype)}, expected ${DTYPES[kind]}`);
    const expected = rows * ITEM_BYTES[kind];
    if (e.bytes !== expected)
      return fail(f, "bytes", `${name}: bytes is ${show(e.bytes)}, expected ${expected} (${rows} rows)`);
    let categories: string[] | null = null;
    if (kind === "cat") {
      const c = e.categories;
      if (!Array.isArray(c) || c.length < 1 || c.length >= CATEGORY_NULL)
        return fail(f, "categories", `${name}: categories must be a list of 1 to ${CATEGORY_NULL - 1} labels`);
      for (const label of c as unknown[]) {
        if (typeof label !== "string" || label.length > 200 || CONTROL.test(label))
          return fail(f, "categories", `${name}: bad label ${show(label)}`);
        if (name === "dist_class" && !(DIST_LABELS as readonly string[]).includes(label))
          return fail(f, "categories", `dist_class: unexpected label ${show(label)}`);
      }
      if (new Set(c as string[]).size !== c.length)
        return fail(f, "categories", `${name}: the same label appears twice`);
      categories = c as string[];
    } else if (e.categories !== undefined) {
      return fail(f, "categories", `${name}: only category columns have categories`);
    }
    columns.set(name, { file: e.file, bytes: expected, categories });
  }
  for (const name of FIRST_VIEW)
    if (!columns.has(name)) return fail(f, "required-column", `the first view needs column ${name}`);

  let text: TextName[] | null = null;
  if (json.text !== undefined) {
    const t = json.text;
    if (!isRecord(t) || t.file !== "text.json" || t.null !== "" || !Array.isArray(t.columns))
      return fail(f, "text-index", "text must be {file: text.json, columns: [...], null: \"\"}");
    const names = t.columns as unknown[];
    if (names.length > TEXT_NAMES.length) return fail(f, "text-index", "too many text columns");
    for (const n of names)
      if (typeof n !== "string" || !Object.hasOwn(TEXT, n)) return fail(f, "text-index", `unexpected text column ${show(n)}`);
    if (new Set(names).size !== names.length) return fail(f, "text-index", "a text column is listed twice");
    text = names as TextName[];
  }
  if (json.sample !== undefined && typeof json.sample !== "boolean") return fail(f, "type", "sample must be true or false");
  return { rows, columns, text, sample: json.sample === true };
}

// ---- one column file -------------------------------------------------------------------

/**
 * Checks the byte length of a column file and its values, and returns a typed-array view
 * on the buffer (no copy). The byte length is checked before the view is made, because
 * `new Float32Array` on a wrong length would throw, or worse, read the wrong rows.
 */
export function viewColumn<N extends ColumnName>(index: ColumnIndex, name: N, buffer: ArrayBuffer): ColumnArrays[N] {
  const entry = index.columns.get(name);
  const file = `${STARS}${name}.bin`;
  if (entry === undefined) return fail(file, "required-column", `${name} is not in columns.json`);
  if (buffer.byteLength < entry.bytes)
    return fail(file, "truncated", `${buffer.byteLength} bytes, expected ${entry.bytes} (${index.rows} rows)`);
  if (buffer.byteLength > entry.bytes)
    return fail(file, "oversized", `${buffer.byteLength} bytes, expected ${entry.bytes} (${index.rows} rows)`);
  const spec: (typeof COLUMNS)[ColumnName] = COLUMNS[name];
  const rows = index.rows;
  switch (spec.kind) {
    case "f32":
      return checkFloats(file, new Float32Array(buffer, 0, rows), spec) as ColumnArrays[N];
    case "f64":
      return checkTicIds(file, new Float64Array(buffer, 0, rows), spec) as ColumnArrays[N];
    case "u32":
      return new Uint32Array(buffer, 0, rows) as ColumnArrays[N];
    case "bool": {
      const a = new Uint8Array(buffer, 0, rows);
      for (let i = 0; i < rows; i++)
        if (a[i] > 1) return fail(file, "bool", `row ${i} holds ${a[i]}, expected 0 or 1`);
      return a as ColumnArrays[N];
    }
    case "cat": {
      const a = new Uint8Array(buffer, 0, rows);
      const labels = (entry.categories ?? []).length;
      for (let i = 0; i < rows; i++) {
        const c = a[i];
        if (c >= labels && c !== CATEGORY_NULL)
          return fail(file, "category-code", `row ${i} holds code ${c}, but there are ${labels} labels`);
        if (c === CATEGORY_NULL && name === "dist_class")
          return fail(file, "category-code", `row ${i} has no distance class`);
      }
      return a as ColumnArrays[N];
    }
  }
}

// One function per element type, and one loop per bound style, so each loop sees only one
// kind of typed array and one comparison: the browser compiles such a loop to tight code
// much sooner than a loop that handles several cases (measured: `e2e/F1`).
function checkFloats(file: string, a: Float32Array, spec: F32): Float32Array {
  const { min, max } = spec;
  const nanOk = spec.nan !== false;
  const n = a.length;
  // The common case is one test per value: inside the bounds. A NaN fails that test (it
  // compares false with everything) and so does an infinity (outside any finite bound), so
  // the careful classification runs only for the rare value that needs it.
  if (spec.minOpen === true) {
    for (let i = 0; i < n; i++) {
      const v = a[i];
      if (v > min && v <= max) continue;
      if (v !== v && nanOk) continue;
      return floatFault(file, i, v, spec);
    }
  } else {
    for (let i = 0; i < n; i++) {
      const v = a[i];
      if (v >= min && v <= max) continue;
      if (v !== v && nanOk) continue;
      return floatFault(file, i, v, spec);
    }
  }
  return a;
}

/** The TIC ID column: 64-bit floats that must be NaN (none) or a whole number from 1 to 2^53 - 1. */
function checkTicIds(file: string, a: Float64Array, spec: F64): Float64Array {
  for (let i = 0; i < a.length; i++) {
    const v = a[i];
    if (v >= spec.min && v <= spec.max && v % 1 === 0) continue;
    if (v !== v) continue;
    if (v === Infinity || v === -Infinity) return fail(file, "finite", `row ${i} is infinite`);
    if (v >= spec.min && v <= spec.max) return fail(file, "integer", `row ${i} holds ${v}, expected a whole number`);
    return fail(file, "range", `row ${i} holds ${v}, outside [${spec.min}, ${spec.max}]`);
  }
  return a;
}

/** Says what is wrong with one value that failed the bounds test. */
function floatFault(file: string, row: number, v: number, spec: F32): never {
  if (v !== v) return fail(file, "finite", `row ${row} is NaN, but every star must have this value`);
  if (v === Infinity || v === -Infinity) return fail(file, "finite", `row ${row} is infinite`);
  const open = spec.minOpen === true;
  return fail(file, "range", `row ${row} holds ${v}, outside ${open ? "(" : "["}${spec.min}, ${spec.max}]`);
}

// ---- text.json -------------------------------------------------------------------------

/**
 * Checks `text.json`. Every value must be a string, never a number: by the time a number
 * has been read from JSON a 19-digit Gaia ID has already been rounded, so a numeric
 * `gaia_dr3` is refused rather than repaired.
 */
export function parseTextFile(json: unknown, index: ColumnIndex): TextColumns {
  const file = `${STARS}text.json`;
  if (index.text === null) return fail(file, "text-index", "columns.json lists no text file");
  if (!isRecord(json)) return fail(file, "type", "the file is not a JSON object");
  for (const key of Object.keys(json))
    if (!index.text.includes(key as TextName)) return fail(file, "column-name", `unexpected text column ${show(key)}`);
  const out: Partial<Record<TextName, readonly string[]>> = {};
  for (const name of index.text) {
    const spec = TEXT[name];
    const values = json[name];
    if (!Array.isArray(values)) return fail(file, "type", `${name} is missing or is not a list`);
    if (values.length !== index.rows)
      return fail(file, "length", `${name} has ${values.length} values, expected ${index.rows}`);
    for (let i = 0; i < values.length; i++) {
      const s: unknown = values[i];
      if (typeof s !== "string") return fail(file, "type", `${name}[${i}] is ${show(s)}, not a string`);
      if (s.length > spec.maxLength) return fail(file, "length", `${name}[${i}] is ${s.length} characters long`);
      if (spec.pattern !== undefined && !spec.pattern.test(s))
        return fail(file, "id-text", `${name}[${i}] is ${show(s)}, which does not look like a ${name}`);
      if (CONTROL.test(s)) return fail(file, "control-character", `${name}[${i}] holds a control character`);
    }
    out[name] = values as string[];
  }
  return out as TextColumns;
}
