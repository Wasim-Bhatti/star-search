// Study tier: SUPPORTING
//
// Reads the 1.65 million galaxies and quasars that come in cubes (docs/data/sources/galaxy-cubes.md): the list of the cubes,
// what a galaxy looks like, and who gave it which number.
//
// Approach and trade-offs:
//   They are cut and packed as the stars are (startiles.ts), so fetching, picking out and pointing work for them as they stand.
//   Only the numbers for the packing differ.
//   Three files a cube, because one rarely needs all: where they are and how bright (8 bytes a galaxy) for a point on the
//   screen, how each looks (8 more) once one is near enough to be more than that, and who it is (12) for a card or a link.
//   A look that nobody measured is borrowed from a galaxy like it, and has a flag that says so. `lookOf` gives the borrowed
//   numbers to what draws, and `guessed` to what speaks.
//   A link holds the number that a survey gave, since our rows move when the files are made anew, and the way down to the cube
//   it is in, since nobody wants to fetch 572 files to find one number. The way is the place in space and not the name of a
//   file: the galaxy is in one of the cubes on that way, however the files are cut. It comes from the address, so it is only
//   ever compared with the names in our own list. Numbers have up to 20 digits and stay text.
import { DataError, type Source } from "../data";
import type { Vec3 } from "./frame";
import { NO_FACE, QUESTIONS, type Face, type Question } from "./models/faces";
import { cubeOf, parseNodes, type Node, type Packing, type TileIndex } from "./startiles";

export const CUBES: Packing = { folder: "galaxies", edge: 2 ** 36, logMin: 4, logMax: 11, brightest: -30, span: 25 };
/** The absolute magnitude of a big galaxy such as our own: a power of 1 when it is drawn as a point. */
export const UNIT = -21.5;
const FILE = `${CUBES.folder}/galaxies.json`;
const [LOOK_BYTES, WHO_BYTES, PGC_BYTES, PGC_PART] = [8, 12, 8, 8192];

export type GalaxyNode = Node & { /** The widest radius in it, in light years. */ readonly wide: number; /** Its place in the list. */ readonly place: number };
export type GalaxyIndex = {
  /** Every cube, galaxies and quasars. */ readonly nodes: readonly GalaxyNode[];
  /** The short names of the surveys. */ readonly lists: readonly string[];
  /** The first PGC number in each part of the file that finds them. */ readonly pgc: readonly number[];
  readonly credits: readonly string[];
};

export function parseGalaxies(json: unknown): GalaxyIndex {
  const bad = (what: string): never => {
    throw new DataError(FILE, "shape", what);
  };
  const j = (typeof json === "object" && json !== null ? json : bad("not an object")) as Record<string, unknown>;
  if (j.format !== "star-search-galaxies" || j.version !== 1) return bad("not a version 1 star-search-galaxies file");
  const same = (a: unknown, b: readonly number[]): boolean => Array.isArray(a) && a.length === b.length && b.every((x, i) => Math.abs(Number(a[i]) - x) < 1e-9);
  // The card unpacks by numbers that are written into its shader, so a file that was packed otherwise would be drawn wrongly.
  if (j.half_ly !== CUBES.edge / 2 || !same(j.log10_ly, [CUBES.logMin, CUBES.logMax]) || !same(j.magnitude, [CUBES.brightest, CUBES.span])) return bad("packed in another way than we read it");
  if (!Array.isArray(j.lists) || j.lists.length > 16 || !j.lists.every((l) => typeof l === "string" && /^[a-z0-9]{0,12}$/.test(l))) return bad("lists");
  const pgc = j.pgc ?? [];
  if (!Array.isArray(pgc) || pgc.length > 5000 || !pgc.every((n, i) => Number.isInteger(n) && n > (i === 0 ? 0 : pgc[i - 1]))) return bad("pgc");
  const nodes = parseNodes(j.nodes, CUBES.edge, 1, bad).map(({ more, ...node }, place) => ({ ...node, wide: more[0], place }));
  return { nodes, lists: j.lists as string[], pgc: pgc as number[], credits: Array.isArray(j.credits) ? j.credits.slice(0, 40).map((c) => String(c).slice(0, 600)) : bad("credits") };
}
export const loadGalaxies = async (source: Source): Promise<GalaxyIndex> => parseGalaxies(await source.json(FILE, 1e6));
/** The cubes of the galaxies ("r") or of the quasars ("q"), as a list that a shelf can fetch from. */
export function halfOf(index: GalaxyIndex, root: "r" | "q"): TileIndex {
  const nodes = index.nodes.filter((n) => n.key[0] === root);
  return { pack: CUBES, nodes, credits: index.credits, cuts: null, total: nodes.reduce((s, n) => s + n.count, 0) };
}

const FLAGS = { size: 1, tilt: 2, kind: 4, nearSide: 16, colour: 32, brightness: 64, distance: 128 } as const;
export const loadLook = async (source: Source, node: Node): Promise<Uint8Array> => exactly(source, node, "look", LOOK_BYTES);
export const loadWho = async (source: Source, node: Node): Promise<Uint8Array> => exactly(source, node, "who", WHO_BYTES);
async function exactly(source: Source, node: Node, what: string, bytes: number): Promise<Uint8Array> {
  const file = `${CUBES.folder}/${node.key}.${what}.bin`;
  const got = await source.bytes(file, node.count * bytes);
  if (got.byteLength !== node.count * bytes) throw new DataError(file, "truncated", `${got.byteLength} bytes for ${node.count} galaxies`);
  return new Uint8Array(got);
}

/** What the discs draw of a cube: five numbers a galaxy, as in shapes.bin. Those with a name have no size here, since they are drawn from their own list. */
export function shapesOf(look: Uint8Array, named: Iterable<number>): Int8Array {
  const out = new Int8Array((look.length / LOOK_BYTES) * 5);
  for (let i = 0; i < out.length / 5; i++) out.set(look.subarray(LOOK_BYTES * i, LOOK_BYTES * i + 5), 5 * i);
  for (const i of named) out[5 * i + 3] = 0;
  return out;
}
/**
 * Which row of the list of names a galaxy of the cubes is, or -1. Both files were made from the same places, so the two angles
 * are the same numbers, and the distances agree to a hair, though packed in different steps. `log` is how the list packs them.
 */
export function namesakes(named: Uint16Array, log: readonly [number, number]): (rows: Uint16Array, i: number) => number {
  const at = new Map<number, number[]>();
  for (let i = 0; i < named.length / 3; i++) {
    const key = named[3 * i] * 65536 + named[3 * i + 1];
    const have = at.get(key);
    if (have === undefined) at.set(key, [i]);
    else have.push(i); // sixteen stand behind another one
  }
  return (rows, i) => {
    const power = CUBES.logMin + (rows[4 * i + 2] / 65535) * (CUBES.logMax - CUBES.logMin);
    return at.get(rows[4 * i] * 65536 + rows[4 * i + 1])?.find((n) => Math.abs(log[0] + (named[3 * n + 2] / 65535) * (log[1] - log[0]) - power) < 2e-4) ?? -1;
  };
}
export type Guessed = { readonly size: boolean; readonly tilt: boolean; readonly kind: boolean; readonly colour: boolean; readonly brightness: boolean };
export type GalaxyLook = {
  /** Its axis, size and kind, as in shapes.bin: what is drawn. */ readonly shape: Int8Array;
  readonly radiusLy: number;
  /** What its photograph shows, or for one whose kind is a guess the photograph of another. */ readonly face: Face;
  /** What nobody measured, and is borrowed from a galaxy like it. */ readonly guessed: Guessed;
  /** Its distance is less sure than 3%. */ readonly rough: boolean;
};
export function lookOf(look: Uint8Array, row: number): GalaxyLook {
  const b = look.subarray(LOOK_BYTES * row, LOOK_BYTES * (row + 1));
  const has = (flag: number): boolean => (b[5] & flag) > 0;
  const said = ([["arms", b[6] & 15], ["bar", b[6] >> 4], ["bulge", b[7] & 15], ["merging", b[7] >> 4]] as readonly (readonly [Question, number])[]).filter(([q, answer]) => answer >= 1 && answer <= QUESTIONS[q].length);
  return {
    shape: new Int8Array(b.slice(0, 5).buffer), radiusLy: 100 * 10 ** (b[3] / 20),
    face: said.length === 0 && !has(FLAGS.nearSide) ? NO_FACE : { ...Object.fromEntries(said.map(([q, answer]) => [q, { answer }])), ...(has(FLAGS.nearSide) ? { nearSide: true as const } : {}) },
    guessed: { size: has(FLAGS.size), tilt: has(FLAGS.tilt), kind: has(FLAGS.kind), colour: has(FLAGS.colour), brightness: has(FLAGS.brightness) },
    rough: has(FLAGS.distance),
  };
}

export type Who = {
  /** The survey's short name and its number, as text: it can have 20 digits. "" where it has none. */ readonly list: string; readonly number: string;
  /** Who measured the distance, and how far off it may be, as a share of it; null where that is a quarter or more. */ readonly by: string; readonly off: number | null;
  /** Its row in the list of named galaxies, or null. */ readonly named: number | null;
};
export function whoOf(who: Uint8Array, row: number, lists: readonly string[]): Who {
  const v = new DataView(who.buffer, who.byteOffset + WHO_BYTES * row, WHO_BYTES);
  const [both, off, named] = [v.getUint8(8), v.getUint8(9), v.getUint16(10, true)];
  return { list: lists[both & 15] ?? "", number: v.getBigUint64(0, true).toString(), by: lists[both >> 4] ?? "", off: off === 255 ? null : off / 100, named: named === 65535 ? null : named };
}
/** Which row of a cube has this number in this survey, or -1. */
export function rowOf(who: Uint8Array, list: string, number: string, lists: readonly string[]): number {
  const [v, code, n] = [new DataView(who.buffer, who.byteOffset, who.byteLength), lists.indexOf(list), BigInt(number)];
  for (let at = 0; at < who.length; at += WHO_BYTES) if (v.getBigUint64(at, true) === n && (v.getUint8(at + 8) & 15) === code) return at / WHO_BYTES;
  return -1;
}

/**
 * The way down to a galaxy through cube after cube, deeper than any we have: "r" or "q", and then which eighth each time. It
 * goes on from the cube that has the galaxy now, since a place on a cube's edge can be packed as one a hair beyond it.
 */
export function wayTo(key: string, at: Vec3): string {
  let [way, { middle, half }] = [key, cubeOf(key, CUBES.edge)];
  while (way.length < 13) {
    const eighth = (at[0] >= middle[0] ? 1 : 0) + (at[1] >= middle[1] ? 2 : 0) + (at[2] >= middle[2] ? 4 : 0);
    way += eighth;
    ({ middle, half } = { middle: middle.map((m, i) => m + (eighth & (1 << i) ? half : -half) / 2) as unknown as Vec3, half: half / 2 });
  }
  return way;
}
/** A galaxy or quasar in the cubes. */
export type CubeRow = { readonly key: string; readonly row: number };

/** The number of a galaxy or quasar in a survey, as in a link or typed into the search. `way` leads to its cube; a PGC number needs none. */
export type Listed = { readonly list: string; readonly number: string; readonly way?: string };
/** Finds it, or null where it is not on our map. */
export async function find(source: Source, index: GalaxyIndex, { list, number, way }: Listed): Promise<CubeRow | null> {
  if (!index.lists.includes(list) || list === "" || !/^\d{1,20}$/.test(number)) return null;
  if (way === undefined) return list === "pgc" ? findPgc(source, index, Number(number)) : null;
  // The deepest first: the brightest few of all are in the big cubes.
  for (const node of index.nodes.filter((n) => way.startsWith(n.key)).reverse()) {
    const row = rowOf(await loadWho(source, node), list, number, index.lists);
    if (row >= 0) return { key: node.key, row };
  }
  return null;
}
async function findPgc(source: Source, index: GalaxyIndex, number: number): Promise<CubeRow | null> {
  const part = index.pgc.findLastIndex((first) => first <= number);
  if (part < 0) return null;
  const file = `${CUBES.folder}/pgc/${part}.bin`;
  const got = await source.bytes(file, PGC_PART * PGC_BYTES);
  if (got.byteLength % PGC_BYTES !== 0) throw new DataError(file, "truncated", `${got.byteLength} bytes`);
  const v = new DataView(got);
  let [low, high] = [0, got.byteLength / PGC_BYTES];
  while (low < high) {
    const mid = (low + high) >> 1;
    if (v.getUint32(PGC_BYTES * mid, true) < number) low = mid + 1;
    else high = mid;
  }
  if (PGC_BYTES * low >= got.byteLength || v.getUint32(PGC_BYTES * low, true) !== number) return null;
  const node = index.nodes[v.getUint16(PGC_BYTES * low + 4, true)];
  const row = v.getUint16(PGC_BYTES * low + 6, true);
  return node === undefined || row >= node.count ? null : { key: node.key, row };
}
