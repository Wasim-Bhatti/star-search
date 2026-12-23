// Study tier: PLUMBING
//
// The ten stars whose light is most like one star's, as rows of the catalogue.
import { loadMatches, type Catalogue, type Matches, type Source } from "../../lib/data";

export type Alike = {
  /** The star they are like. */
  readonly row: number;
  /** Closest in light first. */
  readonly rows: readonly number[];
  readonly illustrative: boolean;
};

const files = new WeakMap<Source, Promise<Matches>>();

/** Null when the star has no fingerprint: its light did not repeat clearly enough. Needs `tic_id` loaded. */
export async function starsLike(stars: Catalogue, source: Source, row: number): Promise<Alike | null> {
  let file = files.get(source);
  if (file === undefined) {
    file = loadMatches(source, (tic) => stars.rowOfTic(tic) !== undefined);
    file.catch(() => files.delete(source));
    files.set(source, file);
  }
  const all = await file;
  const found = all.byTic.get(stars.column("tic_id")[row]);
  if (found === undefined) return null;
  return { row, rows: found.matches.map((tic) => stars.rowOfTic(tic)!), illustrative: all.illustrative };
}
