// Study tier: PLUMBING
//
// Checks the glide's timing and its easing, and the one loop that runs every frame when a chart
// glides into another chart.
import { describe, expect, it } from "vitest";
import { GLIDE_MS, ease, lerpPositions, progress } from "./glide";

describe("the glide's clock", () => {
  it("takes about 800 milliseconds", () => {
    expect(GLIDE_MS).toBe(800);
  });
  it("is 0 at the start, 1 at the end, and stays inside that range outside it", () => {
    expect(progress(0, GLIDE_MS)).toBe(0);
    expect(progress(GLIDE_MS, GLIDE_MS)).toBe(1);
    expect(progress(-50, GLIDE_MS)).toBe(0);
    expect(progress(5000, GLIDE_MS)).toBe(1);
    expect(progress(400, GLIDE_MS)).toBe(0.5);
  });
  it("treats a duration of nothing as already finished", () => {
    expect(progress(0, 0)).toBe(1);
  });
});

describe("the easing", () => {
  it("starts and ends exactly, and is half way at half time", () => {
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    expect(ease(0.5)).toBeCloseTo(0.5, 12);
  });
  it("starts slowly and ends slowly: a tenth of the time moves far less than a tenth of the way", () => {
    expect(ease(0.1)).toBeLessThan(0.05);
    expect(ease(0.9)).toBeGreaterThan(0.95);
  });
  it("never goes backwards and is the same shape in both halves", () => {
    let last = -1;
    for (let i = 0; i <= 100; i++) {
      const t = i / 100;
      expect(ease(t)).toBeGreaterThanOrEqual(last);
      last = ease(t);
      expect(ease(t) + ease(1 - t)).toBeCloseTo(1, 12);
    }
  });
});

describe("gliding from one chart to another", () => {
  it("gives the start at 0, the end at 1, and a straight line between", () => {
    const a = Float32Array.from([0, 10, 100, -50]);
    const b = Float32Array.from([10, 30, 0, 50]);
    const out = new Float32Array(4);
    lerpPositions(a, b, 0, out);
    expect([...out]).toEqual([0, 10, 100, -50]);
    lerpPositions(a, b, 1, out);
    expect([...out]).toEqual([10, 30, 0, 50]);
    lerpPositions(a, b, 0.25, out);
    expect([...out]).toEqual([2.5, 15, 75, -25]);
  });
});
