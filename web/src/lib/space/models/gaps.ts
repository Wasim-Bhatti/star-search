// Study tier: SUPPORTING
//
// Fills what nobody has measured about a galaxy with a fair guess, so that none is left undrawn.
//
// Approach and trade-offs:
//   Which way it is tilted is drawn by lot, and the lot is always the same for the same galaxy. Its kind goes by how common
//   the kinds are (recipe.ts). Its width is a usual one, unless one that wide so near to us would have been noticed. Leaving
//   such galaxies out would be more careful and draw gaps in space that are gaps in our lists.
import { unit } from "../camera";
import type { Vec3 } from "../frame";
import { chance } from "../worlds";
import { guessType } from "./recipe";

export const SHAPE_BYTES = 5;
/** For a galaxy whose size nobody has listed: a common one. */
export const USUAL_RADIUS = 30_000;
/** But no wider than this from here, as a share of its distance: 2 minutes of arc from edge to edge. The lists of
 *  galaxies hold nearly all that look wider, so one near us without a listed size is a dwarf and not a giant nobody noticed. */
const UNNOTICED = Math.PI / 180 / 60;
const DWARF = 5_000;

/** The shapes with every gap filled by a fair guess, so that no galaxy is left undrawn. `slim` says how squashed one looks, `off` how far it is. */
export function fillGaps(shapes: Int8Array, slim: (index: number, axis: Vec3) => number, off: (index: number) => number, first = 0): Int8Array {
  const out = shapes.slice();
  for (let i = 0; i < out.length / SHAPE_BYTES; i++) {
    const at = i * SHAPE_BYTES;
    const dice = (n: number) => chance(`g${first + i}`, n);
    if (out[at + 3] <= 0) {
      const wide = Math.max(150, Math.min(USUAL_RADIUS, off(i) * UNNOTICED));
      out[at + 3] = Math.round(20 * Math.log10(wide / 100));
      if (wide < DWARF && out[at + 4] <= 0) out[at + 4] = dice(13) < 0.5 ? 11 : 50; // old and round, or young and ragged, as dwarfs are
      const z = 2 * dice(11) - 1;
      const [s, a] = [Math.sqrt(1 - z * z), 2 * Math.PI * dice(12)];
      out.set([s * Math.cos(a), s * Math.sin(a), z].map((x) => Math.round(x * 127)), at);
    }
    if (out[at + 4] <= 0) {
      const [kind, stage] = guessType(dice, slim(i, unit([out[at], out[at + 1], out[at + 2]])));
      out[at + 4] = 10 * kind + stage;
    }
  }
  return out;
}
