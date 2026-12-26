// Study tier: SUPPORTING
//
// How far you have come: the wonders you found, in the order you found them, how far each journey
// got, and the farthest you have been from home. Kept in this browser alone.
//
// Approach and trade-offs:
//   The order is kept because the Atlas joins your finds by a line, and so everybody draws a
//   constellation of their own. What was kept is read as if a stranger had written it: only names and
//   numbers that can be right count.
export type Progress = { readonly found: readonly string[]; /** For each journey, the last stop seen, counted from 1. */ readonly trips: Readonly<Record<string, number>>; readonly farLy: number };
export const NOWHERE: Progress = { found: [], trips: {}, farLy: 0 };
const [FOUND, TRIPS] = ["star-search-found", "star-search-trips"];
const plain = (text: string | null): unknown => {
  try {
    return JSON.parse(text ?? "null");
  } catch {
    return null; // not ours: start again
  }
};
export function readProgress(found: string | null, trips: string | null): Progress {
  const f = plain(found);
  const t = plain(trips) as { trips?: unknown; farLy?: unknown } | null;
  const pairs = typeof t?.trips === "object" && t.trips !== null ? Object.entries(t.trips).filter(([k, v]) => /^[a-z]{1,20}$/.test(k) && Number.isInteger(v) && (v as number) > 0 && (v as number) < 50) : [];
  return {
    found: Array.isArray(f) ? [...new Set(f.filter((n): n is string => typeof n === "string" && n.length <= 80))].slice(0, 5000) : [],
    trips: Object.fromEntries(pairs) as Record<string, number>,
    farLy: typeof t?.farLy === "number" && t.farLy > 0 && t.farLy < 1e12 ? t.farLy : 0,
  };
}
/** Your finds that are still wonders of ours: the list may have changed since, or somebody may have altered what was kept. */
export const ours = (found: readonly string[], stories: { has(name: string): boolean }): readonly string[] => found.filter((n) => stories.has(n));
export function loadProgress(): Progress {
  try {
    return readProgress(localStorage.getItem(FOUND), localStorage.getItem(TRIPS));
  } catch {
    return NOWHERE; // the browser's settings forbid it: count for this visit only
  }
}
export function saveProgress(p: Progress): void {
  try {
    localStorage.setItem(FOUND, JSON.stringify(p.found));
    localStorage.setItem(TRIPS, JSON.stringify({ trips: p.trips, farLy: p.farLy }));
  } catch {
    // why nothing: the space is full or forbidden, and the count is only for fun.
  }
}
