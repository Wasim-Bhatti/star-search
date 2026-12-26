// Study tier: SUPPORTING
//
// Where the dust between the stars is, within 9,800 light years of the Sun: the measured map behind the
// Milky Way we fly through (gl/milky.ts), and how much of it lies between any two places.
//
// Approach and trade-offs:
//   The map is a block of 301 x 301 x 41 numbers, 65 light years apart, packed by src/starsearch/mapdata/dust.py
//   from Vergely, Lallement and Cox (2022). Each is one byte that holds the square root of the density, because
//   most of space is thin and a few clouds are a hundred times thicker: even steps of the root keep both.
//   The file is squeezed (gzip) and the browser itself unpacks it, so it costs 1 MB on the way and no code.
import { DataError, type Source } from "../data";
import type { Vec3 } from "./frame";

const LY_PER_PC = 3.26156;
export const DUST = {
  wide: 301, high: 41,
  /** The box's sides in light years, from the middle of the first number to the middle of the last. */
  across: 6000 * LY_PER_PC, tall: 800 * LY_PER_PC,
  /** What the largest byte stands for: how many magnitudes of green light are lost over one light year. */
  mostMagPerLy: 0.032 / LY_PER_PC,
} as const;
const COUNT = DUST.wide * DUST.wide * DUST.high;

/** Unpacks a gzip file, and stops when it holds more than it should. */
export async function unpack(path: string, packed: ArrayBuffer, exact: number): Promise<Uint8Array> {
  const out = new Uint8Array(exact);
  let at = 0;
  const reader = new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (at + value.length > exact) {
      await reader.cancel();
      throw new DataError(path, "oversized", `it unpacks to more than ${exact} bytes`);
    }
    out.set(value, at);
    at += value.length;
  }
  if (at !== exact) throw new DataError(path, "truncated", `it unpacks to ${at} bytes, expected ${exact}`);
  return out;
}
export const loadDust = async (source: Source): Promise<Uint8Array> => unpack("dust.bin", await source.bytes("dust.bin", 4e6), COUNT);

/** Magnitudes lost in one light year at a place, or null outside the map. */
export function dustAt(map: Uint8Array, p: Vec3): number | null {
  const [x, y, z] = [(p[0] / DUST.across + 0.5) * (DUST.wide - 1), (p[1] / DUST.across + 0.5) * (DUST.wide - 1), (p[2] / DUST.tall + 0.5) * (DUST.high - 1)];
  if (!(x >= 0 && y >= 0 && z >= 0 && x <= DUST.wide - 1 && y <= DUST.wide - 1 && z <= DUST.high - 1)) return null;
  const [i, j, k] = [Math.min(DUST.wide - 2, Math.floor(x)), Math.min(DUST.wide - 2, Math.floor(y)), Math.min(DUST.high - 2, Math.floor(z))];
  let sum = 0;
  for (let c = 0; c < 8; c++) {
    const [a, b, d] = [c & 1, (c >> 1) & 1, c >> 2];
    const share = (a ? x - i : 1 - x + i) * (b ? y - j : 1 - y + j) * (d ? z - k : 1 - z + k);
    sum += share * map[((k + d) * DUST.wide + j + b) * DUST.wide + i + a];
  }
  return (sum / 255) ** 2 * DUST.mostMagPerLy;
}

/** Magnitudes lost between two places. What lies outside the map counts as clear, so far away this is the least it can be. Cost: `steps` look-ups. */
export function dimming(map: Uint8Array, from: Vec3, to: Vec3, steps = 48): number {
  const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  let sum = 0;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    sum += dustAt(map, [from[0] + d[0] * t, from[1] + d[1] * t, from[2] + d[2] * t]) ?? 0;
  }
  return (sum / steps) * Math.hypot(d[0], d[1], d[2]);
}

/** Steps through the dust between the Sun and a star; the card takes the same number between the star and the eye (gl/crowd.ts). */
export const TAPS = 10;
/** One step of a byte of dimming, in magnitudes. */
export const DIM = 0.03;
/** How much of each star's light is lost on its way to the Sun, a byte each; `at` holds three numbers for each. */
export function dimsOf(map: Uint8Array, at: Float32Array): Uint8Array {
  return Uint8Array.from({ length: at.length / 3 }, (_, i) => Math.min(255, Math.round(dimming(map, [0, 0, 0], [at[3 * i], at[3 * i + 1], at[3 * i + 2]], TAPS) / DIM)));
}
