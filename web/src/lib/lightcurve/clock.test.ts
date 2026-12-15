// Study tier: PLUMBING
//
// Specifies the playhead's clock: one value, seconds, that every reader sees the same, and a
// pure rule from that value to where along the curve the playhead is. F9 will provide the
// shared clock; until then `localClock` stands behind the same interface.
import { describe, expect, it } from "vitest";
import { localClock, playheadFraction, type Clock } from "./clock";

describe("playheadFraction", () => {
  it("goes from 0 to 1 over the sweep and starts again", () => {
    expect(playheadFraction(0, 20)).toBe(0);
    expect(playheadFraction(5, 20)).toBe(0.25);
    expect(playheadFraction(19.5, 20)).toBeCloseTo(0.975, 12);
    expect(playheadFraction(20, 20)).toBe(0);
    expect(playheadFraction(45, 20)).toBe(0.25);
  });
  it("is never outside 0 up to 1, even for a negative time", () => {
    for (const t of [-0.001, -5, -20, -21, 1e9, 123456.789]) {
      const f = playheadFraction(t, 20);
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
    }
  });
  it("refuses a sweep that is not a positive number of seconds", () => {
    for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) expect(() => playheadFraction(1, bad)).toThrow(RangeError);
  });
  it("gives 0 for a time that is not a number rather than a position that is not a number", () => {
    expect(playheadFraction(Number.NaN, 20)).toBe(0);
  });
});

describe("the shared clock", () => {
  it("two readers of one clock see one time, so the playhead and the map's pulse are in step", () => {
    let seconds = 7.5;
    const clock: Clock = { now: () => seconds };
    const playhead = () => playheadFraction(clock.now(), 20);
    const pulse = () => (clock.now() % 20) / 20; // what the map's pulse would compute from the same clock
    expect(playhead()).toBe(pulse());
    seconds = 13;
    expect(playhead()).toBe(pulse());
  });
  it("the local clock moves forward and never backwards", () => {
    const a = localClock.now();
    const b = localClock.now();
    expect(b).toBeGreaterThanOrEqual(a);
    expect(Number.isFinite(a)).toBe(true);
  });
});
