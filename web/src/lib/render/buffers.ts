// Study tier: PLUMBING
//
// What goes to the graphics card: one entry per star, built once at load from the data
// adapter's arrays (F1). Nothing here is built per frame.
//
// One entry per star holds: a position (light years for a known distance, a unit direction
// for an unknown one: the shader puts that one on the outer ring), the colour, the dot
// radius, and a byte of flags: the distance class, "glow" and "kept" (labelled or chosen,
// which the level-of-detail rule leaves alone).
import type { Catalogue } from "../data";
import { DIST_UNKNOWN, GLOW_MAG_LIMIT } from "../data";

/** Bits of `info`: the low two bits are the distance class (0 sure, 1 rough, 2 unknown). */
export const INFO_CLASS_MASK = 3;
export const INFO_GLOW = 4;
export const INFO_KEPT = 8;
/** Set while a filter is on and the star does not fit it. */
export const INFO_OUT = 16;

export type StarBuffers = {
  readonly count: number;
  /** Two floats per star: x, y in light years (y down), or a unit direction for an unknown distance. */
  readonly pos: Float32Array;
  /** Four bytes per star: red, green, blue, alpha. The adapter's own array, not a copy. */
  readonly colour: Uint8Array;
  /** Dot radius in CSS pixels at 1x. The adapter's own array, not a copy. */
  readonly size: Float32Array;
  /** One byte per star, see the `INFO_` constants. */
  readonly info: Uint8Array;
};

export function buildStarBuffers(stars: Pick<Catalogue, "rows" | "derived" | "column">): StarBuffers {
  const n = stars.rows;
  const d = stars.derived;
  const mag = stars.column("mag");
  const pos = new Float32Array(n * 2);
  const info = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const unknown = d.distClass[i] === DIST_UNKNOWN;
    pos[2 * i] = unknown ? d.dirX[i] : d.xLy[i];
    pos[2 * i + 1] = unknown ? d.dirY[i] : d.yDownLy[i];
    info[i] = d.distClass[i] | (mag[i] <= GLOW_MAG_LIMIT ? INFO_GLOW : 0);
  }
  return { count: n, pos, colour: d.colourRgba, size: d.dotRadiusPx, info };
}
