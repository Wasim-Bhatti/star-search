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

  /** Takes in how long one picture took. True when `share` changed. Cost: a few sums. */
  after(ms: number, now: number): boolean {
    if (ms > 200) return false; // a tab that slept, or something loading: says nothing about drawing
    const isLate = ms > LATE_MS;
    this.late = this.late * 0.93 + (isLate ? 0.07 : 0);
    this.smooth = isLate ? 0 : this.smooth + ms;
    if (this.late > 0.8 && this.share > LOWEST) {
      if (now - this.raisedAt < 2 * FIRST_WAIT_MS) this.wait = Math.min(LONGEST_WAIT_MS, this.wait * 2);
      this.share = Math.max(LOWEST, this.share * STEP);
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
