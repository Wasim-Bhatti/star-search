// Study tier: SUPPORTING
//
// What is about to happen in the sky: eclipses and showers of shooting stars, soonest first, with who
// predicted each.
//
// Approach and trade-offs:
//   Eclipses are NASA's predictions, copied into a short table until 2030, and not our own sums: whether the
//   shadow falls on Spain or on the sea beside it takes a better Moon than ours. A test checks the
//   table against our orbits all the same, since a press on an eclipse sets the clock to it and the
//   picture must then show one. Showers come back when the Earth is at the same place on its orbit, so
//   their table holds that place (the Sun's longitude) and the day follows from it, right for every
//   year. How many you see depends on the Moon and on how high the place they seem to come from
//   climbs over your town, so both are worked out and said.
import { worldInSky, reach, type Place } from "./sky";
import { moonFace } from "./tonight";
import { daysSince2000 } from "../space/planets";

const day = (iso: string): number => daysSince2000(new Date(`${iso}Z`));
export type Eclipse = { readonly kind: "eclipse"; readonly of: "Sun" | "Moon"; readonly at: number; readonly how: "total" | "ring" | "part"; readonly where: string };
const sun = (at: string, how: Eclipse["how"], where: string): Eclipse => ({ kind: "eclipse", of: "Sun", at: day(at), how, where });
const moon = (at: string, how: Eclipse["how"], where: string): Eclipse => ({ kind: "eclipse", of: "Moon", at: day(at), how, where });
/** Fred Espenak's predictions for NASA. Times are those of the deepest moment. Eclipses in which the Moon only meets the Earth's half-shadow are left out: hardly anybody notices them. */
export const ECLIPSES: readonly Eclipse[] = [
  sun("2027-02-06T16:01", "ring", "Chile and Argentina"),
  sun("2027-08-02T10:08", "total", "southern Spain, North Africa and Arabia"),
  moon("2028-01-12T04:13", "part", "the Americas, Europe and Africa"),
  sun("2028-01-26T15:09", "ring", "Ecuador, Peru, Brazil, Portugal and Spain"),
  moon("2028-07-06T18:20", "part", "Europe, Africa, Asia and Australia"),
  sun("2028-07-22T02:57", "total", "Australia and New Zealand"),
  moon("2028-12-31T16:52", "total", "Europe, Africa, Asia and Australia"),
  sun("2029-01-14T17:14", "part", "North and Central America"),
  sun("2029-06-12T04:06", "part", "northern Europe, Greenland and Alaska"),
  moon("2029-06-26T03:22", "total", "the Americas, Europe and Africa"),
  sun("2029-07-11T15:37", "part", "the south of Chile and Argentina"),
  sun("2029-12-05T15:04", "part", "Antarctica and the far south of Chile"),
  moon("2029-12-20T22:42", "total", "the Americas, Europe, Africa and Asia"),
  sun("2030-06-01T06:29", "ring", "Greece, Turkey, Russia, China and Japan"),
  moon("2030-06-15T18:33", "part", "Europe, Africa, Asia and Australia"),
  sun("2030-11-25T06:52", "total", "southern Africa and Australia"),
];
const EFFECT = {
  Sun: { total: "The Moon covers the whole Sun, and day turns to dusk.", ring: "The Moon is a little too far away to cover the Sun, and leaves a ring of light round itself.", part: "The Moon takes a bite out of the Sun. Look only through proper eclipse glasses." },
  Moon: { total: "The whole Moon goes into the Earth's shadow and turns copper red.", ring: "", part: "The Earth's shadow takes a bite out of the Moon." },
} as const;
export const eclipseWords = (e: Eclipse): { readonly name: string; readonly say: string } => ({
  name: `${e.how === "total" ? "Total eclipse" : e.how === "ring" ? "Ring eclipse" : "Part eclipse"} of the ${e.of}`,
  say: EFFECT[e.of][e.how],
});

export type Shower = {
  readonly kind: "shower"; readonly name: string; /** The Sun's longitude at the peak, in degrees. */ readonly sun: number; readonly ra: number; readonly dec: number;
  /** Shooting stars an hour under a perfect sky, with the place they come from overhead. */ readonly most: number; readonly from: string;
};
/** The International Meteor Organization's calendar for 2026; parent bodies as in Wikipedia's list of meteor showers. */
export const SHOWERS: readonly Shower[] = [
  { kind: "shower", name: "Quadrantids", sun: 283.15, ra: 230, dec: 49, most: 80, from: "a small body, probably 2003 EH1" },
  { kind: "shower", name: "Lyrids", sun: 32.32, ra: 271, dec: 34, most: 18, from: "Comet Thatcher" },
  { kind: "shower", name: "Eta Aquariids", sun: 45.5, ra: 338, dec: -1, most: 50, from: "Halley's Comet" },
  { kind: "shower", name: "Southern Delta Aquariids", sun: 128, ra: 340, dec: -16, most: 25, from: "a comet that is not known for certain" },
  { kind: "shower", name: "Perseids", sun: 140, ra: 48, dec: 58, most: 100, from: "Comet Swift-Tuttle" },
  { kind: "shower", name: "Orionids", sun: 208, ra: 95, dec: 16, most: 20, from: "Halley's Comet" },
  { kind: "shower", name: "Leonids", sun: 235.27, ra: 152, dec: 22, most: 15, from: "Comet Tempel-Tuttle" },
  { kind: "shower", name: "Geminids", sun: 262.2, ra: 112, dec: 33, most: 150, from: "the asteroid Phaethon" },
  { kind: "shower", name: "Ursids", sun: 270.7, ra: 217, dec: 76, most: 10, from: "Comet Tuttle" },
];
const RAD = Math.PI / 180;
/** The Sun's longitude along the sky's yearly path, in degrees, counted from the spring point of 2000. */
export function sunLongitude(days: number): number {
  const { ra, dec } = worldInSky("Sun", days);
  const e = 23.4393 * RAD;
  const [y, x] = [Math.sin(ra * RAD) * Math.cos(e) + Math.tan(dec * RAD) * Math.sin(e), Math.cos(ra * RAD)];
  return ((Math.atan2(y, x) / RAD) + 360) % 360;
}
/** The next day, after `from`, on which the Sun stands at a longitude. It moves about a degree a day, so a few steps close in on it. */
export function whenSunAt(longitude: number, from: number): number {
  const ahead = (days: number): number => ((longitude - sunLongitude(days)) % 360 + 360) % 360;
  let at = from + ahead(from) * (365.2564 / 360);
  for (let i = 0; i < 5; i++) at += (((longitude - sunLongitude(at) + 540) % 360) - 180) * (365.2564 / 360);
  return at;
}

export type Coming = { readonly at: number; readonly what: Eclipse | Shower };
/** Everything in the tables that peaks between `now` and `months` later. What peaked in the last half day still counts as now. */
export function coming(now: number, months = 14): readonly Coming[] {
  const [from, to] = [now - 0.5, now + months * 30.44];
  return [
    ...ECLIPSES.filter((e) => e.at >= from && e.at <= to).map((what) => ({ at: what.at, what })),
    ...SHOWERS.map((what) => ({ at: whenSunAt(what.sun, from), what })).filter((c) => c.at <= to),
  ].sort((a, b) => a.at - b.at);
}
/** What a shower will be like from a place: how high the point climbs that they seem to come from, and what the Moon does to it. */
export function showerWords(s: Shower, at: number, p: Place | null): string {
  const high = p === null ? null : reach({ ra: s.ra, dec: s.dec }, p.lat).most;
  const { lit } = moonFace(at);
  const seen = high === null ? "" : high < 8 ? "From your place you will hardly see any." : high < 35 ? "From your place they come from low in the sky, so you will see fewer." : "Your place is a good one for it.";
  const glare = lit > 0.65 ? "Bright moonlight will hide the faint ones." : lit < 0.35 ? "The Moon will not get in the way." : "The Moon will be about half lit.";
  return [`Up to ${s.most} shooting stars an hour in a perfect sky.`, seen, glare, `They are crumbs of ${s.from}, burning up in our air.`].filter((x) => x !== "").join(" ");
}
/** "today", "tomorrow", "in 12 days", "in 7 months". */
export function untilWords(days: number): string {
  const d = Math.round(days);
  return d <= 0 ? "today" : d === 1 ? "tomorrow" : d < 60 ? `in ${d} days` : `in ${Math.round(d / 30.44)} months`;
}
