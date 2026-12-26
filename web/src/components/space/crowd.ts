// Study tier: SUPPORTING
//
// Says in one sentence how crowded it is where you are, so that a void feels like one.
//
// Approach and trade-offs:
//   "Empty" means nothing without "compared with what", so each sentence names its yardstick: the
//   stars round the Sun, or the universe as a whole. Three cases look equally black on the screen and are kept
//   apart in words: a void, a place that is as full as any other, and a place that no survey has
//   looked at, of which we say only that. Between stars the numbers come from a smooth law and not from
//   a count, so they are rounded and called "about".
import { formatLy } from "../../lib/render";
import { CROWD, VOID } from "../../lib/space/crowding";
import type { Around, FarGalaxy } from "../../lib/space/engine";
import { FAR_HOMES } from "./facts";

const times = (x: number): string => (x >= 10 ? String(Number(x.toPrecision(1))) : x.toFixed(x < 2 ? 1 : 0));
/** "1 in 20". */
const oneIn = (x: number): string => `1 in ${Number((1 / x).toPrecision(1)).toLocaleString("en-GB")}`;

export function crowdWords(a: Around): string | null {
  if (a.scale === "system") return null; // beside a star, the star is the news
  if (!a.known) return "Too few galaxies are measured here to say how crowded it is.";
  if (a.scale === "far stars") return `In ${FAR_HOMES[a.name as FarGalaxy].name}. ${a.nearestLy === null ? "" : `The nearest star on our map is ${formatLy(a.nearestLy)} light years off. `}Most stars here are too faint for us to see.`; // so nobody can count them
  if (a.ratio === null) return null;
  const near = a.nearestLy === null ? "" : ` The nearest ${a.scale === "stars" ? "star" : "galaxy"} on our map is ${formatLy(a.nearestLy)} light years off.`;
  if (a.scale === "galaxies") {
    if (a.ratio < VOID) return `This is a void: for every 100 galaxies elsewhere, about ${Math.max(1, Math.round(a.ratio * 100))} here.${near}`;
    if (a.ratio > CROWD) return `Crowded: about ${times(a.ratio)} times as many galaxies here as usual.`;
    return "About as many galaxies here as anywhere.";
  }
  const place = a.name === null ? "" : `In the ${a.name}. `;
  if (a.ratio < 0.001) return `Almost no stars out here.${near}`;
  if (a.ratio >= 0.4 && a.ratio < 0.6) return `${place}About half as many stars here as round the Sun.`;
  if (a.ratio < 0.6) return `${place}Lonely: about ${oneIn(a.ratio)} of the stars there are round the Sun.`;
  if (a.ratio > 1.6) return `${place}Crowded: about ${times(a.ratio)} times as many stars here as round the Sun.`;
  return `${place}About as many stars here as round the Sun.`;
}

/** How many of its 20 dots the little picture shows: 5 for "as usual", and never none where something is known. */
export const crowdDots = (ratio: number): number => Math.min(20, Math.max(1, Math.round(5 * ratio ** 0.45)));
