// Study tier: SUPPORTING
//
// What you have done and seen, kept in this browser alone: missions, kinds of things, and your best
// run in the "Which one?" game.
//
// Approach and trade-offs:
//   Local storage and no account: nothing to sign up for and nothing sent anywhere, at the price
//   that another device starts empty. What was kept is read as if a stranger had written it: only
//   names we know count, so an old or altered list does no harm.
import { MISSIONS } from "./missions";
import { KINDS } from "./kinds";

const KEPT = "star-search-logbook";
export type Logbook = { readonly missions: ReadonlySet<string>; readonly kinds: ReadonlySet<string>; readonly best: number };
export const EMPTY: Logbook = { missions: new Set(), kinds: new Set(), best: 0 };

export function readLogbook(kept: string | null): Logbook {
  try {
    const j = JSON.parse(kept ?? "null") as { missions?: unknown; kinds?: unknown; best?: unknown } | null;
    const known = (list: unknown, ids: ReadonlySet<string>): ReadonlySet<string> => new Set(Array.isArray(list) ? list.filter((x): x is string => typeof x === "string" && ids.has(x)) : []);
    return {
      missions: known(j?.missions, new Set(MISSIONS.map((m) => m.id))),
      kinds: known(j?.kinds, new Set(KINDS.map((k) => k.id))),
      best: typeof j?.best === "number" && Number.isInteger(j.best) && j.best > 0 && j.best < 10_000 ? j.best : 0,
    };
  } catch {
    return EMPTY; // not our list: start again
  }
}
export const writeLogbook = (l: Logbook): string => JSON.stringify({ missions: [...l.missions], kinds: [...l.kinds], best: l.best });

export function loadLogbook(): Logbook {
  try {
    return readLogbook(localStorage.getItem(KEPT));
  } catch {
    return EMPTY; // the browser's settings forbid it: count for this visit only
  }
}
export function saveLogbook(l: Logbook): void {
  try {
    localStorage.setItem(KEPT, writeLogbook(l));
  } catch {
    // why nothing: the space is full or forbidden, and the count is only for fun.
  }
}
