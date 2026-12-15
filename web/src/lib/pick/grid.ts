// Study tier: PLUMBING
//
// The picking grid: which star is under a pointer or a finger. The map hands over where each
// star is drawn on the screen (CSS pixels); the grid sorts those places into square cells,
// and a question "which star is nearest here?" looks only at the cell under the pointer and
// the eight around it. The rule, in one sentence: the star under the pointer is the one whose
// drawn place is nearest to it, if that is within 22 pixels; if two are exactly as near, the one
// that comes first in the catalogue.
//
// Why 22 pixels: a finger needs a target about 44 pixels wide, and 22 is its radius.
// Why square cells of 22 pixels: any star within 22 pixels of the pointer is then in the
// pointer's own cell or one of its eight neighbours, so nine cells are enough and no star
// within reach is missed. A star more than 22 pixels outside the map can never be within reach
// of a pointer inside it, so it is not stored at all (that is what keeps 120,000 stars cheap
// when the view is zoomed in and most of them are far away).
//
// Cost, for n stars: `rebuild` is O(n) time (one pass to place, one to count, one to fill) and
// keeps three arrays of n numbers and one of the cell counts, in space O(n + cells); the
// map is at most a few thousand cells. `nearest` is O(k), where k is the number of stars in
// the nine cells: a few when the sky is spread out, and at worst all of them when every star
// is in one patch (still a single pass over typed arrays, measured in `grid.test.ts`).

/** How far from the pointer a star may be and still be picked: half of a 44 pixel target. */
export const PICK_RADIUS_PX = 22;

type Place = { x: number; y: number };

export class PickGrid {
  private readonly radius: number;
  private xs = new Float64Array(0);
  private ys = new Float64Array(0);
  /** Cell of each star, or -1 when it is too far outside the map to matter. */
  private cellOf = new Int32Array(0);
  private start = new Int32Array(1);
  private items = new Int32Array(0);
  private cols = 0;
  private rows = 0;
  private width = 0;
  private height = 0;
  private count = 0;

  constructor(radiusPx: number = PICK_RADIUS_PX) {
    if (!(radiusPx > 0)) throw new RangeError("the radius must be above zero");
    this.radius = radiusPx;
  }

  /**
   * Sorts `count` stars into cells for a map `width` by `height` pixels. `place(row, out)` writes
   * where star `row` is drawn, in pixels from the map's top left.
   */
  rebuild(width: number, height: number, count: number, place: (row: number, out: Place) => void): void {
    const r = this.radius;
    this.width = width;
    this.height = height;
    this.cols = Math.max(1, Math.ceil((width + 2 * r) / r));
    this.rows = Math.max(1, Math.ceil((height + 2 * r) / r));
    if (this.xs.length < count) {
      // Grown with a little room, so a catalogue that gains stars does not reallocate on every frame.
      const size = Math.ceil(count * 1.25);
      this.xs = new Float64Array(size);
      this.ys = new Float64Array(size);
      this.cellOf = new Int32Array(size);
    }
    const cells = this.cols * this.rows;
    if (this.start.length < cells + 1) this.start = new Int32Array(cells + 1);
    else this.start.fill(0, 0, cells + 1);
    const start = this.start;
    const out: Place = { x: 0, y: 0 };
    let kept = 0;
    for (let row = 0; row < count; row++) {
      place(row, out);
      this.xs[row] = out.x;
      this.ys[row] = out.y;
      // Written so that NaN fails every test and the star is left out.
      if (out.x >= -r && out.x <= width + r && out.y >= -r && out.y <= height + r) {
        const cx = Math.min(this.cols - 1, Math.floor((out.x + r) / r));
        const cy = Math.min(this.rows - 1, Math.floor((out.y + r) / r));
        const cell = cy * this.cols + cx;
        this.cellOf[row] = cell;
        start[cell + 1]++;
        kept++;
      } else this.cellOf[row] = -1;
    }
    for (let c = 0; c < cells; c++) start[c + 1] += start[c];
    if (this.items.length < kept) this.items = new Int32Array(Math.ceil(kept * 1.25));
    // Fill each cell in row order (so rows inside a cell are ascending); `start` is walked forward as a cursor, then restored.
    for (let row = 0; row < count; row++) {
      const cell = this.cellOf[row];
      if (cell >= 0) this.items[start[cell]++] = row;
    }
    for (let c = cells; c > 0; c--) start[c] = start[c - 1];
    start[0] = 0;
    this.count = count;
  }

  /** The row of the star under (x, y), or -1 for none (or when (x, y) is outside the map). */
  nearest(x: number, y: number): number {
    if (!(x >= 0 && x <= this.width && y >= 0 && y <= this.height)) return -1;
    const r = this.radius;
    const limit = r * r;
    const cx = Math.min(this.cols - 1, Math.floor((x + r) / r));
    const cy = Math.min(this.rows - 1, Math.floor((y + r) / r));
    const x0 = Math.max(0, cx - 1);
    const x1 = Math.min(this.cols - 1, cx + 1);
    const y0 = Math.max(0, cy - 1);
    const y1 = Math.min(this.rows - 1, cy + 1);
    const { xs, ys, items, start } = this;
    let best = -1;
    let bestD = limit;
    for (let gy = y0; gy <= y1; gy++) {
      // The three cells of one grid row are next to each other in `items`.
      const from = start[gy * this.cols + x0];
      const to = start[gy * this.cols + x1 + 1];
      for (let i = from; i < to; i++) {
        const row = items[i];
        const dx = xs[row] - x;
        const dy = ys[row] - y;
        const d = dx * dx + dy * dy;
        if (d < bestD || (d === bestD && (best === -1 ? d <= limit : row < best))) {
          best = row;
          bestD = d;
        }
      }
    }
    return best;
  }

  /**
   * The keyboard's move: from the place (x, y), the nearest star on the screen lying in the quarter
   * that the arrow points to (`dx`, `dy` is one of (1, 0), (-1, 0), (0, 1), (0, -1); y grows downwards),
   * not counting `skip`. "In the quarter" means within 45 degrees of the arrow's direction. -1 if there
   * is none. The nearest wins; an exact tie goes to the lower row. O(n): one look at every star.
   */
  inDirection(x: number, y: number, dx: number, dy: number, skip: number): number {
    let best = -1;
    let bestD = Infinity;
    for (let row = 0; row < this.count; row++) {
      const px = this.xs[row];
      const py = this.ys[row];
      if (row === skip || !(px >= 0 && px <= this.width && py >= 0 && py <= this.height)) continue;
      const along = (px - x) * dx + (py - y) * dy;
      const across = (px - x) * dy - (py - y) * dx;
      if (!(along > 0 && Math.abs(across) <= along)) continue;
      const d = along * along + across * across;
      if (d < bestD) {
        best = row;
        bestD = d;
      }
    }
    return best;
  }

  /** The star nearest the map's own point (x, y) wherever it is: where the keyboard begins. -1 for an empty sky. */
  nearestAnywhere(x: number, y: number): number {
    let best = -1;
    let bestD = Infinity;
    for (let row = 0; row < this.count; row++) {
      const px = this.xs[row];
      const py = this.ys[row];
      if (!(px >= 0 && px <= this.width && py >= 0 && py <= this.height)) continue;
      const d = (px - x) * (px - x) + (py - y) * (py - y);
      if (d < bestD) {
        best = row;
        bestD = d;
      }
    }
    return best;
  }

  /** How many stars the last `rebuild` was given. */
  get stars(): number {
    return this.count;
  }
}

/**
 * The slow, obvious search the grid is checked against: every star is looked at. Same rule:
 * nearest within `radiusPx` (a star exactly that far counts), an exact tie to the lower row.
 */
export function bruteForceNearest(xs: ArrayLike<number>, ys: ArrayLike<number>, x: number, y: number, radiusPx: number): number {
  let best = -1;
  let bestD = Infinity;
  for (let row = 0; row < xs.length; row++) {
    const dx = xs[row] - x;
    const dy = ys[row] - y;
    const d = dx * dx + dy * dy;
    if (d <= radiusPx * radiusPx && d < bestD) {
      best = row;
      bestD = d;
    }
  }
  return best;
}
