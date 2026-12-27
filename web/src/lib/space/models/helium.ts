// Study tier: SUPPORTING
//
// The stars of an old cluster that burn helium in their heart: about 50 times as bright as the Sun, and orange, white or
// blue. They are the blue sprinkle among the orange giants of Messier 3, and hardly there in 47 Tucanae.
//
// Approach and trade-offs: astronomers count these stars in three groups by colour and list one number, blue minus red
// over all. Our stars are shared out so that they give that number back. A star enters this stage at the end of its life as
// a giant, so population.ts asks here for stars just past that end, and the length of the stage follows from a second
// count: about 1.5 of them for each giant that is brighter than they are (Salaris and others 2004 list 0.7 to 2.7). Two
// things are our guess. How many lie between blue and red, since the one number does not say. And how blue the blue ones
// are: we spread them from 7,400 to 20,000 kelvin, most near the cool end, while in Messier 13 most are hot and faint.
// Where nobody has counted, the iron in the stars stands in: of the 113 clusters with both, those with much iron are red.

/** Light of all of them, in Suns. A hot one sends most of it as ultraviolet, so it looks fainter (`visibleSuns`). */
const LIGHT = 50;
const FOR_EACH_GIANT = 1.5;
/** Kelvin: where the red ones begin, the two edges of the group that swells and shrinks (For and Sneden 2010), and the hottest. */
const [RED, PULSING, BLUE, HOTTEST] = [5000, 5900, 7400, 20_000];

/** `counted` is blue minus red over all, `iron` the power of ten beside the Sun's. Undefined where nobody knows either. */
export const bluenessOf = (counted: number | null, iron: number | null): number | undefined =>
  counted ?? (iron === null ? undefined : Math.max(-1, Math.min(0.87, -1 - ((iron + 1) / 0.7) * 1.87))); // the middle values of our own list, red from -1 up and blue from -1.7 down

/**
 * A star that was a giant before. `past` says how long ago that ended, in lengths of the giant stage, and `climb` how many
 * powers of ten brighter it got in it, up to `tip` Suns. Null when this stage is over too. `next` gives even random numbers.
 */
export function heliumStar(past: number, tip: number, climb: number, blueness: number, next: () => number): { light: number; kelvin: number } | null {
  // A giant climbs with the cube of its time (population.ts), so this share of its life it is brighter than LIGHT.
  const brighter = 1 - Math.cbrt(Math.max(0, 1 - Math.max(0, Math.log10(tip / LIGHT)) / climb));
  if (past > FOR_EACH_GIANT * brighter) return null;
  const between = 0.2 * (1 - Math.abs(blueness));
  const [which, where] = [next(), next()];
  const blue = (1 - between + blueness) / 2;
  const kelvin = which < blue ? BLUE * (HOTTEST / BLUE) ** (where * where) : which < blue + between ? PULSING + where * (BLUE - PULSING) : RED + where * (PULSING - RED);
  return { light: LIGHT, kelvin };
}
