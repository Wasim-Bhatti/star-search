// Study tier: SUPPORTING
//
// How many pixels to draw, from how long the last pictures took. If a device cannot keep up it gets
// fewer: a softer picture that moves beats a sharp one that sticks.
//
// Approach and trade-offs:
//   Going down is easy to decide: most of the last pictures came late. Going up again is harder. A
//   screen shows a new picture 60 times a second at most, so "in time" looks the same for a device
//   that is just able and for one that is bored. The only way to know is to try. So after some
//   smooth seconds we take one step up; if that makes the pictures late again soon, the step was too
//   high, and we wait twice as long before the next try. A slow patch (one heavy nebula, a video call
//   that ended) is thus forgotten in seconds, and a slow device is not teased for ever.
const LATE_MS = 27; // longer than one picture at 60 a second, shorter than two
/** Longer than this is a tab that slept or something loading, unless the drawing itself took most of it. */
const PAUSE_MS = 200;
/** A very slow picture counts as this many late ones at most, or a device with three a second would wait seven seconds for each step. */
const MOST_AT_ONCE = 5;
/** From here on nothing moves any more: two or three pictures a second. Three of them settle it, and one step then goes as far as three. One alone may be a new thing being made ready. */
const STUCK_MS = 400;
const MOST_WHEN_STUCK = 8;
const LOWEST = 0.5;
const STEP = 0.82;
const FIRST_WAIT_MS = 4000;
const LONGEST_WAIT_MS = 120_000;

export class Sharpness {
  /** The share of the screen's pixels, along each side, that we draw. */
  share = 1;
  private late = 0;
  private smooth = 0;
  private wait = FIRST_WAIT_MS;
  private raisedAt = -Infinity;

  /** Takes in how long it was from one picture to the next, and how much of that the drawing took. True when `share` changed. Cost: a few sums. */
  after(ms: number, now: number, drawing = 0): boolean {
    if (ms > PAUSE_MS && drawing < ms / 2) return false;
    const isLate = ms > LATE_MS;
    const kept = 0.93 ** Math.max(1, Math.min(ms > STUCK_MS ? MOST_WHEN_STUCK : MOST_AT_ONCE, ms / (2 * LATE_MS)));
    this.late = this.late * kept + (isLate ? 1 - kept : 0);
    this.smooth = isLate ? 0 : this.smooth + ms;
    if (this.late > 0.8 && this.share > LOWEST) {
      if (now - this.raisedAt < 2 * FIRST_WAIT_MS) this.wait = Math.min(LONGEST_WAIT_MS, this.wait * 2);
      this.share = Math.max(LOWEST, this.share * (ms > STUCK_MS ? STEP ** 3 : STEP));
      return this.changed();
    }
    if (this.share < 1 && this.smooth > this.wait) {
      this.share = Math.min(1, this.share / STEP);
      this.raisedAt = now;
      return this.changed();
    }
    return false;
  }
  private changed(): true {
    this.late = this.smooth = 0;
    return true;
  }
}

/**
 * May new cubes of stars rise slowly to their light (gl/crowd.ts) at this cost of a picture, in milliseconds? Only where
 * some 30 come in a second. On a slower machine nobody would see a rise, and the pictures it needs would hold up the cubes
 * still to come: on 2026-12-27 the far galaxies took over a minute instead of ten seconds.
 */
export const rises = (cost: number): boolean => cost < 34;
