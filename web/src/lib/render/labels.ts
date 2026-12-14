// Study tier: SUPPORTING
//
// Which stars get a name on the map, and where the name goes.
//
// Approach and trade-offs:
//   The rule is stated so the same catalogue always gives the same labels: the chosen star
//   first, then stars that have a proper name (Sirius, not "HIP 32349"), brightest first
//   (smallest magnitude), ties broken by the name's characters and then by row. Each is put
//   to the right of its star, or the left if the right is taken, and skipped if neither fits
//   without touching a label already placed, a control, or the edge of the screen: a
//   "greedy" pass that never moves a label it has placed. It stops at a cap (12 on a phone,
//   24 on a wide screen). Greedy means a bright star is never bumped by a fainter one, and
//   the answer does not depend on the order the stars happen to be stored in. The
//   alternatives were to search for the best set of positions (clearer pictures, but the
//   labels shuffle as you zoom, and it costs far more time per frame) and to label at random
//   (cheap, and different each time, which a student could not rely on). The price of greedy
//   is that a label can be missing where a cleverer search would have found room; fixing
//   that by hand with a priority is not needed while only the brightest names are shown.
//   Characters are compared as plain code units, not by the browser's language rules, so the
//   order is the same on every machine.
//
// Cost: ranking is O(n log n) once, over the m stars with a proper name. Placing a frame is
// O(m x (k + c)) for k placed labels (at most 24) and c controls, and it stops once the cap
// is reached. Space: the output arrays are made once and reused every frame.
import type { Viewport } from "./camera";

export type Rect = { x: number; y: number; w: number; h: number };

/** The gap between a star and its label, and how far the label is raised, in CSS pixels. */
export const LABEL_GAP_PX = 8;
export const LABEL_RAISE_PX = 11;
/** Labels keep this many pixels apart and this far from a control. */
export const LABEL_PAD_PX = 3;
/** Labels stay this far inside the edge of the screen. */
const EDGE_MARGIN_PX = 4;

/** At most 12 on a phone (under 600 px), 24 on a wide screen (1200 px and up), 18 between. */
export function labelCap(width: number): number {
  return width < 600 ? 12 : width < 1200 ? 18 : 24;
}

/** True if the two rectangles share any area (touching edges do not count). */
export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Compares two strings by their UTF-16 code units: the same answer in every browser. */
function compareCodeUnits(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * The rows that can carry a label (those with a proper name), in the order they are tried:
 * brightest first, then by name, then by row.
 */
export function rankLabelRows(proper: readonly string[], mag: Float32Array): Int32Array {
  const rows: number[] = [];
  for (let i = 0; i < proper.length; i++) if (proper[i] !== "") rows.push(i);
  rows.sort((a, b) => mag[a] - mag[b] || compareCodeUnits(proper[a], proper[b]) || a - b);
  return Int32Array.from(rows);
}

export type Placement = {
  count: number;
  readonly rows: Int32Array;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly w: Float32Array;
  readonly h: Float32Array;
  /** 0 if the label is to the right of its star, 1 if to the left. */
  readonly side: Uint8Array;
};

export function createPlacement(cap: number): Placement {
  return {
    count: 0,
    rows: new Int32Array(cap),
    x: new Float32Array(cap),
    y: new Float32Array(cap),
    w: new Float32Array(cap),
    h: new Float32Array(cap),
    side: new Uint8Array(cap),
  };
}

const star = { x: 0, y: 0 };
const box = { w: 0, h: 0 };

function clear(out: Placement, x: number, y: number, w: number, h: number, vp: Viewport, blocked: readonly Rect[]): boolean {
  if (x < EDGE_MARGIN_PX || y < EDGE_MARGIN_PX || x + w > vp.width - EDGE_MARGIN_PX || y + h > vp.height - EDGE_MARGIN_PX) return false;
  const p = LABEL_PAD_PX;
  for (let i = 0; i < out.count; i++) {
    if (x - p < out.x[i] + out.w[i] && out.x[i] < x + w + p && y - p < out.y[i] + out.h[i] && out.y[i] < y + h + p) return false;
  }
  for (let i = 0; i < blocked.length; i++) {
    const b = blocked[i];
    if (x - p < b.x + b.w && b.x < x + w + p && y - p < b.y + b.h && b.y < y + h + p) return false;
  }
  return true;
}

/**
 * Chooses labels for this frame and writes them into `out`. `ranked` is `rankLabelRows`;
 * `chosen` is the chosen star's row or -1; `project` gives a star's screen position and
 * `size` the label's width and height. `blocked` lists the rectangles a label must keep
 * clear of (controls, bars, captions).
 */
export function placeLabels(
  out: Placement,
  ranked: Int32Array,
  chosen: number,
  cap: number,
  project: (row: number, out: { x: number; y: number }) => void,
  size: (row: number, out: { w: number; h: number }) => void,
  vp: Viewport,
  blocked: readonly Rect[],
): void {
  out.count = 0;
  const limit = Math.min(cap, out.rows.length);
  const tryRow = (row: number): void => {
    project(row, star);
    if (!(star.x === star.x) || !(star.y === star.y)) return;
    size(row, box);
    const y = star.y - LABEL_RAISE_PX;
    const right = star.x + LABEL_GAP_PX;
    const left = star.x - LABEL_GAP_PX - box.w;
    let x = right;
    let side = 0;
    if (!clear(out, right, y, box.w, box.h, vp, blocked)) {
      if (!clear(out, left, y, box.w, box.h, vp, blocked)) return;
      x = left;
      side = 1;
    }
    const i = out.count++;
    out.rows[i] = row;
    out.x[i] = x;
    out.y[i] = y;
    out.w[i] = box.w;
    out.h[i] = box.h;
    out.side[i] = side;
  };
  if (chosen >= 0) tryRow(chosen);
  for (let i = 0; i < ranked.length && out.count < limit; i++) if (ranked[i] !== chosen) tryRow(ranked[i]);
}
