// Study tier: PLUMBING
//
// Works beside the page: puts stars and galaxies in trees (tree.ts) and adds up the dust before each star, so that the
// page never stands still for it. Half a million galaxies take a third of a second, a cube of stars some ten milliseconds.
import { dot, unit } from "./camera";
import { dimsOf } from "./dust";
import { length, place, type Vec3 } from "./frame";
import { arrange, type Arranged } from "./gl/discs";
import { fillGaps } from "./models/gaps";
import { CUBES, shapesOf } from "./galaxytiles";
import { prepare, TILES, type Box, type Prepared } from "./startiles";
import { grow, type Tree } from "./tree";

/** A layer of galaxies or quasars. `log` is the least and the greatest power of ten of the distances; `most` is how bright the brightest of any row can be. */
export type Packed = { readonly rows: Uint16Array; readonly log: readonly [number, number]; readonly most: number };
export type Grown = { readonly at: Float32Array; readonly tree: Tree };

/** Galaxies with a shape: places as in the files, three numbers each, and shapes, five each, with gaps. */
export type Seated = { readonly shapes: Int8Array; readonly filled: Int8Array; readonly discs: Arranged };
export function seat({ rows, shapes, log }: { readonly rows: Uint16Array; readonly shapes: Int8Array; readonly log: Packed["log"] }): Seated {
  const at = new Float64Array(rows.length);
  for (let i = 0; i < rows.length; i += 3) at.set(placeIn(rows, i, log), i);
  const seatOf = (i: number): Vec3 => [at[3 * i], at[3 * i + 1], at[3 * i + 2]];
  const filled = fillGaps(shapes, (i, axis) => Math.abs(dot(axis, unit(seatOf(i)))), (i) => length(seatOf(i)));
  return { shapes, filled, discs: arrange(at, filled) };
}

/** What can be asked, and what comes back. The map of dust is kept for the cubes that come after it. */
export type Jobs = {
  readonly layer: { readonly job: Packed; readonly result: Grown };
  readonly seats: { readonly job: Parameters<typeof seat>[0]; readonly result: Seated };
  /** Bare places, three numbers each, and how much light each sends. */
  readonly tree: { readonly job: { readonly at: Float32Array; readonly light: Float32Array }; readonly result: Tree };
  readonly dust: { readonly job: Uint8Array; readonly result: null };
  readonly cube: { readonly job: { readonly file: ArrayBuffer; readonly stars: boolean; /** For the stars of another galaxy, before which our map has no dust. */ readonly box?: Box }; readonly result: Prepared };
  /** How the galaxies of a cube look, whose places are known already: what the discs need. */
  readonly look: { readonly job: { readonly at: Float32Array; readonly look: Uint8Array; readonly named: readonly number[]; readonly first: number }; readonly result: Arranged };
  readonly dims: { readonly job: Float32Array; readonly result: Uint8Array | null };
};
export type Kind = keyof Jobs;

const placeIn = (rows: Uint16Array, i: number, log: Packed["log"]): Vec3 =>
  place(((rows[i] + 0.5) / 65536) * 360, (rows[i + 1] / 65535) * 180 - 90, 10 ** (log[0] + (rows[i + 2] / 65535) * (log[1] - log[0])));

export function unpackAndGrow({ rows, log, most }: Packed): Grown {
  const at = new Float32Array(rows.length);
  for (let i = 0; i < rows.length; i += 3) at.set(placeIn(rows, i, log), i);
  return { at, tree: grow(at, () => most) };
}

let dust: Uint8Array | null = null;
const DO: { readonly [K in Kind]: (job: Jobs[K]["job"]) => Jobs[K]["result"] } = {
  layer: unpackAndGrow,
  seats: seat,
  tree: ({ at, light }) => grow(at, (i) => light[i]),
  dust: (map) => ((dust = map), null),
  cube: ({ file, stars, box }) => (box !== undefined ? prepare(file, null, box.pack, box) : stars ? prepare(file, dust, TILES) : prepare(file, null, CUBES)),
  look: ({ at, look, named, first }) => arrange(at, shapesOf(look, named), first),
  dims: (at) => (dust === null ? null : dimsOf(dust, at)),
};

type Asked = { readonly [K in Kind]: { readonly id: number; readonly kind: K; readonly job: Jobs[K]["job"] } }[Kind];
if (typeof document === "undefined" && typeof self !== "undefined")
  self.onmessage = ({ data: { id, kind, job } }: MessageEvent<Asked>) => {
    try {
      self.postMessage({ id, result: (DO[kind] as (job: unknown) => unknown)(job) });
    } catch (e) {
      self.postMessage({ id, failed: String(e) }); // one broken file must not stop the others
    }
  };
