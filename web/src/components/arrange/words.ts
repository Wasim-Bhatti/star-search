// Study tier: PLUMBING
//
// Every word the arrangement bar, its sheet and the two charts show, in one place so they can be
// read together. The standard is Wasim's: "pure and simple even to a 12 year old". One idea a
// sentence, everyday words first, British spelling, no em dashes.
import type { ColourCounts, LightCounts } from "../../lib/arrange";

const n = (x: number): string => x.toLocaleString("en-GB");
const stars = (x: number): string => (x === 1 ? "1 star" : `${n(x)} stars`);

export const BAR = {
  group: "Arrange the stars",
  folded: "Arranged",
  openSheet: "Choose how the stars are arranged",
} as const;

export const SHEET = {
  title: "Arrange the stars",
  more: "More ways to arrange the stars will arrive as the data allows.",
} as const;

export const AXIS_TITLES = {
  colour: { across: "Temperature in kelvin, hot to cool", up: "True brightness, brighter is higher" },
  light: { across: "Period: time for one rise and fall", up: "Amplitude: size of the change" },
} as const;

/** Printed up the shaded band on How light changes. */
export const SLOW_BAND = "Too slow to measure in one 27-day sector";
export const SUN = "The Sun";
export const LOADING = "Getting the figures for this arrangement.";

/** "a, b, and c" for three or more, "a and b" for two, "a" for one. */
function sentenceList(parts: readonly string[]): string {
  if (parts.length <= 1) return parts.join("");
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}`;
}

/** The three short paragraphs under the bar for Colour and brightness. */
export function colourNotes(c: ColourCounts, estimated: number): string[] {
  const parts: string[] = [];
  const reasons: [number, string][] = [
    [c.noDistance, "with no known distance"],
    [c.noBrightness, "with no known brightness"],
    [c.noTemperature, "with no known temperature"],
  ];
  for (const [count, why] of reasons) if (count > 0) parts.push(parts.length === 0 ? `${stars(count)} ${why}` : `${n(count)} more ${why}`);
  if (c.offChart > 0) parts.push(parts.length === 0 ? `${stars(c.offChart)} beyond the edges of the chart` : `${n(c.offChart)} more beyond the edges of the chart`);
  const left = parts.length === 0 ? "Nothing is left out." : `Left out: ${sentenceList(parts)}.`;
  const how =
    "True brightness is the absolute magnitude: how bright a star would look from a standard distance. " +
    "A hollow ring means the distance is only rough, so the brightness is too." +
    (estimated > 0 ? ` A + marks ${stars(estimated)} whose temperature is a guess from the kind of star.` : "");
  return [`Showing ${n(c.shown)} of ${n(c.rows)} stars.`, left, how];
}

/** The short paragraphs under the bar for How light changes. */
export function lightNotes(c: LightCounts): string[] {
  if (c.withCurve === 0) return ["No star has a light curve yet."];
  const parts: string[] = [];
  if (c.noPeriod > 0) parts.push(`${n(c.noPeriod)} with no period measured yet`);
  if (c.tooSlow > 0) parts.push(`${n(c.tooSlow)} that repeat more slowly than 27 days`);
  if (c.offChart > 0) parts.push(`${n(c.offChart)} beyond the edges of the chart`);
  const left = parts.length === 0 ? "Nothing is left out." : `Left out: ${sentenceList(parts)}.`;
  const band =
    `The grey band is too slow to measure well, because each sector watches a star for only 27 days. ` +
    `${c.slowShaded > 0 ? `${stars(c.slowShaded)} are in it.` : "No star shown is in it."}`;
  return [`Showing ${n(c.shown)} of ${n(c.withCurve)} stars that have a light curve.`, left, band];
}
