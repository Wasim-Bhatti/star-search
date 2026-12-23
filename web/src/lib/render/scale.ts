// Study tier: SUPPORTING
//
// The scale: the rings, the scale bar and the ladder, all worked out from the camera so they
// can never disagree with what is drawn.
//
// Approach and trade-offs:
//   The frame is linear, so one number (pixels per light year) fixes everything. A ring at
//   `ly` light years is a circle of radius `ly x pxPerLy`; the scale bar is a line of
//   exactly `lengthLy x pxPerLy` pixels; the ladder's "this view" is the reach, the distance
//   that the view circle stands for. None of these keeps a second copy of the scale: each is
//   a function of `pxPerLy`, and the tests check them against the same projection that
//   places the stars. Ring values and the bar's length are "nice" numbers (1, 2 or 5 times a
//   power of ten) so a student can read them; the cost is that the bar's length on screen
//   changes with zoom (it is always between 60 and 150 px, because 1, 2, 5 are never more
//   than 2.5 times apart) while its label stays round. The ladder is logarithmic, from 1 to
//   100,000 million light years, because each step outward is ten times farther. From a million
//   up, numbers are written with a word ("2 million", "45 billion"), since nobody can count
//   ten noughts at a glance. Distances are
//   written to two significant figures in the words ("1,200", not "1,234"), because a sentence
//   with seven digits would look more exact than a zoom level is. The ring at 100 light
//   years is flagged: it is the edge of the full catalogue (every known star inside it,
//   only stars you can see by eye beyond), and the map says so.
//
// Cost: O(1) per call (a few logarithms). Nothing here loops over stars.

/** The ticks on the ladder, in light years. */
export const LADDER_TICKS: readonly number[] = [1, 100, 1e4, 1e6, 1e8, 1e10];
const LADDER_MIN = 1;
const LADDER_MAX = 1e11;

/** The edge of the full catalogue, in light years. */
export const CATALOGUE_EDGE_LY = 100;

const SCALE_BAR_MAX_PX = 150;
const RING_MIN_PX = 28;
const EDGE_RING_MIN_PX = 20;

/** The biggest number of the form 1, 2 or 5 times a power of ten that is at most `x` (x above 0). */
export function niceBelow(x: number): number {
  x *= 1 + 1e-9; // a value one rounding error under 1,000 must still count as 1,000
  const exp = Math.floor(Math.log10(x));
  let base = 10 ** exp;
  // Guard against the logarithm rounding the wrong way at exact powers of ten.
  if (base > x) base /= 10;
  else if (base * 10 <= x) base *= 10;
  const m = x / base;
  return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * base;
}

/** The nice number just below `v` (5 -> 2, 2 -> 1, 1 -> 0.5). */
function niceStepDown(v: number): number {
  return niceBelow(v * 0.999);
}

/** Distances in words: "0.5", "5", "1,000". Whole numbers get commas; fractions up to two places. */
export function formatLy(ly: number): string {
  const hit = formatted.get(ly);
  if (hit !== undefined) return hit;
  const [unit, word] = ly >= 999_500_000 ? [1e9, " billion"] : ly >= 999_500 ? [1e6, " million"] : [1, ""];
  const x = ly / unit;
  const rounded = Math.abs(x) < 1 ? Number(x.toFixed(2)) : Math.round(x * 100) / 100;
  const text = rounded.toLocaleString("en-GB", { maximumFractionDigits: 2 }) + word;
  if (formatted.size >= 256) formatted.clear();
  formatted.set(ly, text);
  return text;
}
/** Locale formatting is slow and the frame loop asks for the same few numbers again and again. */
const formatted = new Map<number, string>();

export type ScaleBar = { readonly lengthLy: number; readonly px: number; readonly label: string };

/** The longest 1-2-5 length that fits in 150 px, drawn at its true length. */
export function scaleBarFor(pxPerLy: number): ScaleBar {
  const lengthLy = niceBelow(SCALE_BAR_MAX_PX / pxPerLy);
  return { lengthLy, px: lengthLy * pxPerLy, label: `${formatLy(lengthLy)} light ${lengthLy === 1 ? "year" : "years"}` };
}

export type Ring = {
  readonly ly: number;
  /** Radius in pixels: `ly x pxPerLy`. */
  readonly px: number;
  /** True for the ring at 100 light years, the edge of the full catalogue. */
  readonly edge: boolean;
};

/**
 * The distance rings: up to three at 1-2-5 values below the reach, none closer than 28 px
 * to the next one in, plus the 100-light-year edge ring when it is on the screen and not
 * already one of them. Biggest first.
 */
export function ringsFor(pxPerLy: number, radiusPx: number): Ring[] {
  const reach = radiusPx / pxPerLy;
  const rings: Ring[] = [];
  for (let ly = niceBelow(reach), n = 0; n < 3 && ly * pxPerLy >= RING_MIN_PX; ly = niceStepDown(ly), n++) {
    rings.push({ ly, px: ly * pxPerLy, edge: ly === CATALOGUE_EDGE_LY });
  }
  const edgePx = CATALOGUE_EDGE_LY * pxPerLy;
  if (!rings.some((r) => r.edge) && CATALOGUE_EDGE_LY <= reach && edgePx >= EDGE_RING_MIN_PX) {
    rings.push({ ly: CATALOGUE_EDGE_LY, px: edgePx, edge: true });
    rings.sort((a, b) => b.ly - a.ly);
  }
  return rings;
}

/** How far up the ladder a reach sits, from 0 (1 light year) to 1 (100 billion), on a log scale. */
export function ladderFraction(reachLy: number): number {
  const r = reachLy < LADDER_MIN ? LADDER_MIN : reachLy > LADDER_MAX ? LADDER_MAX : reachLy;
  return Math.log10(r / LADDER_MIN) / Math.log10(LADDER_MAX / LADDER_MIN);
}

/** The reach in words, to two significant figures: "12", "120", "1,200", "4,300". */
export function reachLabel(reachLy: number): string {
  const r = reachLy < LADDER_MIN ? LADDER_MIN : reachLy > LADDER_MAX ? LADDER_MAX : reachLy;
  return formatLy(Number(r.toPrecision(2)));
}

/** The one-line text for narrow screens and for screen readers. */
export function viewSentence(reachLy: number): string {
  return `This view reaches ${reachLabel(reachLy)} light years. Each zoom: about ten times farther.`;
}
