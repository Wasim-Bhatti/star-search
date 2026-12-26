// Study tier: SUPPORTING
//
// Millions of stars, of which only those that matter from where you are get fetched and drawn.
//
// Approach and trade-offs:
//   Space is cut into cubes inside cubes (an octree). Each cube's file holds its truly brightest stars
//   that no bigger cube has taken, brightest first; the rest are in the eight cubes inside it. So the
//   first file holds the great lights of the whole neighbourhood, and the small cubes the common stars
//   that can only be seen from near. How bright a cube's stars can look from here follows from its
//   distance and its brightest star: that says whether to fetch it, and in which order.
//   Because each file is sorted, "all stars that can be seen from here" is a front part of it. Finding
//   where it ends takes eight halvings; the graphics card is then given just that part. Two million stars on
//   the disk become some hundred thousand on the card, with none missing that you could have seen.
//   The same trick by distance alone (thinning out far cubes) would drop bright far stars and keep faint
//   near ones, which is the wrong way round for a sky.
import { DataError, type Source } from "../data";
import { dimsOf } from "./dust";
import { place, type Vec3 } from "./frame";
import { sunsOf } from "./starlook";
import { grow, type Tree } from "./tree";

/** How a set of cubes is cut and packed: the stars here, the galaxies in galaxytiles.ts. */
export type Packing = {
  readonly folder: string;
  /** Side of the biggest cube in light years, the Sun in its middle. */ readonly edge: number;
  /** The least and the greatest distance, as powers of ten of light years. */ readonly logMin: number; readonly logMax: number;
  /** The absolute magnitude of byte 0, and how many magnitudes 255 steps are. */ readonly brightest: number; readonly span: number;
  /** Places are given inside each cube, along its three edges, and count from the middle of the biggest (farstars.ts). Without this they are directions and distances from the Sun. */ readonly boxed?: boolean;
};
export const TILES = { folder: "tiles", edge: 65_536, most: 8192, bytes: 8, logMin: 1, logMax: 5, brightest: -10, span: 25, coolest: 2000, hottest: 50_000 } as const;
const FILE = "tiles.json";
const KEY = /^[rq][0-7]{0,12}$/;

export type Node = {
  readonly key: string; readonly count: number;
  /** Absolute magnitudes: the brightest star's and the faintest's. */
  readonly top: number; readonly low: number;
  readonly middle: Vec3; readonly half: number;
};
export type TileIndex = { readonly pack: Packing; readonly nodes: readonly Node[]; readonly credits: readonly string[]; readonly cuts: unknown; readonly total: number };

/** Where a cube is, from its key: each digit says which of the eight inside the last one. */
export function cubeOf(key: string, edge: number = TILES.edge): { middle: Vec3; half: number } {
  let half = edge / 2;
  const middle = [0, 0, 0];
  for (const digit of key.slice(1)) {
    half /= 2;
    for (let i = 0; i < 3; i++) middle[i] += Number(digit) & (1 << i) ? half : -half;
  }
  return { middle: middle as unknown as Vec3, half };
}

export function parseTiles(json: unknown): TileIndex {
  const bad = (what: string): never => {
    throw new DataError(FILE, "shape", what);
  };
  const j = (typeof json === "object" && json !== null ? json : bad("not an object")) as Record<string, unknown>;
  if (j.format !== "star-search-tiles" || j.version !== 1) return bad("not a version 1 star-search-tiles file");
  const nodes = parseNodes(j.nodes, TILES.edge, 0, bad);
  return { pack: TILES, nodes, credits: Array.isArray(j.credits) ? j.credits.slice(0, 20).map((c) => String(c).slice(0, 600)) : bad("credits"), cuts: j.cuts ?? null, total: nodes.reduce((s, n) => s + n.count, 0) };
}
/** The list of cubes: each with its key, how many it holds, its brightest and its faintest, and `more` numbers besides. */
export function parseNodes(list: unknown, edge: number, more: number, bad: (what: string) => never): readonly (Node & { readonly more: readonly number[] })[] {
  if (!Array.isArray(list) || list.length < 1 || list.length > 20_000) return bad("nodes");
  const seen = new Set<string>();
  return list.map((n: unknown) => {
    if (!Array.isArray(n) || n.length < 4 + more) return bad(`a node is not a list of ${4 + more}`);
    const [key, count, top, low] = n as unknown[];
    if (typeof key !== "string" || !KEY.test(key) || seen.has(key)) return bad("a node's key");
    if (key.length > 1 && !seen.has(key.slice(0, -1))) return bad(`${key} comes before the cube it is in`);
    seen.add(key);
    const real = (v: unknown, lo: number, hi: number): number => (typeof v === "number" && v >= lo && v <= hi ? v : bad(`${key}: a number out of range`));
    const n4 = real(count, 1, TILES.most);
    if (!Number.isInteger(n4)) return bad(`${key}: count`);
    return { key, count: n4, top: real(top, -40, 40), low: real(low, -40, 40), ...cubeOf(key, edge), more: n.slice(4, 4 + more).map((x) => real(x, 0, 1e12)) };
  });
}

const magOf = (byte: number, pack: Packing): number => pack.brightest + (byte / 255) * pack.span;
export const heatOf = (byte: number): number | null => (byte === 0 ? null : TILES.coolest * (TILES.hottest / TILES.coolest) ** (byte / 255));

const placeIn = (rows: Uint16Array, i: number, pack: Packing): Vec3 =>
  place(((rows[4 * i] + 0.5) / 65536) * 360, (rows[4 * i + 1] / 65535) * 180 - 90, 10 ** (pack.logMin + (rows[4 * i + 2] / 65535) * (pack.logMax - pack.logMin)));
/** The box of a cube whose places are given inside it. */
export type Box = { readonly middle: Vec3; readonly half: number; readonly pack: Packing };
/** What is worked out for each cube, beside the page (growing.worker.ts): the places in light years, three numbers each; the same stars in a tree by their light, for
 *  pointing and for finding the nearest, and how much dust lies before each, seen from the Sun, or null when the map of it is not here. */
export type Prepared = { readonly at: Float32Array; readonly tree: Tree; readonly dims: Uint8Array | null };
export function prepare(file: ArrayBuffer, dust: Uint8Array | null, pack: Packing = TILES, box?: Pick<Box, "middle" | "half">): Prepared {
  const [rows, bytes, at] = [new Uint16Array(file), new Uint8Array(file), new Float32Array((file.byteLength / TILES.bytes) * 3)];
  for (let i = 0; i < at.length / 3; i++) at.set(box === undefined ? placeIn(rows, i, pack) : box.middle.map((m, k) => m + ((rows[4 * i + k] / 65535) * 2 - 1) * box.half), 3 * i);
  return { at, tree: grow(at, (i) => sunsOf(magOf(bytes[8 * i + 6], pack))), dims: dust === null ? null : dimsOf(dust, at) };
}

/** One cube's stars or galaxies, as they came. */
export class Tile {
  readonly node: Node;
  readonly rows: Uint16Array;
  readonly bytes: Uint8Array;
  readonly places: Float32Array;
  readonly tree: Tree;
  readonly dims: Uint8Array | null;
  private readonly pack: Packing;

  constructor(node: Node, file: ArrayBuffer, prepared: Prepared, pack: Packing = TILES) {
    if (file.byteLength !== node.count * TILES.bytes) throw new DataError(`${pack.folder}/${node.key}.bin`, "truncated", `${file.byteLength} bytes, expected ${node.count * TILES.bytes}`);
    this.node = node;
    this.pack = pack;
    this.rows = new Uint16Array(file);
    this.bytes = new Uint8Array(file);
    [this.places, this.tree, this.dims] = [prepared.at, prepared.tree, prepared.dims];
  }
  mag(i: number): number {
    return magOf(this.bytes[8 * i + 6], this.pack);
  }
  kelvin(i: number): number | null {
    return heatOf(this.bytes[8 * i + 7]);
  }
  place(i: number): Vec3 {
    return this.pack.boxed ? [this.places[3 * i], this.places[3 * i + 1], this.places[3 * i + 2]] : placeIn(this.rows, i, this.pack);
  }
  /** How many of its stars, from the front, are at least this bright (absolute magnitude). Cost: the logarithm of their number. */
  upTo(M: number): number {
    let [lo, hi] = [0, this.node.count];
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.mag(mid) <= M) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }
  /**
   * Which stars an eye can see that sees down to `limit`. They lie brightest first: the front ones are seen even from the
   * cube's farthest corner and the last ones from none, so that only those between are looked at one by one. Gives how many
   * from the front are `sure`, and how many `more` it wrote into `out`, as their numbers plus `first`. Both stay right until the
   * eye has moved by `slack`.
   */
  sift(eye: Vec3, limit: number, slack: number, out: Uint32Array, first: number): { readonly sure: number; readonly more: number } {
    const n = this.upTo(faintest(limit, gapTo(this.node, eye) - slack));
    const sure = this.upTo(faintest(limit, 1.001 * farTo(this.node, eye) - slack)); // a hair farther, for the rounding of the places
    const { bytes, places } = this;
    // How far off a star can be seen depends on its brightness alone, and that has only 256 steps.
    const [x, y, z] = eye;
    let [byte, far, more] = [-1, 0, 0];
    for (let i = sure; i < n; i++) {
      if (bytes[8 * i + 6] !== byte) {
        byte = bytes[8 * i + 6];
        far = (32.6156 * 10 ** ((limit - this.mag(i)) / 5) + slack) ** 2;
      }
      if ((places[3 * i] - x) ** 2 + (places[3 * i + 1] - y) ** 2 + (places[3 * i + 2] - z) ** 2 <= far) out[more++] = first + i;
    }
    return { sure, more };
  }
}

/** The shortest way from the eye to a cube; 0 inside it. */
export function gapTo(n: Node, eye: Vec3): number {
  const d = (i: 0 | 1 | 2): number => Math.max(0, Math.abs(eye[i] - n.middle[i]) - n.half);
  return Math.hypot(d(0), d(1), d(2));
}
/** The way from the eye to a cube's farthest corner. */
export function farTo(n: Node, eye: Vec3): number {
  const d = (i: 0 | 1 | 2): number => Math.abs(eye[i] - n.middle[i]) + n.half;
  return Math.hypot(d(0), d(1), d(2));
}
/** The faintest true brightness (as an absolute magnitude) that can be seen at this distance by an eye that sees down to `limit`. */
export const faintest = (limit: number, ly: number): number => limit - 5 * Math.log10(Math.max(ly, 0.01) / 32.6156);

export type Want = { readonly node: Node; /** Magnitudes to spare: how much brighter its best star may look than the faintest we show. */ readonly spare: number };
/** The cubes with a star that could be seen from here, the most rewarding first. A cube inside one that has none has none either. */
export function wanted(index: TileIndex, eye: Vec3, limit: number): Want[] {
  const out: Want[] = [];
  const dark = new Set<string>();
  for (const node of index.nodes) {
    if (dark.has(node.key.slice(0, -1))) {
      dark.add(node.key);
      continue;
    }
    const spare = faintest(limit, gapTo(node, eye)) - node.top;
    if (spare > 0) out.push({ node, spare });
    else dark.add(node.key); // its children are nearer to nothing and fainter still
  }
  return out.sort((a, b) => b.spare - a.spare);
}

/** So many cubes make a first picture, the most rewarding ones: some 65 kB each. */
const FIRST = 12;
/** Fetches cubes a few at a time, keeps the most useful ones and forgets the rest. */
export class Shelf {
  readonly index: TileIndex;
  readonly held = new Map<string, Tile>();
  private readonly source: Source;
  private readonly prepare: (file: ArrayBuffer, key: string) => Promise<Prepared>;
  private readonly coming = new Set<string>();
  private readonly failed = new Map<string, number>();
  private readonly room: number;
  private readonly onTile: (t: Tile | null, gone: string | null) => void;
  private list: Want[] = [];
  /** How many cubes may come for now. */
  private most = Infinity;

  /** `room` is how many cubes fit. `prepare` works out the rest of each, and may take its time. `onTile` hears of each that came, and of each that had to go. */
  constructor(index: TileIndex, source: Source, room: number, prepare: (file: ArrayBuffer, key: string) => Promise<Prepared>, onTile: (t: Tile | null, gone: string | null) => void) {
    this.index = index;
    this.source = source;
    this.prepare = prepare;
    this.room = room;
    this.onTile = onTile;
  }
  static async open(source: Source, room: number, prepare: (file: ArrayBuffer, key: string) => Promise<Prepared>, onTile: (t: Tile | null, gone: string | null) => void): Promise<Shelf> {
    return new Shelf(parseTiles(await source.json(FILE, 2e6)), source, room, prepare, onTile);
  }
  get busy(): boolean {
    return this.coming.size > 0;
  }
  /** Lets only as many cubes come as a first picture needs, until somebody stays (stay.ts). */
  hold(stays: Promise<void>): void {
    this.most = FIRST;
    void stays.then(() => {
      this.most = Infinity;
      this.more();
    });
  }

  /** Says from where we look, and how faint a star may be; `next` is where the eye is on its way to. */
  look(eye: Vec3, limit: number, next: { readonly eye: Vec3; readonly limit: number } | null = null): void {
    const here = wanted(this.index, eye, limit);
    const best = new Map(here.map((w) => [w.node.key, w]));
    for (const w of next === null ? [] : wanted(this.index, next.eye, next.limit)) if (w.spare > (best.get(w.node.key)?.spare ?? 0)) best.set(w.node.key, w);
    this.list = (next === null ? here : [...best.values()].sort((a, b) => b.spare - a.spare)).slice(0, this.room);
    this.more();
  }
  /** Asks for one cube whatever we look at: a link may point at a star in it. */
  async bring(key: string): Promise<Tile | null> {
    const have = this.held.get(key);
    if (have !== undefined) return have;
    const node = this.index.nodes.find((n) => n.key === key);
    if (node === undefined) return null;
    await this.fetch(node);
    return this.held.get(key) ?? null;
  }
  private more(): void {
    for (const { node } of this.list) {
      if (this.coming.size >= 6 || this.held.size + this.coming.size >= this.most) return;
      if (this.held.has(node.key) || this.coming.has(node.key) || (this.failed.get(node.key) ?? 0) > 2) continue;
      void this.fetch(node).then(() => this.more());
    }
  }
  private async fetch(node: Node): Promise<void> {
    this.coming.add(node.key);
    try {
      const file = await this.source.bytes(`${this.index.pack.folder}/${node.key}.bin`, node.count * TILES.bytes);
      const tile = new Tile(node, file, await this.prepare(file, node.key), this.index.pack);
      if (this.held.size >= this.room) this.letGo();
      this.held.set(node.key, tile);
      this.onTile(tile, null);
    } catch (e) {
      this.failed.set(node.key, (this.failed.get(node.key) ?? 0) + 1);
      console.warn("a piece of the stars did not come", e);
    } finally {
      this.coming.delete(node.key);
    }
  }
  /** Makes room: out goes a cube nobody wants now, or else the one wanted least. */
  private letGo(): void {
    const rank = new Map(this.list.map((w, i) => [w.node.key, i]));
    let [worst, at] = ["", -1];
    for (const key of this.held.keys()) {
      const r = rank.get(key) ?? 1e9;
      if (r > at) [worst, at] = [key, r];
    }
    this.held.delete(worst);
    this.onTile(null, worst);
  }

  private async ids(key: string): Promise<ArrayBuffer | null> {
    // why the list first: `key` can come from an address, and only names that we know become the name of a file.
    const node = this.index.nodes.find((n) => n.key === key);
    if (node === undefined) return null;
    const file = await this.source.bytes(`${this.index.pack.folder}/${key}.ids.bin`, node.count * 12);
    if (file.byteLength !== node.count * 12) throw new DataError(`${this.index.pack.folder}/${key}.ids.bin`, "truncated", `${file.byteLength} bytes`);
    return file;
  }
  /** Which row of a cube has the star with this number of Gaia's; -1 when none has. */
  async rowOf(key: string, id: string): Promise<number> {
    const file = await this.ids(key);
    if (file === null || BigInt(id) >= 1n << 64n) return -1;
    const [v, want] = [new DataView(file), BigInt(id)];
    for (let at = 0; at < file.byteLength; at += 12) if (v.getBigUint64(at, true) === want) return at / 12;
    return -1;
  }
  /** What Gaia calls a star, and how sure its distance is. Fetched only when somebody asks. */
  async about(key: string, row: number): Promise<About | null> {
    const file = await this.ids(key);
    if (file === null || !(row >= 0 && 12 * row < file.byteLength)) return null;
    const v = new DataView(file, 12 * row, 12);
    const flags = v.getUint8(11);
    return { id: v.getBigUint64(0, true).toString(), mag: v.getUint16(8, true) / 1000, off: v.getUint8(10) / 100, guessed: (flags & 1) > 0, host: (flags & 2) > 0, doubtful: (flags & 4) > 0, flags };
  }
}
/** `id` is text, because it has 19 digits and a JavaScript number holds 15. `off` is the error of the distance, as a share of it. */
export type About = { readonly id: string; readonly mag: number; readonly off: number; readonly guessed: boolean; readonly host: boolean; readonly doubtful: boolean; /** All of them, as they stand in the file. */ readonly flags: number };
