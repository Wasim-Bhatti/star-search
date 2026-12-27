// Study tier: SUPPORTING
//
// The farthest galaxy with a measured distance, MoM-z14, as a model: the one landmark that is in none of our lists of galaxies.
//
// Approach and trade-offs:
//   What is measured (Naidu and others 2025, arXiv 2505.11263, table 1): half of its light lies within 147 parsecs along its
//   long side, it is four times longer than it is wide, its long side points north, and it is blue with next to no dust, since
//   most of its stars are a few million years old. All that is in the model. Where its bright patches lie nobody can see, so
//   the dice say it, as for every ragged galaxy, and the card says so.
//   "Four times longer than wide" can be a thin disc seen from its side or a cigar. We draw the disc.
//   Its colour is the one it has for somebody beside it. For us the growing of space has turned all its light into infrared.
import { cross, unit } from "../camera";
import type { Vec3 } from "../frame";
import type { GalaxyModel } from "./show";

export const FARTHEST = "MoM-z14";
/** What its card says after whom the distance is from. */
export const FARTHEST_WORDS = " So are its size, its long shape and its blue colour. Where its bright patches lie is our guess. It is shown as from beside it: on the way to us its light became infrared.";
/** Its number among the galaxies: one that no row of a list can have. */
export const FARTHEST_ID = -2;
/** Half the light of our ragged model lies within 0.67 of its radius, and half of this galaxy's within 480 light years: 100 × 10^(17/20) is 708. */
const RADIUS = 17;
const RAGGED = 50;
const WIDE_FOR_LONG = 0.25;

/** The five numbers of a galaxy's shape (shapes.bin) for it, standing at `at`; `north` is the way to the north pole of the sky. */
export function farthestShape(at: Vec3, north: Vec3): Int8Array {
  const away = unit(at);
  const east = unit(cross(north, away));
  const lean = Math.sqrt(1 - WIDE_FOR_LONG ** 2);
  const axis = [0, 1, 2].map((i) => Math.round(127 * (lean * east[i] - WIDE_FOR_LONG * away[i])));
  return Int8Array.of(...axis, RADIUS, RAGGED);
}
/** The usual ragged galaxy, without its dust, and bright and blue: it makes stars ten times faster than it did a few million years before. */
export const young = (m: GalaxyModel): GalaxyModel => ({ ...m, recipe: { ...m.recipe, dust: 0, tint: [0.95, 1.3, 2] } });
