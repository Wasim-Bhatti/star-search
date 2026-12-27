// Study tier: SUPPORTING
//
// The card of a star that is really two: what goes round what, how often, and what we know of each.
//
// Approach and trade-offs:
//   Astronomers list these pairs in the Variable Star Index by how their light changes, so the
//   list says that there are two, not how big each is. The width and warmth in our star table were
//   worked out as if all the light came from one star. For a pair they describe neither, so this
//   card leaves the width out, and gives sizes only for the few pairs that were measured one by one.
//   A type with a colon is a doubtful one in that index, and the card then says "perhaps".
import type { Card } from "../../components/space/facts";
import type { Catalogue } from "../data";
import { KNOWN_PAIRS, knownCouple, mannerOf } from "../space/living";
import { sharedArea } from "../space/models/pair";

export const PAIR_COLUMNS = ["hip", "vsx_type", "vsx_period_d", "teff_k", "lum_lsun"] as const;
export type Pairing = { readonly days: number | null; /** Whether one hides the other, seen from here. */ readonly hides: boolean; readonly sure: boolean; readonly known: (typeof KNOWN_PAIRS)[number] | null };

/** What is known of the pair in this row; null for a star that nobody lists as one. */
export function pairOf(stars: Catalogue, row: number): Pairing | null {
  const hip = stars.column("hip")[row];
  if (Object.hasOwn(KNOWN_PAIRS, hip)) {
    const known = KNOWN_PAIRS[hip];
    const { pair } = knownCouple(known);
    return { days: known.days, hides: sharedArea(pair.hot, pair.cool, pair.tilt * (1 - Math.abs(pair.squash))) > 0, sure: true, known };
  }
  const type = stars.label("vsx_type", row);
  if (type === null || mannerOf(type) !== "pair") return null;
  const [first] = type.split("+");
  const days = stars.column("vsx_period_d")[row];
  return { days: days > 0 ? days : null, hides: !first.startsWith("ELL"), sure: !/[:|]/.test(first), known: null };
}

const about = (x: number, figures = 2): string => Number(x.toPrecision(figures)).toLocaleString("en-GB");
function every(days: number): string {
  if (days * 24 < 48) return `${about(days * 24)} hours`;
  return days < 1000 ? `${about(days, 3)} days` : `${about(days / 365.25)} years`;
}

/** `one` is the card it would have as a single star. */
export function pairCard(one: Card, stars: Catalogue, row: number): Card {
  const pair = pairOf(stars, row);
  if (pair === null) return one;
  const { days, known } = pair;
  const [kelvin, light] = [stars.column("teff_k")[row], stars.column("lum_lsun")[row]];
  const each = (i: 0 | 1): string => `about ${about(known!.wide[i])} times as wide as the Sun, with a surface of about ${about(known!.kelvin[i] - 273.15)} °C`;
  const dips = pair.hides ? " Seen from here, one passes in front of the other, and their light dips." : "";
  return {
    title: one.title,
    what: `${pair.sure ? "Two" : "Perhaps two"} stars, so close together that they look like one.`,
    lines: [
      ...(days === null ? (dips === "" ? [] : [dips.trim()]) : [`${pair.sure ? "They" : "If so, they"} go round each other once every ${every(days)}.${dips}`]),
      ...one.lines.filter((l) => / away\. /.test(l)),
      ...(known === null ? [] : [`One is ${each(0)}. The other is ${each(1)}.`]),
      ...(light > 1.4 ? [`Together they give out about ${about(light)} times as much light as the Sun.`] : []),
      ...(known === null && kelvin > 0 ? [`Their light, mixed, has the colour of a surface of about ${about(kelvin - 273.15)} °C.`] : []),
      ...one.lines.filter((l) => l.startsWith("We know of ")),
    ],
    honest: known === null
      ? "That there are two, and how long a round takes, is read from their light, by the Variable Star Index. Nobody we know of has measured each by itself. Their place and brightness are measured. Where we have no good light curve, the picture shows them as one star."
      : `Sizes, warmth and the time of a round: ${known.by}. Their place and brightness are measured.`,
  };
}
