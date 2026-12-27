// Study tier: PLUMBING
//
// Reads the files behind the 3D view: `space.json` and one small binary file per layer, built
// by `python -m starsearch.mapdata.space`, whose docstring says what each layer is. As with
// every other file, all of it is checked at the door and a wrong one is refused by name.
import { DataError, type Source } from "../data";
import { length, minus, place, type Vec3 } from "./frame";
import { FACE_BYTES } from "./models/faces";
import { FEEDING_FILE, MEASURED_FILE, NOTHING_MEASURED, parseFeeding, parseMeasured, type Measured } from "./models/measured";

export const SPACE_BASE = "/data/space/";
export const SPACE_LAYERS = ["hot", "clusters", "globulars", "galaxies"] as const;
export type SpaceLayer = (typeof SPACE_LAYERS)[number];
export type Place3 = { readonly name: string; readonly what: string; readonly source: string; readonly at: Vec3; readonly ly: number };
export type Figure = { readonly name: string; readonly runs: readonly (readonly number[])[] };
export type SpaceIndex = {
  readonly logMin: number;
  readonly logMax: number;
  readonly oldestLightLy: number;
  readonly counts: ReadonlyMap<SpaceLayer, number>;
  readonly landmarks: readonly Place3[];
  readonly figures: readonly Figure[];
  readonly credits: readonly string[];
};

const FILE = "space.json";
const BYTES_EACH = 6;
const SHAPE_BYTES = 5;
const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const fail = (rule: string, detail: string, file = FILE): never => {
  throw new DataError(file, rule, detail);
};
const real = (v: unknown, what: string, min: number, max: number): number =>
  typeof v === "number" && v >= min && v <= max ? v : fail("range", `${what} must be a number from ${min} to ${max}`);
const text = (v: unknown, what: string, max: number): string =>
  typeof v === "string" && v.length > 0 && v.length <= max ? v : fail("type", `${what} must be short text`);
const list = (v: unknown, what: string, max: number): unknown[] =>
  Array.isArray(v) && v.length <= max ? v : fail("type", `${what} must be a list of at most ${max}`);

export function parseSpaceIndex(json: unknown): SpaceIndex {
  if (!isRecord(json) || json.format !== "star-search-space" || json.version !== 1) return fail("format", "not a version 1 star-search-space file");
  const counts = new Map<SpaceLayer, number>();
  for (const e of list(json.layers, "layers", SPACE_LAYERS.length)) {
    if (!isRecord(e)) return fail("type", "a layer is not an object");
    const id = SPACE_LAYERS.find((k) => k === e.id) ?? fail("layer", "unknown layer");
    const count = real(e.count, `${id} count`, 1, 2_000_000);
    if (!Number.isInteger(count) || e.bytes !== count * BYTES_EACH || counts.has(id)) return fail("bytes", `${id}: the size is wrong or it is listed twice`);
    counts.set(id, count);
  }
  return {
    logMin: real(json.log10_min_ly, "log10_min_ly", 0, 12),
    logMax: real(json.log10_max_ly, "log10_max_ly", 1, 13),
    oldestLightLy: real(json.oldest_light_ly, "oldest_light_ly", 1e10, 1e11),
    counts,
    landmarks: list(json.landmarks, "landmarks", 200).map((m) => {
      if (!isRecord(m)) return fail("type", "a landmark is not an object");
      const ly = real(m.ly, "a landmark's distance", 1, 1e12);
      return {
        name: text(m.name, "a landmark's name", 60),
        what: text(m.what, "a landmark's description", 120),
        source: text(m.source, "a landmark's source", 80),
        at: place(real(m.l, "longitude", 0, 360), real(m.b, "latitude", -90, 90), ly),
        ly,
      };
    }),
    figures: list(json.constellations, "constellations", 120).map((c) => {
      if (!isRecord(c)) return fail("type", "a constellation is not an object");
      const runs = list(c.runs, "runs", 40).map((r) => list(r, "a run", 80).map((id) => real(id, "a star number", 1, 1e8)));
      return { name: text(c.name, "a constellation's name", 40), runs };
    }),
    credits: list(json.credits, "credits", 60).map((c) => text(c, "a credit", 600)),
  };
}

export type Space = {
  /** Its landmarks end with the black holes beside a star, in the order of `measured.near`: first those that sleep, then those that feed. */
  readonly index: SpaceIndex;
  readonly measured: Measured;
  /** A layer as it is in the file: three 16-bit numbers per object. */
  layer(id: SpaceLayer): Promise<Uint16Array>;
  /** Per named galaxy: which way its axis points, its size and its type (see `shapes` in space.py). */
  shapes(): Promise<Int8Array>;
  /** Per named galaxy: what its photograph shows (models/faces.ts). */
  faces(): Promise<Uint8Array>;
  /** One object's place in light years. */
  placeOf(rows: Uint16Array, i: number): Vec3;
  /** The object that stands within 0.2% of the distance of `at` from that place, the nearest one; -1 when there is none. */
  rowAt(rows: Uint16Array, at: Vec3): number;
};

export async function loadSpace(source: Source): Promise<Space> {
  const [listed, known, feeding] = await Promise.all([
    source.json(FILE, 256 * 1024).then(parseSpaceIndex),
    // why no error: these numbers make the models truer, and the page is whole without them.
    source.json(MEASURED_FILE, 256 * 1024).then(parseMeasured).catch((e: unknown) => (console.warn(e), NOTHING_MEASURED)),
    source.json(FEEDING_FILE, 256 * 1024).then(parseFeeding).catch((e: unknown) => (console.warn(e), [])),
  ]);
  // An address such as #mark-47 counts from the front, so without the first list the second would answer to the wrong numbers.
  const measured = known.near.length === 0 ? known : { ...known, near: [...known.near, ...feeding] };
  const index = { ...listed, landmarks: [...listed.landmarks, ...measured.near.map((s) => ({ name: s.name, what: s.feeds === null ? "a sleeping black hole with a star going round it" : "a black hole that pulls gas from a star", source: s.feeds?.placed ?? "Gaia DR4", at: s.at, ly: s.ly }))] };
  const asked = new Map<string, Promise<ArrayBuffer>>();
  const bytes = (file: string, size: number): Promise<ArrayBuffer> => {
    let p = asked.get(file);
    if (p === undefined) {
      p = source.bytes(file, size).then((b) => (b.byteLength === size ? b : fail("truncated", `${b.byteLength} bytes, expected ${size}`, file)));
      p.catch(() => asked.delete(file)); // a failed load can be tried again
      asked.set(file, p);
    }
    return p;
  };
  const count = (id: SpaceLayer): number => index.counts.get(id) ?? fail("layer", `${id} is not in the file`);
  const placeOf = (rows: Uint16Array, i: number): Vec3 =>
    place(((rows[3 * i] + 0.5) / 65536) * 360, (rows[3 * i + 1] / 65535) * 180 - 90, 10 ** (index.logMin + (rows[3 * i + 2] / 65535) * (index.logMax - index.logMin)));
  return {
    index,
    measured,
    layer: (id) => bytes(`${id}.bin`, count(id) * BYTES_EACH).then((b) => new Uint16Array(b)),
    shapes: () => bytes("shapes.bin", count("galaxies") * SHAPE_BYTES).then((b) => new Int8Array(b)),
    faces: () => bytes("faces.bin", count("galaxies") * FACE_BYTES).then((b) => new Uint8Array(b)),
    placeOf,
    rowAt: (rows, at) => {
      const ly = length(at);
      // What is that near also is about as far from us, and the distance stands in the file as one number. So only a few of 61,000 need their place worked out.
      const steps = 65535 / (index.logMax - index.logMin);
      const middle = (Math.log10(ly) - index.logMin) * steps;
      let [gap, found] = [ly * 2e-3, -1];
      for (let i = 0; 3 * i < rows.length; i++) {
        if (Math.abs(rows[3 * i + 2] - middle) > 1e-3 * steps) continue;
        const d = length(minus(placeOf(rows, i), at));
        if (d < gap) [gap, found] = [d, i];
      }
      return found;
    },
  };
}
