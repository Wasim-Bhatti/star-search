// Study tier: SUPPORTING
//
// Plays made-up devices against the rule that picks how many pixels to draw.
// Approach and trade-offs: a device here is one number, the milliseconds a full picture costs it; the
// cost falls with the square of the share, and the screen never shows a picture sooner than 16.7 ms.
import { describe, expect, it } from "vitest";
import { Sharpness } from "./sharpness";

function play(rule: Sharpness, costMs: number, seconds: number, from = 0): { now: number; changes: number } {
  let now = from, changes = 0;
  while (now < from + seconds * 1000) {
    const ms = Math.max(1, Math.ceil((costMs * rule.share ** 2) / 16.7)) * 16.7;
    now += ms;
    if (rule.after(ms, now)) changes++;
  }
  return { now, changes };
}

describe("how many pixels we draw", () => {
  it("stays sharp on a device that keeps up", () => {
    const rule = new Sharpness();
    expect(play(rule, 12, 60).changes).toBe(0);
    expect(rule.share).toBe(1);
  });
  it("softens on a slow one until the picture moves, and never below half", () => {
    const rule = new Sharpness();
    play(rule, 24, 3);
    expect(24 * rule.share ** 2).toBeLessThan(17);
    const hopeless = new Sharpness();
    play(hopeless, 150, 60);
    expect(hopeless.share).toBe(0.5);
  });
  it("is sharp again within 20 seconds of a slow patch", () => {
    const rule = new Sharpness();
    const { now } = play(rule, 60, 5);
    expect(rule.share).toBeLessThan(0.7);
    play(rule, 10, 18, now);
    expect(rule.share).toBe(1);
  });
  it("does not keep trying on a device that cannot", () => {
    const rule = new Sharpness();
    const first = play(rule, 24, 60);
    const later = play(rule, 24, 300, first.now);
    expect(later.changes).toBeLessThan(8);
  });
  it("gives the slowest machines fewer pixels too, and within seconds", () => {
    const rule = new Sharpness();
    let now = 0;
    while (now < 12_000) {
      const ms = 400 * rule.share ** 2;
      now += ms;
      rule.after(ms, now, ms - 5);
    }
    expect(rule.share).toBe(0.5);
  });
  it("takes a machine with one picture a second far down after three pictures, and leaves one alone that stopped once", () => {
    const stuck = new Sharpness();
    expect([1, 2, 3].map((i) => stuck.after(1000, 1000 * i, 990))).toEqual([false, false, true]);
    expect(stuck.share).toBeLessThan(0.6);
    const once = new Sharpness();
    once.after(1000, 1000, 990);
    play(once, 12, 30, 1000);
    expect(once.share).toBe(1);
  });
  it("takes no notice of a file that took its time, however often", () => {
    const rule = new Sharpness();
    for (let i = 1; i < 50; i++) expect(rule.after(400, 400 * i, 20)).toBe(false);
    expect(rule.share).toBe(1);
  });
  it("takes no notice of one long pause", () => {
    const rule = new Sharpness();
    expect(rule.after(5000, 5000)).toBe(false);
    expect(rule.share).toBe(1);
  });
});
