// Study tier: PLUMBING
//
// Where the chart's rectangle sits on the map, and where each label along its edges goes. The
// map's own bars take the top 72 px and the bottom 64 px, the words above the chart take a fixed
// band, and the axis words take the left and the bottom, so the chart gets what is left. On a
// narrow chart every other label on the bottom axis is dropped so none overlap (build-notes.md,
// F6: "Charts keep their axis labels at 320 by dropping alternate ticks").
import type { Plot, Point } from "./place";
import {
  ABS_MAG_AXIS, AMPLITUDE_AXIS, PERIOD_AXIS, SLOW_PERIOD_D, TEMPERATURE_AXIS, along, ticksFor, type Axis, type AxisName, type Tick,
} from "./scales";

export type Size = { readonly width: number; readonly height: number };
export type ChartKind = "colour" | "light";

/** The top bar's height (`--bar-h`, 4.5rem) and the bottom bar with its gutter (44 px button, 20 px gutter). */
const TOP_BAR_PX = 72;
const BOTTOM_BAR_PX = 64;
/** The words above the chart: the counts (two lines on a wide map, three on a phone) and the "How to read this chart" line. */
const WORDS_ABOVE_WIDE_PX = 100;
const WORDS_ABOVE_NARROW_PX = 116;
/** Room for the labels and the title under the chart (28 + 26 px) and for the title and labels at its left. */
const AXIS_BELOW_PX = 54;
const AXIS_LEFT_WIDE_PX = 72;
const AXIS_LEFT_NARROW_PX = 52;
const RIGHT_WIDE_PX = 28;
const RIGHT_NARROW_PX = 16;
/** At 360 px and below the frame drops the "Illustrative" tag under the name, which pushes the words down this far. */
const TAG_DROP_PX = 20;
/** Bottom-axis labels need at least this much room each: "10 days" is about 46 px wide. */
const MIN_LABEL_GAP_PX = 56;

export function plotFor(size: Size): Plot {
  const narrow = size.width < 900;
  const phone = size.width < 600;
  const left = phone ? AXIS_LEFT_NARROW_PX : AXIS_LEFT_WIDE_PX;
  const right = phone ? RIGHT_NARROW_PX : RIGHT_WIDE_PX;
  const top = TOP_BAR_PX + (narrow ? WORDS_ABOVE_NARROW_PX : WORDS_ABOVE_WIDE_PX) + (size.width <= 360 ? TAG_DROP_PX : 0);
  const bottom = BOTTOM_BAR_PX + AXIS_BELOW_PX;
  return {
    left,
    top: Math.min(top, Math.max(0, size.height - bottom - 1)),
    width: Math.max(1, size.width - left - right),
    height: Math.max(1, size.height - top - bottom),
  };
}

/**
 * The indexes of the positions to keep so that neighbours are at least `minGap` apart: all of them,
 * or every second one, or every fourth, and so on. The first is always kept.
 */
export function thinTicks(positions: readonly number[], minGap: number): number[] {
  if (positions.length === 0) return [];
  for (let step = 1; ; step *= 2) {
    const kept: number[] = [];
    for (let i = 0; i < positions.length; i += step) kept.push(i);
    let fits = true;
    for (let k = 1; k < kept.length; k++) if (Math.abs(positions[kept[k]] - positions[kept[k - 1]]) < minGap) fits = false;
    if (fits || step >= positions.length) return kept;
  }
}

export type Placed = { readonly label: string; /** Pixels from the map's left (across) or top (up). */ readonly at: number };
export type ChartAxes = {
  across: Placed[];
  up: Placed[];
  /** Pixels from the map's left where the shaded "too slow" band starts, or null. */
  slowFrom: number | null;
  /** Where the Sun is, in pixels from the map's top left, or null. */
  sun: Point | null;
};

const place = (ticks: readonly Tick[], axis: Axis, start: number, length: number): Placed[] =>
  ticks.map((t) => ({ label: t.label, at: start + along(axis, t.value) * length }));

export function chartAxes(kind: ChartKind, plot: Plot): ChartAxes {
  const names: [AxisName, AxisName] = kind === "colour" ? ["temperature", "brightness"] : ["period", "amplitude"];
  const acrossAxis = kind === "colour" ? TEMPERATURE_AXIS : PERIOD_AXIS;
  const upAxis = kind === "colour" ? ABS_MAG_AXIS : AMPLITUDE_AXIS;
  const across = place(ticksFor(names[0]), acrossAxis, plot.left, plot.width);
  const keep = thinTicks(across.map((p) => p.at), MIN_LABEL_GAP_PX);
  return {
    across: keep.map((i) => across[i]),
    up: place(ticksFor(names[1]), upAxis, plot.top, plot.height),
    slowFrom: kind === "light" ? plot.left + along(PERIOD_AXIS, SLOW_PERIOD_D) * plot.width : null,
    sun: kind === "colour" ? { x: plot.left + along(TEMPERATURE_AXIS, 5772) * plot.width, y: plot.top + along(ABS_MAG_AXIS, 4.83) * plot.height } : null,
  };
}
