// Study tier: SUPPORTING
//
// Draws the dots: one small square for every usable point of the curve, where its time and
// brightness put it, and nothing else. Plain words: it puts each measurement on the chart
// as a dot, in the colour it is given, and never joins two dots, hides one, or moves one.
//
// THE RULE. Every usable point gets its own dot. There is no line between dots, so a gap in
// the data is an empty stretch of the chart. There is no averaging, no resampling and no
// "one dot per pixel column": when the screen has fewer pixel columns than the curve has
// points (2,000 points over about 240 to 380 px), dots overlap and the dot-covered area is
// the same as it would be with every point, so a dip of one point is as visible as a dip of
// fifty. A point with no usable measurement (`isUsable`) gets no dot.
//
// Approach and trade-offs:
//   Drawing every point is cheap (at most 2,000 small rectangles, measured in
//   `e2e/F5/lightcurve.spec.ts`) and is the only rule that cannot hide or invent a feature.
//   The alternatives were a line (it would join across gaps and suggest values between the
//   measurements), a line through the median of each pixel column (it would smooth), and the
//   minimum and maximum per pixel column (it hides nothing but draws no dot where the
//   measurements are, and needs more code); if a later release shows more than 2,000 points
//   the minimum and maximum per column is the rule to use, and a one-point dip must still
//   survive it. The cost of overlap is that where dots are dense the chart looks like a
//   band; the opacity (0.85) lets a denser stretch look a little brighter. Dots are 2 px
//   squares, centred on the point, in CSS pixels; the caller scales for the screen.
import { isUsable, type LightCurve } from "./read";
import type { Scales } from "./scales";

/** The side of a dot, in CSS pixels. */
export const DOT_PX = 2;
const DOT_OPACITY = 0.85;

/** The part of a canvas 2D context that the dots need, so tests can use a stand-in. */
export interface DotContext {
  fillStyle: string | CanvasGradient | CanvasPattern;
  globalAlpha: number;
  fillRect(x: number, y: number, width: number, height: number): void;
}

/** Draws one dot per usable point; returns how many dots it drew. Does not clear the canvas. */
export function drawDots(ctx: DotContext, curve: LightCurve, scales: Scales, colour: string): number {
  ctx.fillStyle = colour;
  ctx.globalAlpha = DOT_OPACITY;
  let drawn = 0;
  const half = DOT_PX / 2;
  for (let i = 0; i < curve.n; i++) {
    const t = curve.time[i] as number;
    const f = curve.flux[i] as number;
    if (!isUsable(t, f)) continue;
    ctx.fillRect(scales.x(t) - half, scales.y(f) - half, DOT_PX, DOT_PX);
    drawn++;
  }
  return drawn;
}
