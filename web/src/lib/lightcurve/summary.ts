// Study tier: SUPPORTING
//
// What is said about a light curve in words, from its own numbers and nothing else: how long
// it runs, its lowest and highest dots, the range the middle 9 in 10 dots fall in, where the
// measurements stop (gaps), how many points have no measurement, and the source line. This
// is the text alternative for a person who cannot see the chart, and the line under it.
//
// THE RULES. A point is "usable" if its time and flux are real numbers and its flux is above
// zero (`isUsable`); the others are counted and never drawn or used in a number. A GAP is a
// step between two neighbouring usable points of more than 3 times the typical step (the
// median step). The middle 9 in 10 is the 5th to the 95th percentile of the usable fluxes by
// the nearest-rank rule. Percentages use a tenth of a point when the whole curve moves by
// less than 10 points, and whole points otherwise.
//
// Approach and trade-offs:
//   These are descriptions of the data, not findings about the star: no dips, events,
//   periods or flares are named, because deciding what counts as one is a judgement that
//   belongs to the matching work (CORE, `src/starsearch/algorithms/`), not to a display.
//   A gap is any hole of more than 3 steps: a smaller factor would call ordinary scatter in
//   the groups a gap, a larger one would hide a lost orbit's worth of data. The fixtures'
//   own gaps (Algol's 2-day hole at day 10.7, Proxima Centauri's 5 days at day 8.3) are far
//   over any factor. Only the three longest gaps are named; the rest are counted. The source
//   line works out how many measurements each dot stands for from the file's own time steps
//   and the 2-minute cadence in the index, because the display files are cut into equal
//   groups (`lightcurve_files.py`), so "one dot every 2 minutes" would be wrong for them. It
//   does not say how a dot is worked out from its group, because the reader of the index
//   (F1) does not pass that on; see the report. Numbers are rounded and the 5th to 95th
//   range is nearest-rank, which is simple to check by hand.
import { isUsable, type LightCurve } from "./read";

/** A gap is a step of more than this many typical steps. */
export const GAP_FACTOR = 3;
const GAP_TOLERANCE = 1e-4; // the times are float32: a step of exactly 3 steps may come out a hair over
const MAX_NAMED_GAPS = 3;

export type Extent = { tMin: number; tMax: number; fMin: number; fMax: number };
export type Gap = { from: number; to: number };
export type Summary = {
  /** Points in the file. */
  n: number;
  usable: number;
  missing: number;
  /** Days from the first usable point to the last. */
  spanDays: number;
  lowest: { flux: number; day: number };
  highest: { flux: number; day: number };
  /** The 5th and 95th percentile of the usable fluxes. */
  low90: number;
  high90: number;
  /** The median step between neighbouring usable points, in days; null for one point. */
  stepDays: number | null;
  /** In time order. */
  gaps: Gap[];
};

/** The extent of the usable points, or null when there are none. */
export function extentOf(curve: LightCurve): Extent | null {
  let e: Extent | null = null;
  for (let i = 0; i < curve.n; i++) {
    const t = curve.time[i] as number;
    const f = curve.flux[i] as number;
    if (!isUsable(t, f)) continue;
    e = e === null ? { tMin: t, tMax: t, fMin: f, fMax: f } : { tMin: Math.min(e.tMin, t), tMax: Math.max(e.tMax, t), fMin: Math.min(e.fMin, f), fMax: Math.max(e.fMax, f) };
  }
  return e;
}

export function summarise(curve: LightCurve): Summary | null {
  const times: number[] = [];
  const fluxes: number[] = [];
  for (let i = 0; i < curve.n; i++) {
    const t = curve.time[i] as number;
    const f = curve.flux[i] as number;
    if (isUsable(t, f)) {
      times.push(t);
      fluxes.push(f);
    }
  }
  const usable = times.length;
  if (usable === 0) return null;

  let lo = 0;
  let hi = 0;
  fluxes.forEach((f, i) => {
    if (f < (fluxes[lo] as number)) lo = i;
    if (f > (fluxes[hi] as number)) hi = i;
  });
  const sorted = [...fluxes].sort((a, b) => a - b);
  const rank = (percent: number) => sorted[Math.min(usable - 1, Math.max(0, Math.ceil((usable * percent) / 100 - 1e-9) - 1))] as number;

  const steps: number[] = [];
  for (let i = 1; i < usable; i++) steps.push((times[i] as number) - (times[i - 1] as number));
  const ordered = [...steps].sort((a, b) => a - b);
  const stepDays = steps.length === 0 ? null : (ordered[Math.floor(ordered.length / 2)] as number);
  const gaps: Gap[] = [];
  if (stepDays !== null) {
    steps.forEach((s, i) => {
      if (s > GAP_FACTOR * stepDays * (1 + GAP_TOLERANCE)) gaps.push({ from: times[i] as number, to: times[i + 1] as number });
    });
  }

  return {
    n: curve.n,
    usable,
    missing: curve.n - usable,
    spanDays: (times[usable - 1] as number) - (times[0] as number),
    lowest: { flux: fluxes[lo] as number, day: times[lo] as number },
    highest: { flux: fluxes[hi] as number, day: times[hi] as number },
    low90: rank(5),
    high90: rank(95),
    stepDays,
    gaps,
  };
}

// ---- words -----------------------------------------------------------------------------

const withCommas = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const day = (d: number) => d.toFixed(1);
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

function duration(seconds: number): string {
  if (seconds >= 120 && Math.abs(seconds / 60 - Math.round(seconds / 60)) < 0.5) {
    const m = Math.round(seconds / 60);
    return `${m} ${plural(m, "minute", "minutes")}`;
  }
  if (seconds % 60 === 0 && seconds >= 60) {
    const m = seconds / 60;
    return `${m} ${plural(m, "minute", "minutes")}`;
  }
  const s = Math.round(seconds);
  return `${s} ${plural(s, "second", "seconds")}`;
}

/** "TESS, sector 18. Each dot stands for about 8 measurements, ..." (see the notes above). */
export function sourceLine(curve: LightCurve): string {
  const head = `TESS, sector ${curve.sector}.`;
  const s = summarise(curve);
  if (s === null || s.stepDays === null) return head;
  const stepSeconds = s.stepDays * 86400;
  const group = Math.round(stepSeconds / curve.cadenceS);
  if (group <= 1) return `${head} One dot for every measurement, one every ${duration(curve.cadenceS)}.`;
  return `${head} Each dot stands for about ${group} measurements, taken ${duration(curve.cadenceS)} apart, so there is one dot about every ${duration(Math.round(stepSeconds / 60) * 60)}.`;
}

/** The chart's short name: what it is, in one line. */
export function shortLabel(name: string, curve: LightCurve): string {
  const s = summarise(curve);
  return s === null ? `Brightness of ${name}, from TESS.` : `Brightness of ${name} over ${day(s.spanDays)} days, from TESS.`;
}

function gapSentence(gaps: Gap[]): string {
  const longest = [...gaps].sort((a, b) => b.to - b.from - (a.to - a.from)).slice(0, MAX_NAMED_GAPS).sort((a, b) => a.from - b.from);
  const named = longest.map((g) => `between day ${day(g.from)} and day ${day(g.to)}`);
  const list = named.length === 1 ? named[0] : named.length === 2 ? `${named[0]}, and ${named[1]}` : `${named.slice(0, -1).join(", ")}, and ${named.at(-1)}`;
  const rest = gaps.length - longest.length;
  const more = rest > 0 ? ` There ${plural(rest, "is", "are")} ${rest} more shorter ${plural(rest, "gap", "gaps")}.` : "";
  return `There are no measurements ${list}.${more}`;
}

/** The text alternative: what the chart shows, in plain words. */
export function describeCurve(name: string, curve: LightCurve): string {
  const s = summarise(curve);
  if (s === null) return `${name} has no usable measurements in this light curve, so nothing is drawn.`;
  const tenths = (s.highest.flux - s.lowest.flux) * 100 < 10;
  const pct = (f: number) => `${tenths ? (f * 100).toFixed(1) : String(Math.round(f * 100))}%`;
  const parts = [
    `Brightness of ${name} over ${day(s.spanDays)} days, measured by TESS in sector ${curve.sector}.`,
    `Each dot is one point of the light curve, and there are ${withCommas(s.usable)} of them.`,
  ];
  if (s.missing > 0) parts.push(`${s.missing} more ${plural(s.missing, "point", "points")} had no measurement and ${plural(s.missing, "is", "are")} not drawn.`);
  parts.push(
    "Brightness is shown as a percentage of the star's usual brightness, so 100% is usual.",
    `The middle 9 in 10 dots are between ${pct(s.low90)} and ${pct(s.high90)}.`,
    `The lowest dot is ${pct(s.lowest.flux)} on day ${day(s.lowest.day)}. The highest is ${pct(s.highest.flux)} on day ${day(s.highest.day)}.`,
  );
  if (s.gaps.length > 0) parts.push(gapSentence(s.gaps));
  return parts.join(" ");
}
