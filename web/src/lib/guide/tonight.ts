// Study tier: SUPPORTING
//
// Tonight's list: which worlds, bright stars and famous far things stand clear of the horizon over
// a place this coming night, when each is highest, and what you need to see it.
//
// Approach and trade-offs:
//   The place is guessed from the time zone the browser tells every page, which names a city. That
//   can be a thousand kilometres off, and moves a star by some degrees and minutes: fine for "high in the
//   south at about ten", and one press corrects it. Asking the device for its exact place would
//   be better by little and would need a permission that this site has switched off for itself.
//   Nothing about the place leaves the browser.
import { daysSince2000 } from "../space/planets";
import { DataError, type Source } from "../data";
import type { Target } from "../space/engine";
import { aid, compass, nightAt, showing, toSky, worldInSky, type Night, type Place, type Showing, type SkyAt } from "./sky";
import { CLOUD_AID, HOLE_AID, SHINES, WORLD_AID, type World } from "./subject";

/** Where the list is for. `zone` gives the clock its times are told in. */
export type Spot = Place & { readonly label: string; readonly zone: string };

export type Zones = ReadonlyMap<string, Place>;
export function parseZones(json: unknown): Zones {
  const j = json as { format?: unknown; zones?: unknown } | null;
  if (j?.format !== "star-search-zones" || typeof j.zones !== "object" || j.zones === null) throw new DataError("zones.json", "format", "not the list of time zones");
  return new Map(Object.entries(j.zones).flatMap(([name, at]) =>
    /^[A-Za-z0-9_+/-]{3,40}$/.test(name) && Array.isArray(at) && at.length === 2 && Math.abs(Number(at[0])) <= 90 && Math.abs(Number(at[1])) <= 180
      ? [[name, { lat: Number(at[0]), lon: Number(at[1]) }] as const] : []));
}
export const loadZones = async (source: Source): Promise<Zones> => parseZones(await source.json("zones.json", 100_000));
export const cityOf = (zone: string): string => (zone.split("/").at(-1) ?? zone).replaceAll("_", " ");

/** The city of the browser's own time zone, or Greenwich where that says nothing about a place ("UTC"). */
export function guessSpot(zones: Zones, zone: string): Spot {
  const at = zones.get(zone);
  return at === undefined ? { lat: 51.5, lon: 0, label: "Greenwich", zone: "UTC" } : { ...at, label: cityOf(zone), zone };
}

export type Seen = { readonly target: Target; readonly name: string; readonly note: string; readonly aid: string; readonly show: Showing };
export type TonightList = { readonly night: Night; readonly worlds: readonly Seen[]; readonly stars: readonly Seen[]; readonly far: readonly Seen[] };

/** How much of the Moon's face is lit, from 0 to 1, and whether it is growing. */
export function moonFace(days: number): { readonly lit: number; readonly grows: boolean } {
  const [m, s] = [worldInSky("Moon", days), worldInSky("Sun", days)];
  const RAD = Math.PI / 180;
  const apart = Math.sin(m.dec * RAD) * Math.sin(s.dec * RAD) + Math.cos(m.dec * RAD) * Math.cos(s.dec * RAD) * Math.cos((m.ra - s.ra) * RAD);
  return { lit: (1 - apart) / 2, grows: (m.ra - s.ra + 360) % 360 < 180 };
}
export function moonWords(days: number): string {
  const { lit, grows } = moonFace(days);
  if (lit < 0.02) return "new, so you will not see it";
  if (lit > 0.98) return "full";
  return `${Math.round(lit * 100)}% lit and ${grows ? "growing" : "shrinking"}`;
}

const EVENING_WORLDS = ["Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"] as const;
const BRIGHT = 1.3;
export function tonight(w: World, spot: Place, now: number): TonightList | null {
  const night = nightAt(spot, now);
  if (night === null) return null;
  const seen = (target: Target, name: string, note: string, need: string, at: (days: number) => SkyAt): Seen[] => {
    const show = showing(at, spot, night);
    return show === null ? [] : [{ target, name, note, aid: need, show }];
  };
  const byHeight = (a: Seen, b: Seen): number => b.show.high - a.show.high;
  const middle = (night.from + night.to) / 2;
  const worlds = EVENING_WORLDS.flatMap((name) => {
    if (name === "Moon" && moonFace(middle).lit < 0.02) return [];
    return seen({ kind: "body", name }, name === "Moon" ? "The Moon" : name, name === "Moon" ? moonWords(middle) : "", WORLD_AID[name] ?? "", (d) => worldInSky(name, d));
  });
  const mag = w.stars.column("mag");
  const stars: Seen[] = [];
  for (let row = 0; row < w.stars.rows; row++) {
    const name = w.names?.proper[row] ?? "";
    if (!(mag[row] <= BRIGHT) || name === "" || !(w.stars.derived.distLy[row] > 0)) continue;
    const at = toSky(w.universe.starPlace(row));
    stars.push(...seen({ kind: "star", row }, name, "", aid(mag[row], false), () => at));
  }
  const far = w.space.index.landmarks.flatMap((m, index) => {
    const [shines, need] = [SHINES[m.name], HOLE_AID[m.name]];
    if (shines === undefined && need === undefined) return [];
    const at = toSky(m.at);
    return seen({ kind: "mark", index }, m.name, "", need ?? aid(shines!, true), () => at);
  });
  for (let index = 0, c = w.universe.cloud(0); c !== null; c = w.universe.cloud(++index)) {
    const need = CLOUD_AID[c.name];
    if (need === undefined) continue;
    const at = toSky(c.at);
    far.push(...seen({ kind: "nebula", index }, c.name, "", need, () => at));
  }
  return { night, worlds, stars: stars.sort(byHeight), far: far.sort(byHeight) };
}

/** "21:40", to the nearest five minutes, on the clocks of a zone. */
export function clockAt(days: number, zone: string): string {
  const ms = Math.round(((days + 10_957.5) * 86_400_000) / 300_000) * 300_000;
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone }).format(ms);
}
/** "Highest at 21:40, high in the south." */
export function whereWords(s: Showing, night: Night, zone: string): string {
  const how = s.high >= 75 ? "nearly overhead" : `${s.high >= 45 ? "high" : s.high >= 25 ? "halfway up" : "low"} in the ${compass(s.towards)}`;
  const edge = 0.004; // six minutes
  if (s.best - night.from < edge) return `Best as soon as it is dark, at ${clockAt(s.best, zone)}, ${how}.`;
  if (night.to - s.best < edge) return `Best just before dawn, at ${clockAt(s.best, zone)}, ${how}.`;
  return `Highest at ${clockAt(s.best, zone)}, ${how}.`;
}
export const nowInDays = (): number => daysSince2000(new Date());
