// Study tier: SUPPORTING
//
// The chart's scales: where a time and a brightness land on the chart, and which days and
// which percentages get a label.
//
// THE RULE. Along the bottom: days since the first measurement, from day 0 to the last
// measurement, labelled at 1-2-5 steps (0.1 day up) that are at least 30 px apart. Up the
// side: brightness as a percentage of the star's usual brightness, from the lowest point to
// the highest, always including 100%, and nothing clipped. Labels are at whole-number
// percentages in 1-2-5 steps, 100% always one of them, at most three, at least 18 px apart.
//
// Approach and trade-offs:
//   The vertical range follows the data instead of a fixed window, so a star that changes by
//   2% and a star that dips to 60% both fill the chart, and the labels say which one a
//   visitor is looking at. The cost is that two charts side by side are not at the same
//   scale (the labels are the only guide), and one wild point stretches the whole axis,
//   because clipping it would hide a measurement, which this display never does. 100% is
//   always inside the range so "usual" is always visible, even if every point is above it. The
//   plot is inset by 3 px at the top and bottom so the extreme dots are not cut by the edge.
//   Day labels are thinned by width rather than by a fixed count, which gives "every other
//   day" on a narrow screen without a special case. The margins are the design's (`build-notes.md`,
//   F5: 40 px left for the percentages, 24 px at the bottom for the days).
//
// Cost: O(1) per point (`x` and `y` are one multiply and one add); the ticks are computed
// once per size.
import type { Extent } from "./summary";

export const MARGIN = { left: 40, right: 6, top: 8, bottom: 24 } as const;
/** Pixels kept free at the top and bottom of the plot so the extreme dots are whole. */
export const DOT_INSET = 3;
const MIN_DAY_LABEL_PX = 30;
const MIN_PERCENT_LABEL_PX = 18;
const MAX_PERCENT_LABELS = 3;
const PERCENT_STEPS = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000] as const;

export type Tick = { /** Days for the time axis; a fraction of the usual brightness for the other. */ value: number; label: string };

/** The smallest of 1, 2, 5, 10, 20, 50 ... (and tenths, hundredths) that is at least `want`. */
export function niceStep(want: number): number {
  const k = Math.floor(Math.log10(want));
  for (const m of [1, 2, 5, 10]) {
    const candidate = m * 10 ** k;
    if (candidate >= want * (1 - 1e-12)) return candidate;
  }
  return 10 ** (k + 1);
}

const tidy = (x: number) => Number(x.toFixed(6));

/** Labelled days from `d0` to `d1` over `plotWidth` pixels. */
export function dayTicks(d0: number, d1: number, plotWidth: number): Tick[] {
  if (!(d1 > d0)) return [{ value: d0, label: String(tidy(d0)) }];
  const step = Math.max(0.1, niceStep(MIN_DAY_LABEL_PX / (plotWidth / (d1 - d0))));
  const ticks: Tick[] = [];
  for (let i = Math.ceil(d0 / step - 1e-9); ; i++) {
    const value = tidy(i * step);
    if (value > d1 + 1e-9) break;
    ticks.push({ value, label: step < 1 ? value.toFixed(1) : String(value) });
  }
  return ticks;
}

/** The brightness range in percent: the data and 100%, at least one point wide. */
function percentDomain(fMin: number, fMax: number): [number, number] {
  let lo = Math.min(fMin, 1) * 100;
  let hi = Math.max(fMax, 1) * 100;
  if (hi - lo < 1) {
    const mid = (lo + hi) / 2;
    lo = mid - 0.5;
    hi = mid + 0.5;
  }
  return [lo, hi];
}

/** Labelled percentages for a brightness range over `plotHeight` pixels; see the rule above. */
export function percentTicks(fMin: number, fMax: number, plotHeight: number): Tick[] {
  const [lo, hi] = percentDomain(fMin, fMax);
  const usable = plotHeight - 2 * DOT_INSET;
  for (const step of PERCENT_STEPS) {
    if ((step / (hi - lo)) * usable < MIN_PERCENT_LABEL_PX) continue;
    const ticks: Tick[] = [];
    for (let p = Math.ceil(lo / step - 1e-9) * step; p <= hi + 1e-9; p += step) ticks.push({ value: p / 100, label: `${p}%` });
    if (ticks.length <= MAX_PERCENT_LABELS) return ticks;
  }
  return [{ value: 1, label: "100%" }];
}

export type Scales = {
  readonly width: number;
  readonly height: number;
  /** The plot's rectangle in chart pixels. */
  readonly plot: { readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number };
  /** Chart x for a time in days. */
  x(day: number): number;
  /** Chart y for a relative brightness (1 is usual). */
  y(flux: number): number;
  readonly xTicks: readonly Tick[];
  readonly yTicks: readonly Tick[];
};

/** The scales for a chart `width` by `height` px holding data inside `extent`. */
export function makeScales(extent: Extent, width: number, height: number): Scales {
  const plot = { x0: MARGIN.left, x1: width - MARGIN.right, y0: MARGIN.top, y1: height - MARGIN.bottom };
  if (plot.x1 - plot.x0 < 20 || plot.y1 - plot.y0 < 20) throw new RangeError(`a ${width} by ${height} chart has no room for its plot`);
  const d0 = Math.min(0, extent.tMin);
  const d1 = extent.tMax - d0 < 1e-9 ? d0 + 1 : extent.tMax;
  const [lo, hi] = percentDomain(extent.fMin, extent.fMax);
  const plotH = plot.y1 - plot.y0;
  return {
    width,
    height,
    plot,
    x: (day) => plot.x0 + ((day - d0) / (d1 - d0)) * (plot.x1 - plot.x0),
    y: (flux) => plot.y1 - DOT_INSET - ((flux * 100 - lo) / (hi - lo)) * (plotH - 2 * DOT_INSET),
    xTicks: dayTicks(d0, d1, plot.x1 - plot.x0),
    yTicks: percentTicks(extent.fMin, extent.fMax, plotH),
  };
}
