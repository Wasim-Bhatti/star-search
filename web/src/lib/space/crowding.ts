// Study tier: SUPPORTING
//
// How crowded with galaxies a place is beside what is usual, and whether anybody has looked there.
//
// Approach and trade-offs:
//   Two blocks of numbers, packed by src/starsearch/mapdata/density.py, whose first lines say how they were worked
//   out: a fine one to 660 million light years on every side, and a coarse one to 2.7 billion. Each place
//   has two bytes: the ratio to the usual number of galaxies, along its logarithm, and how far to trust it.
//   Nothing found where nobody looked is not a void, so without trust there is no ratio at all.
import type { Source } from "../data";
import { unpack } from "./dust";
import type { Vec3 } from "./frame";

export const BLOCK = {
  cubes: 128,
  /** Half the side of each block, in light years. */
  near: 660e6, far: 2720e6,
  /** What bytes 0 and 255 of a ratio stand for. */
  least: 1 / 30, most: 30,
} as const;
const SIZE = BLOCK.cubes ** 3 * 2;
export type Crowding = { readonly near: Uint8Array; readonly far: Uint8Array };
/** A void has fewer than this share of the usual galaxies; a crowd more than this many times as many. */
export const [VOID, CROWD] = [0.35, 3] as const;

export async function loadCrowding(source: Source): Promise<Crowding> {
  const all = await unpack("density.bin", await source.bytes("density.bin", 4e6), 2 * SIZE);
  return { near: all.subarray(0, SIZE), far: all.subarray(SIZE) };
}

/** Ratio and trust in one block, smooth between its numbers; null outside. */
function look(block: Uint8Array, half: number, p: Vec3): readonly [number, number] | null {
  const n = BLOCK.cubes;
  const at = p.map((x) => ((x + half) / (2 * half)) * n - 0.5);
  if (!at.every((x) => x >= 0 && x <= n - 1)) return null;
  const low = at.map((x) => Math.min(n - 2, Math.floor(x)));
  let [ratio, trust] = [0, 0];
  for (let c = 0; c < 8; c++) {
    const on = [c & 1, (c >> 1) & 1, c >> 2];
    const share = on.reduce((s, b, i) => s * (b ? at[i] - low[i] : 1 - at[i] + low[i]), 1);
    const i = 2 * (((low[2] + on[2]) * n + low[1] + on[1]) * n + low[0] + on[0]);
    ratio += share * block[i];
    trust += share * block[i + 1];
  }
  return [BLOCK.least * (BLOCK.most / BLOCK.least) ** (ratio / 255), trust / 255];
}

/** Galaxies here beside the usual number, or null where nobody has looked or too few could be seen to say. */
export function crowdingAt(c: Crowding, p: Vec3): number | null {
  for (const [block, half] of [[c.near, BLOCK.near], [c.far, BLOCK.far]] as const) {
    const found = look(block, half, p);
    if (found !== null && found[1] > 0.5) return found[0];
  }
  return null;
}
