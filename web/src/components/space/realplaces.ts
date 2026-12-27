// Study tier: SUPPORTING
//
// Real places inside another galaxy: a cloud or a cluster is a thing to fly to, and anything else has a star that you stand beside there.
//
// Approach and trade-offs:
//   A place is known by its direction from the Earth, and models/placed.ts finds where that lies in the galaxy. Clouds, wrecks and
//   clusters are drawn there (models/sites.ts). At the other places nothing is left to see. What you see there is a star that we made up, since nobody has a list of the stars around it. The place is what people came
//   for, so its name goes on the card, and the list says which of the two is real.
//   Two places can lie so near each other that the same star stands for both (R136 is in the middle of the Tarantula
//   Nebula). Then the one that was pressed last counts, which is why `SIGNS` holds a name and not only a star.
import { fetchSource } from "../../lib/data";
import { BLASTS, beside, isSite, parseBlasts, parsePlaces, PLACES, placesOf, standsAt, type RealPlace } from "../../lib/space/models/placed";
import type { GalaxyModel } from "../../lib/space/models/show";
import { SPACE_BASE } from "../../lib/space/universe";
import { SIGNS, type Place } from "./placelist";

export type Real = Place & { readonly real: RealPlace; /** Whether the depth follows from the galaxy's disc. If not, it is a guess. */ readonly sure: boolean };
type Lists = readonly [ReturnType<typeof parsePlaces>, ReturnType<typeof parseBlasts>];

let asked: Promise<Lists> | null = null;
export const bringReal = (): Promise<Lists> => {
  const from = fetchSource(SPACE_BASE);
  return (asked ??= Promise.all([from.json(PLACES, 200_000).then(parsePlaces), from.json(BLASTS, 200_000).then(parseBlasts)] as const).catch((e: unknown) => { asked = null; throw e; }));
};

/** Those of one galaxy, the ones with a story first. A place outside the galaxy has no star near it, and is left out. */
export function realIn(model: GalaxyModel, name: string, [told, blasts]: Lists): Real[] {
  return placesOf(name, told, blasts).flatMap((real, index): Real[] => {
    const { at, sure } = standsAt(model, real);
    if (isSite(real)) return [{ name: real.name, what: real.what, target: { kind: "site", galaxy: model.index, index }, real, sure }];
    const star = beside(model, at, real.kind);
    return star === null ? [] : [{ name: real.name, what: real.what, target: { kind: "invented", galaxy: model.index, ...star }, real, sure }];
  });
}
/** Puts up the name of each place at its star. True if there was a new one. */
export function putUp(places: readonly Real[]): boolean {
  const fresh = places.filter((p) => p.target.kind === "invented" && !SIGNS.has(JSON.stringify(p.target)));
  for (const p of fresh.reverse()) SIGNS.set(JSON.stringify(p.target), p); // backwards: where two share a star, the first of the list is meant
  return fresh.length > 0;
}
/** What is real here and what is ours, in one breath. */
export const honestWords = (p: Real): string =>
  p.target.kind === "site" ? (p.sure ? "This place is real, and stands where its direction from the Earth meets the galaxy's disc." : "This place is real, and so is its direction from the Earth. How deep in the galaxy it lies is our guess.")
  : p.sure ? "This place is real. The star in front of you is imagined, and stands near it."
    : "This place is real, and so is its direction from the Earth. How deep in the galaxy it lies is our guess, and the star in front of you is imagined.";
