// Study tier: SUPPORTING
//
// The wonders far outside our galaxy whose stories came with the thing itself and not from the
// Wikipedia list: single stars in other galaxies, and quasars.
//
// Approach and trade-offs:
//   Each of these files already holds one checked story for each thing, with its papers, and the card shows it.
//   Writing the same facts a second time into `facts.json` would let the two drift apart, so the wonders are made from
//   those files. Their place is given by a survey's number, since their row on the map moves with each build, and
//   the view looks the number up on arrival. So nothing here waits for the large files to come.
import type { Source } from "../data";
import { redshiftToLy } from "../open/table";
import type { Target } from "../space/engine";
import { codeOf, FAMOUS, parseNamed, type Named } from "../space/farnames";
import { loadQuasars, type FamousQuasar } from "../space/quasarstories";

export type Tale = { readonly name: string; readonly target: Target; readonly chapter: "abroad" | "quasars"; readonly ly: number; readonly facts: readonly { readonly says: string }[] };

/** A story as single sentences, so that one of them can be the riddle. */
const sentences = (story: string): { says: string }[] => story.split(/(?<=[.?!]) (?=[A-Z])/).map((says) => ({ says }));

export const talesOf = (stars: readonly Named[], quasars: readonly FamousQuasar[]): readonly Tale[] => [
  ...stars.map((s): Tale => ({ name: s.name, target: { kind: "listed", list: s.in, number: codeOf(s) }, chapter: "abroad", ly: s.ly, facts: sentences(s.story) })),
  ...quasars.map((q): Tale => ({ name: q.name, target: { kind: "listed", ...q.listed[0] }, chapter: "quasars", ly: redshiftToLy(q.redshift), facts: sentences(q.story) })),
];
export const loadTales = async (space: Source): Promise<readonly Tale[]> => {
  const [stars, quasars] = await Promise.all([space.json(FAMOUS, 100_000).then(parseNamed), loadQuasars(space)]);
  return talesOf(stars, quasars);
};
