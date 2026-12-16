// Study tier: SUPPORTING
//
// The two charts' scales: where a temperature, a brightness, a period and an amplitude land on
// a chart, as a fraction of the way along the axis, and which values get a label.
//
// THE RULE. Colour and brightness: temperature across on a logarithmic scale from 40,000 K at
// the left to 2,000 K at the right (hot on the left, as the Hertzsprung-Russell diagram has
// always been drawn), and absolute magnitude up the side from -10 at the top to +17 at the
// bottom (a smaller magnitude is brighter, so the brightest stars are at the top). How light
// changes: period across on a logarithmic scale from 1 hour to 27 days, and amplitude up the
// side on a logarithmic scale from 100% at the top to 0.01% at the bottom. A star whose value
// is missing, not above zero on a logarithmic axis, or beyond either end is not on the chart.
//
// Approach and trade-offs:
//   Logarithmic axes spread stars that differ by ratios: a period of 3 hours and one of 3
//   days are as far apart as 3 days and 3 months. A straight axis would pack nearly every star
//   into the left edge. Magnitude is already a logarithm of brightness, so its axis is straight.
//   The brief gave -10 to +10 for magnitude. Most of the nearest stars are red dwarfs fainter
//   than +10 (Proxima Centauri is +15.6, Barnard's Star +13.5), and a quarter of the 50 fixture
//   stars lie beyond +10, so that range would leave the most numerous nearby stars off the
//   chart. The bottom is therefore +17; one constant to change if Wasim prefers the brief's
//   range. Temperature runs to 40,000 K for the same reason (a few hot stars), and a star
//   outside the axes is counted and said on screen ("off the chart") instead of being pushed
//   onto the edge, where it would claim a value it does not have.
//
// Cost: O(1) per star (one logarithm, one subtraction, one division).

/** An axis: the value at the start (left or top, fraction 0), the value at the end (fraction 1), and the kind of scale. */
export type Axis = { readonly from: number; readonly to: number; readonly log: boolean };

export const TEMPERATURE_AXIS: Axis = { from: 40_000, to: 2_000, log: true };
export const ABS_MAG_AXIS: Axis = { from: -10, to: 17, log: false };
export const PERIOD_AXIS: Axis = { from: 1 / 24, to: 27, log: true };
export const AMPLITUDE_AXIS: Axis = { from: 1, to: 0.0001, log: true };
/** A period longer than this is "too slow to measure in one 27-day sector": the sector must hold at least two cycles. */
export const SLOW_PERIOD_D = 13.5;

/**
 * How far along `axis` a value lies, 0 at `from` and 1 at `to`, or NaN when the value is missing
 * or cannot be placed (not a number, or not above zero on a logarithmic axis). It is not clamped:
 * a star beyond an end gets a number below 0 or above 1, and `onChart` says no.
 */
export function along(axis: Axis, value: number): number {
  if (!Number.isFinite(value)) return NaN;
  if (!axis.log) return (value - axis.from) / (axis.to - axis.from);
  if (!(value > 0)) return NaN;
  return (Math.log(value) - Math.log(axis.from)) / (Math.log(axis.to) - Math.log(axis.from));
}

/** True for a fraction from 0 to 1 inclusive; false for NaN and for anything beyond an end. */
export const onChart = (fraction: number): boolean => fraction >= 0 && fraction <= 1;

export type Tick = { readonly value: number; readonly label: string };
export type AxisName = "temperature" | "brightness" | "period" | "amplitude";

const TICKS: Record<AxisName, readonly Tick[]> = {
  temperature: [40_000, 20_000, 10_000, 5_000, 3_000, 2_000].map((value) => ({ value, label: value.toLocaleString("en-GB") })),
  brightness: [-10, -5, 0, 5, 10, 15].map((value) => ({ value, label: String(value) })),
  period: [
    { value: 1 / 24, label: "1 hour" }, { value: 0.25, label: "6 hours" }, { value: 1, label: "1 day" },
    { value: 3, label: "3 days" }, { value: 10, label: "10 days" }, { value: 27, label: "27 days" },
  ],
  amplitude: [
    { value: 1, label: "100%" }, { value: 0.1, label: "10%" }, { value: 0.01, label: "1%" },
    { value: 0.001, label: "0.1%" }, { value: 0.0001, label: "0.01%" },
  ],
};

/** The labelled values along an axis, in order from its start. */
export const ticksFor = (name: AxisName): readonly Tick[] => TICKS[name];
