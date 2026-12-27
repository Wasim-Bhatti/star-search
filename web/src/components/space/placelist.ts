// Study tier: PLUMBING
//
// Which places the list on a galaxy's card has (Places.tsx). It stands apart, so that the card can ask whether there
// are any without fetching the list itself.
import type { FarGalaxy, Target } from "../../lib/space/engine";
import { codeOf, type Named } from "../../lib/space/farnames";
import type { Home } from "../../lib/space/models/invented";
import { spotsIn } from "../../lib/space/models/spots";
import { FAR_HOMES } from "./facts";

export type Place = { readonly name: string; readonly what: string; readonly target: Target };
/** What to call an imagined star that stands at a real place (realplaces.ts), by its target. */
export const SIGNS = new Map<string, Pick<Place, "name" | "what">>();
const HOMES = Object.keys(FAR_HOMES) as FarGalaxy[];

/** The galaxy that you look at or are in, if we have single stars of it. */
export function homeOf(t: Target, name: string): FarGalaxy | null {
  if (t.kind === "far") return t.in ?? null;
  return t.kind === "deep" || t.kind === "mark" ? (HOMES.find((h) => FAR_HOMES[h].name === `the ${name}`) ?? null) : null;
}
export const placesIn = (home: FarGalaxy, named: readonly Named[]): Place[] =>
  named.filter((n) => n.in === home).map((n) => ({ name: n.name, what: n.what, target: { kind: "listed", list: home, number: codeOf(n) } }));
/** The places that every galaxy has, each beside a star that we made up. */
export const spotsOf = (galaxy: number, home: Omit<Home, "apart">): Place[] =>
  spotsIn(home).map(({ what, size, cube }) => ({ name: "imagined", what, target: { kind: "invented", galaxy, size, cube } }));
