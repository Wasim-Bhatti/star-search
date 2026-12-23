// Study tier: SUPPORTING
//
// The marks: how a star of each distance class is drawn, and where it is put on the screen.
//
// Approach and trade-offs:
//   Three distance classes (Wasim, 2026-12-13) mean three different things, so they are drawn
//   with three different shapes, not three shades of one: a SURE distance (parallax at least
//   ten times its error) is a filled dot; a ROUGH one (three to ten times) is a hollow ring,
//   which says "about here, not exactly" in the shape alone, so it works without colour; an
//   UNKNOWN one (below three) has no honest distance at all, so it is never given a place in
//   depth: it is a small faint dot on the outer "direction only" ring, at its galactic
//   longitude and nowhere else. `placeOnScreen` is the single place where that is decided,
//   and it uses the adapter's own positions (F1's `derived`), never a second formula.
//   Size is how bright the star looks from Earth (the adapter's `dotRadiusPx`, from the
//   apparent magnitude), and a soft glow is added where the magnitude is 6 or brighter, the
//   limit of the naked eye (`GLOW_MAG_LIMIT`). So a big glowing dot far from the centre says
//   "bright but far" without a sentence. A hollow ring is never smaller than 2.5 px, or its
//   hole could not be seen. A star under a name is dimmed to a quarter so the text stays
//   readable. The trade-off of three shapes: a rough ring and a sure dot of the same size
//   are easy to tell apart at 2 px or more, and at the smallest sizes (0.55 px) only the
//   ring minimum keeps the difference, which is why that minimum exists.
//   `markFor` is the rule written out in plain TypeScript; the shader (`shaders.ts`) makes
//   the same choices on the graphics card using these same numbers, and the Canvas 2D
//   fallback calls `markFor` directly. A browser test checks that the card and this
//   function agree.
//
// Cost: `markFor` and `placeOnScreen` are O(1); the map calls `placeOnScreen` only for the
// few stars that can carry a label, not for every star.
import { GLOW_MAG_LIMIT, DIST_ROUGH, DIST_UNKNOWN, type Derived } from "../data";
import type { Layout } from "./camera";
import { DUST_DOT_RADIUS_PX, DUST_OPACITY } from "./lod";

export type MarkKind = "filled" | "hollow" | "direction-only";

export function markKind(distClass: number): MarkKind {
  return distClass === DIST_UNKNOWN ? "direction-only" : distClass === DIST_ROUGH ? "hollow" : "filled";
}

/** A hollow ring is at least this big (radius, CSS pixels) so its hole shows. */
export const ROUGH_MIN_RADIUS_PX = 2.5;
/** The thickness of a hollow ring's line, in CSS pixels. */
export const HOLLOW_STROKE_PX = 1;
/** An unknown-distance dot is between these radii and this opaque: small and faint on purpose, but never a speck. */
export const UNKNOWN_MIN_RADIUS_PX = 0.8;
export const UNKNOWN_MAX_RADIUS_PX = 1;
export const UNKNOWN_OPACITY = 0.5;
/** A dot on a chart: thousands overlap along the main band, and at full strength its colours burn to white. */
export const CHART_OPACITY = 0.6;
/** A star under a label keeps this share of its brightness. */
export const LABEL_DIM = 0.25;
/** The glow reaches this many times the dot's radius, and never less than `GLOW_MIN_RADIUS_PX`. */
export const GLOW_RADIUS_FACTOR = 3.5;
export const GLOW_MIN_RADIUS_PX = 6;
/** How strong the glow is at its middle (0 to 1). */
export const GLOW_STRENGTH = 0.35;

export type Mark = {
  readonly kind: MarkKind;
  /** Radius of the dot, or of the ring's line, in CSS pixels. */
  readonly radiusPx: number;
  readonly opacity: number;
  /** Radius of the soft glow in CSS pixels; 0 for none. */
  readonly glowRadiusPx: number;
};

/**
 * How one star is drawn. `dotRadiusPx` and `mag` come from the adapter; `dust` is the
 * level-of-detail decision; `underLabel` is true when a label sits on top of the star.
 */
export function markFor(distClass: number, dotRadiusPx: number, mag: number, dust: boolean, underLabel: boolean): Mark {
  const dim = underLabel ? LABEL_DIM : 1;
  if (dust) return { kind: "filled", radiusPx: DUST_DOT_RADIUS_PX, opacity: DUST_OPACITY * dim, glowRadiusPx: 0 };
  if (distClass === DIST_UNKNOWN) {
    return {
      kind: "direction-only",
      radiusPx: Math.max(UNKNOWN_MIN_RADIUS_PX, Math.min(dotRadiusPx, UNKNOWN_MAX_RADIUS_PX)),
      opacity: UNKNOWN_OPACITY * dim,
      glowRadiusPx: 0,
    };
  }
  const hollow = distClass === DIST_ROUGH;
  const radiusPx = hollow ? Math.max(dotRadiusPx, ROUGH_MIN_RADIUS_PX) : dotRadiusPx;
  const glowRadiusPx = mag <= GLOW_MAG_LIMIT ? Math.max(GLOW_MIN_RADIUS_PX, radiusPx * GLOW_RADIUS_FACTOR) : 0;
  return { kind: hollow ? "hollow" : "filled", radiusPx, opacity: dim, glowRadiusPx };
}

/**
 * Puts star `row` on the screen, in CSS pixels from the top left. A star with a known
 * distance goes at that distance (the adapter's position times the zoom). A star of
 * unknown distance goes on the outer ring in its direction, and the zoom does not move it.
 */
export function placeOnScreen(
  d: Pick<Derived, "distClass" | "xLy" | "yDownLy" | "dirX" | "dirY">,
  row: number,
  layout: Layout,
  pxPerLy: number,
  out: { x: number; y: number },
): void {
  if (d.distClass[row] === DIST_UNKNOWN) {
    out.x = layout.cx + d.dirX[row] * layout.outerRingPx;
    out.y = layout.cy + d.dirY[row] * layout.outerRingPx;
  } else {
    out.x = layout.cx + d.xLy[row] * pxPerLy;
    out.y = layout.cy + d.yDownLy[row] * pxPerLy;
  }
}
