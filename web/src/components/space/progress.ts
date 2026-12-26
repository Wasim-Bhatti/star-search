// Study tier: PLUMBING
//
// The store of how far you have come (see `lib/guide/progress.ts`), shared by the card, the dock, the
// journeys and the Atlas, which are far apart on the page and arrive at different times.
import { useSyncExternalStore } from "react";
import { loadProgress, NOWHERE, saveProgress, type Progress } from "../../lib/guide/progress";

let state = loadProgress();
const listeners = new Set<() => void>();
const set = (next: Progress): void => {
  state = next;
  saveProgress(next);
  for (const tell of listeners) tell();
};
const now = (): Progress => state;
export const useProgress = (): Progress => useSyncExternalStore((tell) => { listeners.add(tell); return () => listeners.delete(tell); }, now);

export function markFound(name: string): void {
  if (!state.found.includes(name)) set({ ...state, found: [...state.found, name] });
}
/** Stop `at` of a journey was reached, counted from 1; one past the last stop means that its end was seen. */
export function markStop(journey: string, at: number): void {
  if (at > (state.trips[journey] ?? 0)) set({ ...state, trips: { ...state.trips, [journey]: at } });
}
export function markFar(ly: number): void {
  if (ly > state.farLy * 1.05) set({ ...state, farLy: ly });
}
export const forgetProgress = (): void => set(NOWHERE);
/** Has anybody been here before, as far as this browser knows? */
export const isNew = (): boolean => state.found.length === 0 && state.farLy === 0 && Object.keys(state.trips).length === 0;
