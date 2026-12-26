// Study tier: PLUMBING
//
// Works beside the page: unpacks a packed layer of galaxies or quasars and puts it in a tree (tree.ts). Half a million take
// a third of a second, and the page would stand still for that long.
import { place } from "./frame";
import { grow, type Tree } from "./tree";

/** `log` is the least and the greatest power of ten of the distances; `most` is how bright the brightest of any row can be. */
export type Packed = { readonly rows: Uint16Array; readonly log: readonly [number, number]; readonly most: number };
export type Grown = { readonly at: Float32Array; readonly tree: Tree };

export function unpackAndGrow({ rows, log, most }: Packed): Grown {
  const at = new Float32Array(rows.length);
  for (let i = 0; i < rows.length; i += 3) at.set(place(((rows[i] + 0.5) / 65536) * 360, (rows[i + 1] / 65535) * 180 - 90, 10 ** (log[0] + (rows[i + 2] / 65535) * (log[1] - log[0]))), i);
  return { at, tree: grow(at, () => most) };
}

if (typeof document === "undefined" && typeof self !== "undefined") self.onmessage = (e: MessageEvent<Packed>) => self.postMessage(unpackAndGrow(e.data));
