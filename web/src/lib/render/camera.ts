// Study tier: PLUMBING
//
// The camera for the "Around us" map. The Earth is fixed at the centre of the map area and
// the only thing that changes is one number: how many pixels stand for one light year. Every
// frame is a plain linear map from light years to pixels (no perspective, no curve), which
// is what makes the scale bar true. Zoom is exponential: the number that is animated is the
// logarithm of the reach, so each wheel tick or button press multiplies the distance by the
// same factor wherever you are.
//
// "Reach" is the distance in light years that the view circle stands for. The view circle is
// the biggest circle that fits in the map area with room for the bars and the outer ring.
// The ladder, the rings and the scale bar are all computed from it (`scale.ts`).

export type Viewport = { readonly width: number; readonly height: number };

export type Layout = {
  /** The Earth's place on the screen, in CSS pixels from the top left. */
  readonly cx: number;
  readonly cy: number;
  /** Radius in pixels of the view circle: this many pixels stand for `reachLy`. */
  readonly radiusPx: number;
  /** Radius in pixels of the outer "direction only" ring. It does not change with zoom. */
  readonly outerRingPx: number;
};

/** Where the outer ring sits, as a multiple of the view circle's radius. */
export const OUTER_RING_FACTOR = 1.14;
/** What the first screen shows: the nearest dozen stars (Tau Ceti is 11.9 light years away). */
export const START_REACH_LY = 12;
/** The camera goes from just inside the nearest star to just past the oldest light (45 billion). */
export const MIN_REACH_LY = 3;
export const MAX_REACH_LY = 5e10;
/** "Travel outward" goes ten times farther. */
export const TRAVEL_FACTOR = 10;

/**
 * The view circle's radius from the screen size: it must leave room for the outer ring at
 * the sides (8 px spare) and for the top bar, the caption and the bottom bar (110 px) above
 * and below, and is never smaller than 96 px.
 */
export function layoutFor(vp: Viewport): Layout {
  const byWidth = (vp.width / 2 - 8) / OUTER_RING_FACTOR;
  const byHeight = vp.height / 2 - 110;
  const radiusPx = Math.max(96, Math.min(byWidth, byHeight));
  return { cx: vp.width / 2, cy: vp.height / 2, radiusPx, outerRingPx: radiusPx * OUTER_RING_FACTOR };
}

/** Pixels per light year when the view circle stands for `reachLy`. */
export function pxPerLyFor(layout: Layout, reachLy: number): number {
  return layout.radiusPx / reachLy;
}

export function clampReach(reachLy: number): number {
  return reachLy < MIN_REACH_LY ? MIN_REACH_LY : reachLy > MAX_REACH_LY ? MAX_REACH_LY : reachLy;
}

/** How quickly the view catches up with where it is going: a time constant, in milliseconds. */
const GLIDE_MS = 120;
/** Closer than this (in the logarithm of the reach) counts as arrived: 0.01%. */
const ARRIVED = 1e-4;

export class Camera {
  private vp: Viewport;
  private lay: Layout;
  private reach: number;
  private target: number;
  private readonly reduced: boolean;
  /** Set when a reduced-motion jump has moved the view and the caller has not been told. */
  private jumped = false;

  constructor(viewport: Viewport, reachLy: number = START_REACH_LY, reducedMotion = false) {
    this.vp = viewport;
    this.lay = layoutFor(viewport);
    this.reach = this.target = clampReach(reachLy);
    this.reduced = reducedMotion;
  }

  get layout(): Layout {
    return this.lay;
  }
  get reachLy(): number {
    return this.reach;
  }
  get targetReachLy(): number {
    return this.target;
  }
  get pxPerLy(): number {
    return this.lay.radiusPx / this.reach;
  }
  get viewport(): Viewport {
    return this.vp;
  }

  /** The window changed size: the reach stays, the number of pixels per light year changes. */
  setViewport(viewport: Viewport): void {
    this.vp = viewport;
    this.lay = layoutFor(viewport);
  }

  /** Go `factor` times farther (above 1) or nearer (below 1) than the place being moved to. */
  zoomBy(factor: number): void {
    this.aim(clampReach(this.target * factor));
  }

  /** The "Travel outward" button: ten times farther, up to the ladder's top. */
  travelOutward(): void {
    this.zoomBy(TRAVEL_FACTOR);
  }

  /** Aim for an exact reach. `jump` arrives at once (no glide). */
  goTo(reachLy: number, jump = false): void {
    const r = clampReach(reachLy);
    if (jump) this.reach = this.target = r;
    else this.aim(r);
  }

  private aim(target: number): void {
    this.target = target;
    if (this.reduced && target !== this.reach) {
      this.reach = target;
      this.jumped = true;
    }
  }

  /**
   * Moves the view `dtMs` milliseconds closer to where it is going. Returns true if the
   * reach changed, so the caller knows to draw again.
   */
  step(dtMs: number): boolean {
    if (this.jumped) {
      this.jumped = false;
      return true;
    }
    if (this.reach === this.target) return false;
    // The gap is measured in logarithms: one step is the same ratio wherever the view is.
    const gap = Math.log(this.target / this.reach);
    if (Math.abs(gap) < ARRIVED) {
      this.reach = this.target;
      return true;
    }
    // Close a fixed fraction of the gap each millisecond (exponential approach), so the
    // glide takes the same time at every frame rate.
    this.reach *= Math.exp(gap * (1 - Math.exp(-dtMs / GLIDE_MS)));
    return true;
  }
}
