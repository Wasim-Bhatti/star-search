// Study tier: SUPPORTING
//
// Loads the star catalogue: reads `columns.json`, fetches and checks the column files it
// names, wraps each as a typed array, derives what the map draws, and hands back one
// `Catalogue`. The names of the files to fetch come only from an index that has already
// passed its checks (`schema.ts`).
//
// Approach and trade-offs:
//   The catalogue is stored as columns, one typed array per field, not as a list of one
//   object per star. A typed array is one block of memory holding plain numbers, so the
//   checks and the derived values are tight loops over contiguous memory, the browser makes
//   no object per star for the garbage collector to track, and WebGL takes the arrays as
//   they are. A list of 11,756 objects costs a header and a pointer per star and per field
//   (measured in `e2e/F1`), and every column would be parsed from text. The cost
//   of columns is that "everything about one star" is spread over many arrays, which `column`,
//   `label` and `rowOfTic` make easy to reach. Only five columns are fetched for the first view
//   (`FIRST_VIEW`, about 0.2 MB); the others load when a panel needs them, so an unused
//   field costs no download. Text (names, spectral types, Gaia IDs) is a separate JSON file
//   fetched on demand and kept as strings. A column file is wrapped without a copy, so its
//   bytes live once, in the buffer the browser gave us.
//
// Cost, for n rows and c columns loaded: `decodeCatalogue` is O(n x c) time (one checking
// pass per column plus one derive pass) and O(1) extra space for the columns themselves
// (views, no copy); `derive` adds 29 bytes per row (`derive.ts`). Fetching is c requests in
// parallel. `text()` is O(n) in the size of the file and keeps n x 7 strings.
import { derive, classCodeTable, type Derived } from "./derive";
import {
  COLUMN_NAMES, FIRST_VIEW, MAX_INDEX_BYTES, isColumnName, parseColumnIndex, parseTextFile, viewColumn,
  type CategoryName, type ColumnArrays, type ColumnIndex, type ColumnName, type TextColumns,
} from "./schema";
import { FIXTURES_BASE, type Source } from "./source";
import { DataError } from "./types";

export type Catalogue = {
  readonly rows: number;
  /** True while the files are the 50-star fixtures: the map shows its "Illustrative" tag. */
  readonly illustrative: boolean;
  /** Distance in light years, Around-us position, colour and dot size, worked out once. */
  readonly derived: Derived;
  has(name: ColumnName): boolean;
  /** One loaded column as a typed array (a view on the fetched bytes: do not write to it). */
  column<N extends ColumnName>(name: N): ColumnArrays[N];
  /** The labels of a category column, as the file lists them. */
  categories(name: CategoryName): readonly string[];
  /** The label of one row of a category column, or null where the file has none (code 255). */
  label(name: CategoryName, row: number): string | null;
  /** Fetches and checks more columns (for example `abs_mag` when a panel opens). */
  loadColumns(names: readonly ColumnName[]): Promise<void>;
  /** Fetches `text.json` once (names, spectral types, Gaia IDs as text). */
  text(): Promise<TextColumns>;
  /** The row of a TESS Input Catalog ID (needs `tic_id` loaded), or undefined. */
  rowOfTic(tic: number): number | undefined;
};

export type ColumnChoice = "first-view" | "all" | readonly ColumnName[];

/** The most bytes one row of `text.json` can take under `schema.ts` (all seven maximums, with quotes and commas). */
const TEXT_BYTES_PER_ROW = 1500;

/**
 * Builds a catalogue from an index and the bytes of its column files, with no fetching.
 * This is the whole decode: check the index, check and wrap each column, derive.
 */
export function decodeCatalogue(
  indexJson: unknown,
  buffers: Partial<Record<ColumnName, ArrayBuffer>>,
  source: Source | null = null,
): Catalogue {
  const index = parseColumnIndex(indexJson);
  const loaded = new Map<ColumnName, ColumnArrays[ColumnName]>();
  const add = (name: string, buffer: ArrayBuffer) => {
    if (!isColumnName(name)) throw new DataError(`stars/${name}`, "column-name", "not a column we know");
    loaded.set(name, viewColumn(index, name, buffer));
  };
  for (const [name, buffer] of Object.entries(buffers)) if (buffer !== undefined) add(name, buffer);

  const need = (name: ColumnName) => {
    const c = loaded.get(name);
    if (c === undefined) throw new DataError(`stars/${name}.bin`, "required-column", "the first view needs it");
    return c;
  };
  const dist_class = need("dist_class") as Uint8Array;
  const categories = index.columns.get("dist_class")?.categories ?? [];
  const derived = derive(
    {
      glon_deg: need("glon_deg") as Float32Array,
      dist_pc: need("dist_pc") as Float32Array,
      dist_class,
      mag: need("mag") as Float32Array,
      teff_k: need("teff_k") as Float32Array,
    },
    classCodeTable(categories),
  );

  let textPromise: Promise<TextColumns> | null = null;
  let ticRows: Map<number, number> | null = null;
  const column = <N extends ColumnName>(name: N): ColumnArrays[N] => {
    const c = loaded.get(name);
    if (c === undefined) throw new DataError(`stars/${name}.bin`, "not-loaded", "this column has not been loaded; call loadColumns first");
    return c as ColumnArrays[N];
  };
  const labels = (name: CategoryName): readonly string[] => {
    const l = index.columns.get(name)?.categories;
    if (l === undefined || l === null) throw new DataError("stars/columns.json", "required-column", `${name} is not in the index`);
    return l;
  };

  return {
    rows: index.rows,
    illustrative: source !== null && source.base === FIXTURES_BASE,
    derived,
    has: (name) => loaded.has(name),
    column,
    categories: labels,
    label(name, row) {
      const code = column(name)[row];
      return code === undefined || code === 255 ? null : (labels(name)[code] ?? null);
    },
    async loadColumns(names) {
      if (source === null) throw new DataError("stars/", "no-source", "this catalogue was decoded without a source");
      const wanted = [...new Set(names)].filter((n) => !loaded.has(n));
      const entries = wanted.map((name) => {
        const entry = index.columns.get(name);
        if (entry === undefined) throw new DataError("stars/columns.json", "required-column", `${name} is not in the index`);
        return { name, entry };
      });
      const files = await Promise.all(entries.map(({ entry }) => source.bytes(`stars/${entry.file}`, entry.bytes)));
      entries.forEach(({ name }, i) => add(name, files[i]));
    },
    text() {
      if (source === null) return Promise.reject(new DataError("stars/text.json", "no-source", "this catalogue was decoded without a source"));
      textPromise ??= source
        .json("stars/text.json", index.rows * TEXT_BYTES_PER_ROW + 4096)
        .then((json) => parseTextFile(json, index));
      return textPromise;
    },
    rowOfTic(tic) {
      if (ticRows === null) {
        const t = column("tic_id");
        ticRows = new Map();
        for (let i = 0; i < t.length; i++) if (t[i] === t[i]) ticRows.set(t[i], i);
      }
      return ticRows.get(tic);
    },
  };
}

/** Fetches `stars/columns.json` and the chosen column files from `source`, then decodes them. */
export async function loadCatalogue(source: Source, columns: ColumnChoice = "first-view"): Promise<Catalogue> {
  const indexJson = await source.json("stars/columns.json", MAX_INDEX_BYTES);
  const index: ColumnIndex = parseColumnIndex(indexJson);
  const names: readonly ColumnName[] =
    columns === "first-view" ? FIRST_VIEW : columns === "all" ? COLUMN_NAMES.filter((n) => index.columns.has(n)) : columns;
  const wanted = [...new Set([...FIRST_VIEW, ...names])];
  const buffers: Partial<Record<ColumnName, ArrayBuffer>> = {};
  const files = await Promise.all(
    wanted.map((name) => {
      const entry = index.columns.get(name);
      if (entry === undefined) throw new DataError("stars/columns.json", "required-column", `${name} is not in the index`);
      return source.bytes(`stars/${entry.file}`, entry.bytes);
    }),
  );
  wanted.forEach((name, i) => (buffers[name] = files[i]));
  // The index is checked twice (here, to decide what to fetch, and inside decode): it is a
  // few kilobytes, and `decodeCatalogue` must stay safe to call on its own.
  return decodeCatalogue(indexJson, buffers, source);
}
