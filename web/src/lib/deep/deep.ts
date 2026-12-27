// Study tier: PLUMBING
//
// Reads the outer universe: `deep.json` (the layers, the landmarks, the credits), one small
// binary file per layer, and `names.json`. Built by `python -m starsearch.mapdata.deep`,
// whose docstring says what each layer is and what "distance" means out there.
//
// Each object is two 16-bit numbers, its angle and the logarithm of its distance, so a layer
// goes to the graphics card exactly as it was fetched. As with the star files, everything is
// checked at the door and a file that is the wrong shape is refused by name.
import { DataError, type Source } from "../data";

export const DEEP_BASE = "/data/deep/";
export const LAYER_IDS = ["clusters", "globulars", "galaxies", "web", "web_far", "quasars"] as const;
export type LayerId = (typeof LAYER_IDS)[number];
/** The layers whose objects have names, so a visitor can choose one. */
export const NAMED_LAYERS = ["clusters", "globulars", "galaxies"] as const;
export type NamedLayer = (typeof NAMED_LAYERS)[number];

export type Landmark = { readonly name: string; readonly what: string; readonly glonDeg: number; readonly ly: number; readonly source: string };
export type DeepLayer = { readonly id: LayerId; readonly file: string; readonly count: number; readonly bytes: number; /** From each of these rows on, up to the next, they come from another list. */ readonly added: readonly { readonly from: number; readonly source: string }[] };

/** The list that brought a row, where it is not the layer's first. */
export const broughtBy = (layer: DeepLayer | undefined, row: number): string | null => layer?.added.findLast((a) => row >= a.from)?.source ?? null;
export type DeepIndex = {
  readonly logMin: number;
  readonly logMax: number;
  readonly oldestLightLy: number;
  readonly layers: ReadonlyMap<LayerId, DeepLayer>;
  readonly landmarks: readonly Landmark[];
  readonly credits: readonly string[];
};
export type DeepNames = { readonly [K in NamedLayer]: readonly string[] };

const FILE = "deep.json";
const MAX_OBJECTS = 2_000_000;
const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const fail = (rule: string, detail: string, file = FILE): never => {
  throw new DataError(file, rule, detail);
};
const real = (v: unknown, what: string, min: number, max: number): number =>
  typeof v === "number" && v >= min && v <= max ? v : fail("range", `${what} must be a number from ${min} to ${max}`);
const text = (v: unknown, what: string, max = 600): string =>
  typeof v === "string" && v.length > 0 && v.length <= max ? v : fail("type", `${what} must be text`);
const list = (v: unknown, what: string, max: number): unknown[] =>
  Array.isArray(v) && v.length <= max ? v : fail("type", `${what} must be a list of at most ${max}`);

export function parseDeepIndex(json: unknown): DeepIndex {
  if (!isRecord(json)) return fail("type", "the file is not a JSON object");
  if (json.format !== "star-search-deep" || json.version !== 1) return fail("format", "not a version 1 star-search-deep file");
  const layers = new Map<LayerId, DeepLayer>();
  for (const e of list(json.layers, "layers", LAYER_IDS.length)) {
    if (!isRecord(e)) return fail("type", "a layer is not an object");
    const id = LAYER_IDS.find((k) => k === e.id) ?? fail("layer", "unknown layer");
    if (layers.has(id)) return fail("duplicate", `${id} is listed twice`);
    const count = real(e.count, `${id} count`, 1, MAX_OBJECTS);
    if (!Number.isInteger(count) || e.bytes !== count * 4 || e.file !== `${id}.bin`) return fail("bytes", `${id}: the size or the file name is wrong`);
    const added = list(e.added ?? [], `${id} added`, 9).map((a) => (isRecord(a) ? { from: real(a.from, `${id} added`, 0, count), source: text(a.source, `${id} source`, 120) } : fail("type", `${id} added is not an object`)));
    if (added.some((a, i) => i > 0 && a.from < added[i - 1].from)) return fail("order", `${id}: the lists added are not in order`);
    layers.set(id, { id, file: `${id}.bin`, count, bytes: count * 4, added });
  }
  const landmarks = list(json.landmarks, "landmarks", 200).map((m) => {
    if (!isRecord(m)) return fail("type", "a landmark is not an object");
    return {
      name: text(m.name, "a landmark's name", 60),
      what: text(m.what, "a landmark's description", 120),
      glonDeg: real(m.l, "a landmark's direction", 0, 360),
      ly: real(m.ly, "a landmark's distance", 1, 1e12),
      source: text(m.source, "a landmark's source", 80),
    };
  });
  return {
    logMin: real(json.log10_min_ly, "log10_min_ly", 0, 12),
    logMax: real(json.log10_max_ly, "log10_max_ly", 1, 13),
    oldestLightLy: real(json.oldest_light_ly, "oldest_light_ly", 1e10, 1e11),
    layers,
    landmarks,
    credits: list(json.credits, "credits", 40).map((c) => text(c, "a credit")),
  };
}

export function parseDeepNames(json: unknown, index: DeepIndex): DeepNames {
  const file = "names.json";
  if (!isRecord(json)) return fail("type", "the file is not a JSON object", file);
  const out: Partial<Record<NamedLayer, readonly string[]>> = {};
  for (const id of NAMED_LAYERS) {
    const names = json[id];
    if (!Array.isArray(names) || names.length !== index.layers.get(id)?.count || !names.every((n) => typeof n === "string" && n.length <= 80))
      return fail("length", `${id}: one short name per object is needed`, file);
    out[id] = names as string[];
  }
  return out as DeepNames;
}

const RAD = Math.PI / 180;
/** A place on the map in light years (x right, y down), by the same rule as the stars. */
export function deepPlace(glonDeg: number, ly: number): { x: number; y: number } {
  return { x: 0 - Math.sin(glonDeg * RAD) * ly, y: 0 - Math.cos(glonDeg * RAD) * ly };
}

/** Undoes the packing for one object: its direction in degrees and its distance in light years. */
export function unpack(index: DeepIndex, pairs: Uint16Array, i: number): { glonDeg: number; ly: number } {
  return {
    glonDeg: ((pairs[2 * i] + 0.5) / 65536) * 360,
    ly: 10 ** (index.logMin + (pairs[2 * i + 1] / 65535) * (index.logMax - index.logMin)),
  };
}

/** The same packing the files use, for places we draw ourselves (the landmarks' dots). */
export function pack(index: DeepIndex, places: readonly { glonDeg: number; ly: number }[]): Uint16Array {
  const out = new Uint16Array(places.length * 2);
  places.forEach((p, i) => {
    out[2 * i] = Math.floor((p.glonDeg / 360) * 65536) % 65536;
    out[2 * i + 1] = Math.round(((Math.log10(p.ly) - index.logMin) / (index.logMax - index.logMin)) * 65535);
  });
  return out;
}

export type DeepSky = {
  readonly index: DeepIndex;
  /** A layer's packed pairs, or null until `load` has brought it. */
  get(id: LayerId): Uint16Array | null;
  load(id: LayerId): Promise<Uint16Array>;
  names(): Promise<DeepNames>;
};

export async function loadDeepSky(source: Source): Promise<DeepSky> {
  const index = parseDeepIndex(await source.json(FILE, 256 * 1024));
  const ready = new Map<LayerId, Uint16Array>();
  const loading = new Map<LayerId, Promise<Uint16Array>>();
  let names: Promise<DeepNames> | null = null;
  return {
    index,
    get: (id) => ready.get(id) ?? null,
    load(id) {
      let p = loading.get(id);
      if (p === undefined) {
        const layer = index.layers.get(id);
        if (layer === undefined) return Promise.reject(new DataError(FILE, "layer", `${id} is not in the file`));
        p = source.bytes(layer.file, layer.bytes).then((buffer) => {
          if (buffer.byteLength !== layer.bytes) return fail("truncated", `${buffer.byteLength} bytes, expected ${layer.bytes}`, layer.file);
          const pairs = new Uint16Array(buffer);
          ready.set(id, pairs);
          return pairs;
        });
        p.catch(() => loading.delete(id)); // a failed load can be tried again
        loading.set(id, p);
      }
      return p;
    },
    names() {
      if (names === null) {
        names = source.json("names.json", 4 * 1024 * 1024).then((j) => parseDeepNames(j, index));
        names.catch(() => (names = null)); // as above: ask again next time
      }
      return names;
    },
  };
}
