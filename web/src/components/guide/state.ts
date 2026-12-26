// Study tier: PLUMBING
//
// What the guide's parts share while the page is open: the logbook, the place whose sky is meant,
// and the tab that was open last. One small store, because the card, the panels at the bottom and the
// messages at the top all read it and are far apart on the page.
import { useSyncExternalStore } from "react";
import { fetchSource } from "../../lib/data";
import { GUIDE_BASE } from "../../lib/guide/articles";
import { loadLogbook, saveLogbook, type Logbook } from "../../lib/guide/logbook";
import { guessSpot, loadZones, type Spot, type Zones } from "../../lib/guide/tonight";

export const guideSource = fetchSource(GUIDE_BASE);
const PLACE = "star-search-place";

type State = { readonly logbook: Logbook; readonly spot: Spot | null; readonly zones: Zones | null; readonly tab: string };
let state: State = { logbook: loadLogbook(), spot: null, zones: null, tab: "story" };
const listeners = new Set<() => void>();
export function change(part: Partial<State>): void {
  state = { ...state, ...part };
  if (part.logbook !== undefined) saveLogbook(part.logbook);
  for (const tell of listeners) tell();
}
export const now = (): State => state;
export const useGuide = (): State => useSyncExternalStore((tell) => { listeners.add(tell); return () => listeners.delete(tell); }, now);

export const ownZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC";
/** The place chosen on an earlier visit, if what was kept still reads as one. */
export function readPlace(kept: string | null, zones: Zones): Spot | null {
  if (kept === null) return null;
  if (zones.has(kept)) return guessSpot(zones, kept);
  const m = /^(-?\d{1,2}(?:\.\d{1,2})?),(-?\d{1,3}(?:\.\d{1,2})?)$/.exec(kept);
  return m === null ? null : spotAt(Number(m[1]), Number(m[2]));
}
/** A place given by numbers; its times are told by this device's own clock. */
export function spotAt(lat: number, lon: number): Spot | null {
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return null;
  const word = (x: number, plus: string, minus: string): string => `${Math.abs(x).toLocaleString("en-GB", { maximumFractionDigits: 1 })}° ${x < 0 ? minus : plus}`;
  return { lat, lon, label: `${word(lat, "north", "south")}, ${word(lon, "east", "west")}`, zone: ownZone() };
}
export function choosePlace(spot: Spot, keep: string): void {
  change({ spot });
  try {
    localStorage.setItem(PLACE, keep);
  } catch {
    // why nothing: it is only forgotten at the next visit.
  }
}
let asked = false;
export function askPlace(): void {
  if (asked) return;
  asked = true;
  loadZones(guideSource).then((zones) => {
    let kept: string | null = null;
    try {
      kept = localStorage.getItem(PLACE);
    } catch {
      // forbidden by the browser's settings: guess again
    }
    change({ zones, spot: readPlace(kept, zones) ?? guessSpot(zones, ownZone()) });
  }, () => { asked = false; });
}
