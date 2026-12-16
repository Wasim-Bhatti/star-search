// Study tier: PLUMBING
//
// Names for groups of variable stars on the "How light changes" chart. The group comes from
// each star's VSX type (the International Variable Star Index's own label), and the name is the
// plain-English family it belongs to. A type this file does not know has no name, and its stars
// are still drawn: only the label is missing.
import type { Plot } from "./place";

const FAMILIES: readonly (readonly [RegExp, string])[] = [
  [/^E(?:A|B|W)?(?:\/|$)/, "Eclipsing pairs"],
  [/^ELL/, "Stretched pairs"],
  [/^(?:DCEP|CEP|CW|RV)/, "Cepheids"],
  [/^(?:DSCT|HADS|SXPHE)/, "Delta Scuti stars"],
  [/^RR/, "RR Lyrae stars"],
  [/^(?:SR|M$)/, "Slow pulsating giants"],
  [/^L/, "Irregular giants"],
  [/^(?:BY|ROT|RS)/, "Spotted stars"],
  [/^(?:ACYG|GCAS|SPB|BCEP)/, "Hot shimmering stars"],
];

/** The plain-English family of a VSX type such as "EA/SD", or null where there is none. */
export function familyOf(vsxType: string | null): string | null {
  if (vsxType === null || vsxType === "") return null;
  for (const [pattern, name] of FAMILIES) if (pattern.test(vsxType)) return name;
  return null;
}

/** A family, how many stars it has on the chart, and the middle of those stars as fractions 0 to 1 of the chart's width and height. */
export type RegionLabel = { readonly name: string; readonly count: number; readonly x: number; readonly y: number };
export type PlacedLabel = { readonly name: string; readonly x: number; readonly y: number };

const LINE_PX = 16;
const SIDE_GAP_PX = 6;

/**
 * Puts each name just above and to the right of its stars' middle, kept inside the chart, family
 * with the most stars first. A name that would overlap one already placed is left out. Positions
 * are in pixels from the chart's top left; `charPx` is a rough width of one letter.
 */
export function placeRegionLabels(labels: readonly RegionLabel[], chart: Pick<Plot, "width" | "height">, charPx: number): PlacedLabel[] {
  const placed: { name: string; x: number; y: number; w: number }[] = [];
  const byCount = [...labels].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  for (const l of byCount) {
    const w = l.name.length * charPx;
    const x = Math.max(0, Math.min(chart.width - w, l.x * chart.width + SIDE_GAP_PX));
    const y = Math.max(0, Math.min(chart.height, l.y * chart.height - LINE_PX));
    const clash = placed.some((p) => x < p.x + p.w && p.x < x + w && Math.abs(y - p.y) < LINE_PX);
    if (!clash) placed.push({ name: l.name, x, y, w });
  }
  return placed.map(({ name, x, y }) => ({ name, x, y }));
}
