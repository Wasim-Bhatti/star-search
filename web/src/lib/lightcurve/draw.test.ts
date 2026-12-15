// Study tier: PLUMBING
//
// Specifies the drawing rule: ONE DOT FOR EVERY USABLE POINT, drawn where its time and
// brightness say, with nothing between them. No line joins two dots (so a gap in the data is
// an empty stretch of the chart), no dot is left out because the screen has fewer pixels
// than the curve has points, and no point is moved, averaged or resampled. Run against a
// fake canvas that writes down every call, so the tests need no browser; `e2e/F5` checks the
// same in real Chromium by reading pixels back.
import { describe, expect, it } from "vitest";
import { DOT_PX, drawDots, type DotContext } from "./draw";
import type { LightCurve } from "./read";
import { makeScales } from "./scales";
import { extentOf } from "./summary";

type Call = [string, ...number[]];
function fakeContext(): DotContext & { calls: Call[]; style: string[]; alpha: number[] } {
  const calls: Call[] = [];
  const style: string[] = [];
  const alpha: number[] = [];
  return {
    calls, style, alpha,
    set fillStyle(v: string) { style.push(v); },
    get fillStyle() { return style.at(-1) ?? ""; },
    set globalAlpha(v: number) { alpha.push(v); },
    get globalAlpha() { return alpha.at(-1) ?? 1; },
    fillRect(x: number, y: number, w: number, h: number) { calls.push(["fillRect", x, y, w, h]); },
  };
}
const curve = (time: number[], flux: number[]): LightCurve => ({ ticId: 1, sector: 1, cadenceS: 120, n: time.length, time: Float32Array.from(time), flux: Float32Array.from(flux) });
const scalesFor = (c: LightCurve, w = 424, h = 96) => makeScales(extentOf(c)!, w, h);

describe("drawDots", () => {
  it("draws exactly one dot for each usable point, and nothing else", () => {
    const c = curve([0, 1, 2, 3], [1, 0.9, 1.1, 1]);
    const ctx = fakeContext();
    expect(drawDots(ctx, c, scalesFor(c), "#fff")).toBe(4);
    expect(ctx.calls.map((x) => x[0])).toEqual(["fillRect", "fillRect", "fillRect", "fillRect"]);
  });
  it("draws all 2000 points of a curve that is wider than the chart: no point is left out", () => {
    const n = 2000;
    const c = curve(Array.from({ length: n }, (_, i) => i * 0.0125), Array.from({ length: n }, () => 1));
    const ctx = fakeContext();
    expect(drawDots(ctx, c, scalesFor(c, 288, 88), "#fff")).toBe(2000); // 2000 points over about 242 px
    expect(ctx.calls).toHaveLength(2000);
  });
  it("a dip of one point survives: a dot is drawn at the dip's own height", () => {
    const n = 1500;
    const f = Array.from({ length: n }, () => 1);
    f[700] = 0.4;
    const c = curve(Array.from({ length: n }, (_, i) => i * 0.0125), f);
    const s = scalesFor(c);
    const ctx = fakeContext();
    drawDots(ctx, c, s, "#fff");
    const dip = ctx.calls.filter((x) => Math.abs(x[2]! + DOT_PX / 2 - s.y(0.4)) < 1e-6);
    expect(dip).toHaveLength(1);
    expect(dip[0]![1]! + DOT_PX / 2).toBeCloseTo(s.x(700 * 0.0125), 6);
    expect(s.y(0.4)).toBeGreaterThan(s.y(1) + 40); // and it is far below the rest, not hidden in the line of dots
  });
  it("a one-point spike up survives too", () => {
    const f = Array.from({ length: 800 }, () => 1);
    f[300] = 1.8;
    const c = curve(Array.from({ length: 800 }, (_, i) => i * 0.03), f);
    const s = scalesFor(c);
    const ctx = fakeContext();
    drawDots(ctx, c, s, "#fff");
    expect(ctx.calls.some((x) => Math.abs(x[2]! + DOT_PX / 2 - s.y(1.8)) < 1e-3)).toBe(true);
  });
  it("puts each dot centred on its time and brightness", () => {
    const c = curve([0, 5, 10], [1, 0.8, 1.2]);
    const s = scalesFor(c);
    const ctx = fakeContext();
    drawDots(ctx, c, s, "#fff");
    c.time.forEach((t, i) => {
      expect(ctx.calls[i]![1]! + DOT_PX / 2).toBeCloseTo(s.x(t), 6);
      expect(ctx.calls[i]![2]! + DOT_PX / 2).toBeCloseTo(s.y(c.flux[i]!), 6);
    });
  });
  it("draws nothing for a missing point, a zero or a negative one, and does not draw a dot in its place", () => {
    const c = curve([0, 1, 2, 3, 4], [1, Number.NaN, 0, -2, 1]);
    const ctx = fakeContext();
    expect(drawDots(ctx, c, scalesFor(c), "#fff")).toBe(2);
    expect(ctx.calls).toHaveLength(2);
  });
  it("never joins dots: the context has no way to draw a line, and none is asked for", () => {
    const c = curve([0, 1, 20, 21], [1, 1, 1, 1]); // a long gap in the middle
    const ctx = fakeContext();
    drawDots(ctx, c, scalesFor(c), "#fff");
    expect(Object.keys(ctx).filter((k) => /line|stroke|path|arc|bezier/i.test(k))).toEqual([]);
    // the gap is empty space: no dot between the second and the third
    const xs = ctx.calls.map((x) => x[1]!).sort((a, b) => a - b);
    expect(xs[2]! - xs[1]!).toBeGreaterThan(300);
  });
  it("draws dots in the colour it is given, at one opacity, and dots are a few pixels square", () => {
    const c = curve([0, 1], [1, 1]);
    const ctx = fakeContext();
    drawDots(ctx, c, scalesFor(c), "rgb(237, 235, 230)");
    expect(ctx.style).toEqual(["rgb(237, 235, 230)"]);
    expect(ctx.alpha.length).toBeGreaterThan(0);
    expect(DOT_PX).toBeGreaterThanOrEqual(1.5);
    expect(DOT_PX).toBeLessThanOrEqual(3);
    expect(ctx.calls[0]!.slice(3)).toEqual([DOT_PX, DOT_PX]);
  });
  it("does not change the curve it draws", () => {
    const c = curve([0, 1, 2], [1, 0.5, 1]);
    const before = [...c.time, ...c.flux];
    drawDots(fakeContext(), c, scalesFor(c), "#fff");
    expect([...c.time, ...c.flux]).toEqual(before);
  });
});
