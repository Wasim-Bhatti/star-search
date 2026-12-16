// Study tier: SUPPORTING
//
// Where every star goes on the two charts, and how many were left out and why. Given the
// columns, the chart's rectangle and the middle of the map, it fills one array of positions in
// pixels from the middle (the units the graphics card wants for the "next arrangement") and one
// array of 0 and 1 saying which stars are on the chart.
//
// Approach and trade-offs:
//   A star that is not on the chart still needs a position, because the graphics card holds
//   one for every star. It is given a point far off the map, so it leaves the screen during the
//   glide. (The brief says such stars fade; the renderer cannot fade one star yet, and that
//   change is written in the plan's hand-offs.) Each star left out is counted under one reason
//   only, the first that applies, so the counts add up to the whole catalogue and a visitor can
//   check the sums: no known distance, then no brightness, then no temperature, then off the
//   edge. Distance comes first because every number on the chart that needs it is only as good
//   as the distance. A rough distance stays on the chart (the renderer draws it hollow, so the
//   chart inherits the doubt, as the design says); an unknown one never does. The functions write
//   into arrays that the caller owns, so a resize allocates nothing.
//
// Cost: O(n) time for n stars, O(1) extra space.
import { DIST_UNKNOWN } from "../data/types";
import { ABS_MAG_AXIS, AMPLITUDE_AXIS, PERIOD_AXIS, SLOW_PERIOD_D, TEMPERATURE_AXIS, along, onChart } from "./scales";

/** The chart's rectangle, in CSS pixels from the top left of the map. */
export type Plot = { readonly left: number; readonly top: number; readonly width: number; readonly height: number };
export type Point = { readonly x: number; readonly y: number };

/** Where a star that is not on the chart is sent: this far from the middle of the map, in pixels. */
export const NO_POSITION_PX = 100_000;

function park(out: Float32Array, row: number, shown: Uint8Array): void {
  shown[row] = 0;
  out[2 * row] = NO_POSITION_PX;
  out[2 * row + 1] = NO_POSITION_PX;
}
function put(out: Float32Array, row: number, shown: Uint8Array, plot: Plot, middle: Point, fx: number, fy: number): void {
  shown[row] = 1;
  out[2 * row] = plot.left + fx * plot.width - middle.x;
  out[2 * row + 1] = plot.top + fy * plot.height - middle.y;
}

export type ColourInput = { teffK: Float32Array; absMag: Float32Array; distClass: Uint8Array };
export type ColourCounts = {
  rows: number;
  shown: number;
  noDistance: number;
  noBrightness: number;
  noTemperature: number;
  offChart: number;
};

export function placeColourAndBrightness(
  input: ColourInput, plot: Plot, middle: Point, out: Float32Array, shown: Uint8Array,
): ColourCounts {
  const n = input.teffK.length;
  const c: ColourCounts = { rows: n, shown: 0, noDistance: 0, noBrightness: 0, noTemperature: 0, offChart: 0 };
  for (let i = 0; i < n; i++) {
    if (input.distClass[i] === DIST_UNKNOWN) {
      c.noDistance++;
      park(out, i, shown);
      continue;
    }
    const fy = along(ABS_MAG_AXIS, input.absMag[i]);
    if (Number.isNaN(fy)) {
      c.noBrightness++;
      park(out, i, shown);
      continue;
    }
    const fx = along(TEMPERATURE_AXIS, input.teffK[i]);
    if (Number.isNaN(fx)) {
      c.noTemperature++;
      park(out, i, shown);
      continue;
    }
    if (!onChart(fx) || !onChart(fy)) {
      c.offChart++;
      park(out, i, shown);
      continue;
    }
    c.shown++;
    put(out, i, shown, plot, middle, fx, fy);
  }
  return c;
}

export type LightInput = { periodD: Float32Array; amplitude: Float32Array; hasCurve: Uint8Array };
export type LightCounts = {
  rows: number;
  /** Stars that have a light curve, shown or not. */
  withCurve: number;
  shown: number;
  /** Has a light curve but no period or no amplitude (or an amplitude of nothing) to place it by. */
  noPeriod: number;
  /** Has a period longer than the chart's 27 days. */
  tooSlow: number;
  /** Beyond any other edge. */
  offChart: number;
  /** Shown, and slower than 13.5 days: inside the shaded band. */
  slowShaded: number;
};

export function placeLightChanges(
  input: LightInput, plot: Plot, middle: Point, out: Float32Array, shown: Uint8Array,
): LightCounts {
  const n = input.periodD.length;
  const c: LightCounts = { rows: n, withCurve: 0, shown: 0, noPeriod: 0, tooSlow: 0, offChart: 0, slowShaded: 0 };
  for (let i = 0; i < n; i++) {
    if (input.hasCurve[i] === 0) {
      park(out, i, shown);
      continue;
    }
    c.withCurve++;
    const period = input.periodD[i];
    const fx = along(PERIOD_AXIS, period);
    const fy = along(AMPLITUDE_AXIS, input.amplitude[i]);
    if (Number.isNaN(fx) || Number.isNaN(fy)) {
      c.noPeriod++;
      park(out, i, shown);
    } else if (fx > 1) {
      c.tooSlow++;
      park(out, i, shown);
    } else if (!onChart(fx) || !onChart(fy)) {
      c.offChart++;
      park(out, i, shown);
    } else {
      c.shown++;
      if (period > SLOW_PERIOD_D) c.slowShaded++;
      put(out, i, shown, plot, middle, fx, fy);
    }
  }
  return c;
}

/**
 * The stars to mark with a "+": on the chart, and with a temperature that was estimated from the
 * kind of star. Returns pairs of x and y in pixels from the top left of the map.
 */
export function estimatedMarks(shown: Uint8Array, estimate: Uint8Array, positions: Float32Array, middle: Point): Float32Array {
  let count = 0;
  for (let i = 0; i < shown.length; i++) if (shown[i] === 1 && estimate[i] === 1) count++;
  const out = new Float32Array(count * 2);
  let k = 0;
  for (let i = 0; i < shown.length; i++) {
    if (shown[i] === 1 && estimate[i] === 1) {
      out[k++] = positions[2 * i] + middle.x;
      out[k++] = positions[2 * i + 1] + middle.y;
    }
  }
  return out;
}
