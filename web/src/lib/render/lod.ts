// Study tier: SUPPORTING
//
// Level of detail: what happens to stars near the centre of the map when you zoom out.
//
// Approach and trade-offs:
//   Zooming out ten times packs ten times as many stars (a hundred times as many in the
//   flat) into the same patch of screen. A star closer to the centre than 24 px therefore
//   stops being a dot and becomes dust: a half-pixel point at 40% opacity. It is still
//   drawn, because the stars do exist and the middle should not look empty, but it no longer
//   fights the stars that matter on this view (the designer's "the last view fits in here",
//   `build-notes.md`, F2). A star that carries a label or is chosen is exempt, so a name
//   never sits beside a speck. The rule is applied on the graphics card, per star, in the
//   vertex shader (`shaders.ts` builds its text from the numbers below), so it costs no
//   JavaScript per star per frame. The alternative was to skip drawing dust at all, which is
//   cheaper but leaves a hole that looks like missing data; or to merge the dust into one
//   blurred disc, which reads well but would need a second pass and hides real stars. The
//   price of the rule: a star at 23 px and one at 25 px look very different, so the edge is
//   marked by a thin circle that says what lies inside it (`dustCircleVisible`).
//   The circle is drawn only once it holds at least the nearest real star (about 4 light
//   years); before that it would enclose nothing and only confuse.
//   An unknown-distance star is never near the centre (it sits on the outer ring), so the
//   rule never touches it.
//
// Cost: O(1) per star, on the graphics card. The helpers here run once per frame at most.
import { DIST_UNKNOWN } from "../data";

/** A star closer to the centre than this many CSS pixels becomes dust. */
export const DUST_RADIUS_PX = 24;
/** The radius of a dust speck, in CSS pixels. */
export const DUST_DOT_RADIUS_PX = 0.5;
/** The opacity of a dust speck. */
export const DUST_OPACITY = 0.4;

/** The nearest real star to the Sun is Proxima Centauri, 4.2 light years away. */
const NEAREST_STAR_LY = 4;

/**
 * True if a star `screenDistancePx` from the centre is drawn as dust. `kept` is true for a
 * star that is labelled or chosen. A star of unknown distance is never dust.
 */
export function isDust(screenDistancePx: number, kept: boolean, distClass: number): boolean {
  return !kept && distClass !== DIST_UNKNOWN && screenDistancePx < DUST_RADIUS_PX;
}

/** Whether to draw the "dust circle": when it would hold at least the nearest star. */
export function dustCircleVisible(pxPerLy: number): boolean {
  return DUST_RADIUS_PX / pxPerLy >= NEAREST_STAR_LY;
}
