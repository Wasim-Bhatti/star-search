// Study tier: SUPPORTING
//
// Where a thing stands in the sky over a place on the Earth: its constellation, when it is up on
// a night, and the time of year when it is best seen.
//
// Approach and trade-offs:
//   The sky turns once in 23 hours 56 minutes, so everything follows from one angle, the sidereal
//   time: how far the place on Earth has turned past the sky's zero line. Height above the horizon
//   is then one formula of spherical trigonometry. A night is walked through in steps of five
//   minutes instead of solving for rising and setting, because the walk cannot go wrong near the
//   poles, where things may never rise or never set, and five minutes is finer than anybody needs.
//   Left out: the bending of light by the air (half a degree at the horizon, nothing higher up), the
//   slow turn of the Earth's axis since 2000 (a third of a degree), and that the Moon looks up
//   to a degree lower from the ground than from the Earth's middle. Degrees are therefore rounded and times
//   are said to the nearest five minutes. For pointing a telescope, use an almanac.
//   Constellations are areas with borders drawn in 1930 along lines of the sky of 1875, so a
//   place is first turned back to that year and then looked up in Roman's table (1987).
import type { Vec3 } from "../space/frame";
import { bodyNamed, bodyPlace, fromSky } from "../space/worlds";

const RAD = Math.PI / 180;
export type Place = { readonly lat: number; readonly lon: number };
export type SkyAt = { readonly ra: number; readonly dec: number };
const wrap = (deg: number): number => ((deg % 360) + 360) % 360;

const [X, Y, Z] = [fromSky(0, 0), fromSky(90, 0), fromSky(0, 90)];
const along = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Right ascension and declination, in degrees, of a direction in the page's axes. */
export function toSky(v: Vec3): SkyAt {
  const [x, y, z] = [along(v, X), along(v, Y), along(v, Z)];
  return { ra: wrap(Math.atan2(y, x) / RAD), dec: Math.atan2(z, Math.hypot(x, y)) / RAD };
}
/** Where a world of the Solar System, or the Sun, stands as seen from the Earth's middle. */
export function worldInSky(name: string, days: number): SkyAt {
  const earth = bodyPlace(bodyNamed("Earth")!, days);
  const at: Vec3 = name === "Sun" ? [0, 0, 0] : bodyPlace(bodyNamed(name)!, days);
  return toSky([at[0] - earth[0], at[1] - earth[1], at[2] - earth[2]]);
}

/** How far the Earth has turned, in degrees, at longitude `lon` (east is positive); `days` since noon on 1 January 2000. */
export const siderealDeg = (days: number, lon: number): number => wrap(280.46062 + 360.98564737 * days + lon);
/** Height above the horizon and compass direction (0 north, 90 east), in degrees. */
export function above(s: SkyAt, p: Place, days: number): { readonly high: number; readonly towards: number } {
  const [h, d, f] = [(siderealDeg(days, p.lon) - s.ra) * RAD, s.dec * RAD, p.lat * RAD];
  const high = Math.asin(Math.max(-1, Math.min(1, Math.sin(d) * Math.sin(f) + Math.cos(d) * Math.cos(f) * Math.cos(h))));
  const towards = Math.atan2(-Math.cos(d) * Math.sin(h), Math.sin(d) * Math.cos(f) - Math.cos(d) * Math.sin(f) * Math.cos(h));
  return { high: high / RAD, towards: wrap(towards / RAD) };
}
const COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"] as const;
export const compass = (deg: number): string => COMPASS[Math.round(wrap(deg) / 45) % 8];

const STEP = 5 / 1440;
export type Night = { readonly from: number; readonly to: number };
/** With less than this left of a night, "tonight" means the next one. */
const TOO_LATE = 2 / 24;
/** The dark hours of the night that is under way, or else the next one; null where the Sun stays up or near the horizon all night. */
export function nightAt(p: Place, now: number): Night | null {
  const sun = (d: number): number => above(worldInSky("Sun", d), p, d).high;
  // The noon by the Sun before `now`: a night is counted from noon to noon.
  const noon = Math.floor(now + p.lon / 360) - p.lon / 360;
  for (const start of [noon, noon + 1]) {
    let [from, to] = [NaN, NaN];
    for (let d = start; d < start + 1; d += STEP) if (sun(d) < -9) {
      if (Number.isNaN(from)) from = d;
      to = d;
    }
    if (to > (from < now ? now + TOO_LATE : now)) return { from: Math.max(from, now), to };
  }
  return null;
}

/** Lower than this, houses, trees and thick air are in the way. */
export const LOW = 12;
export type Showing = { readonly from: number; readonly to: number; readonly best: number; readonly high: number; readonly towards: number };
/** When a thing stands clear of the horizon in a night, and when it is highest; null when it does not. */
export function showing(at: (days: number) => SkyAt, p: Place, night: Night): Showing | null {
  let out: { from: number; to: number; best: number; high: number; towards: number } | null = null;
  for (let d = night.from; d <= night.to; d += STEP) {
    const a = above(at(d), p, d);
    if (a.high < LOW) continue;
    if (out === null) out = { from: d, to: d, best: d, ...a };
    out.to = d;
    if (a.high > out.high) Object.assign(out, { best: d, ...a });
  }
  return out;
}
/** How high it ever gets, in degrees, and whether it ever sets. */
export function reach(s: SkyAt, lat: number): { readonly most: number; readonly least: number } {
  return { most: 90 - Math.abs(lat - s.dec), least: Math.abs(lat + s.dec) - 90 };
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;
/** The month in which it stands highest at about nine in the evening, by the Sun. */
export function eveningMonth(ra: number): string {
  // On about 22 September the sky's zero line is highest at midnight, and moves on by a degree a day.
  const day = wrap(ra - 135 - 180) * (365.25 / 360); // days after 22 September when `ra` is highest at 21:00
  const date = new Date(Date.UTC(2025, 8, 22) + day * 86_400_000);
  return MONTHS[date.getUTCMonth()];
}

/** What it takes to see something this bright. For a thing with a width its light is spread out, so it is harder than a star. */
export function aid(mag: number, wide: boolean): string {
  const m = wide ? mag + 1.5 : mag;
  if (m <= 3) return "You can see it with your own eyes, even from a town.";
  if (m <= 6) return "You can see it with your own eyes, from a dark place.";
  if (m <= 9.5) return "You need binoculars.";
  if (m <= 13) return "You need a small telescope and a dark place.";
  if (m <= 16) return "You need a large telescope, of the kind some amateurs own.";
  return "Only the telescopes of observatories show it.";
}

// ---- constellations -----------------------------------------------------------------------

export type Borders = readonly (readonly [from: number, to: number, dec: number, code: string])[];
export function parseBorders(json: unknown): Borders {
  const rows = (json as { format?: unknown; rows?: unknown } | null)?.format === "star-search-borders" ? (json as { rows?: unknown }).rows : null;
  if (!Array.isArray(rows) || rows.length !== 357) throw new Error("borders.json is not the table of constellation borders");
  return rows.map((r: unknown) => {
    if (!Array.isArray(r) || r.length !== 4 || !r.slice(0, 3).every((x) => typeof x === "number") || !Object.hasOwn(CONSTELLATIONS, String(r[3]))) throw new Error("borders.json has a wrong row");
    return r as unknown as Borders[number];
  });
}
/** The turn of the Earth's axis from 2000 back to 1875 (Newcomb's angles, as Roman 1987 gives the epoch). */
export function to1875({ ra, dec }: SkyAt): SkyAt {
  const T = -1.25; // centuries from 2000
  const s = 1 / 3600;
  const zeta = (2306.2181 * T + 0.30188 * T * T) * s * RAD;
  const z = (2306.2181 * T + 1.09468 * T * T) * s * RAD;
  const theta = (2004.3109 * T - 0.42665 * T * T) * s * RAD;
  const [a, d] = [ra * RAD + zeta, dec * RAD];
  const A = Math.cos(d) * Math.sin(a);
  const B = Math.cos(theta) * Math.cos(d) * Math.cos(a) - Math.sin(theta) * Math.sin(d);
  const C = Math.sin(theta) * Math.cos(d) * Math.cos(a) + Math.cos(theta) * Math.sin(d);
  return { ra: wrap((Math.atan2(A, B) + z) / RAD), dec: Math.atan2(C, Math.hypot(A, B)) / RAD };
}
export function constellation(s: SkyAt, borders: Borders): string {
  const { ra, dec } = to1875(s);
  const h = ra / 15;
  const row = borders.find(([from, to, low]) => dec >= low && h >= from && h < to);
  return CONSTELLATIONS[row?.[3] as keyof typeof CONSTELLATIONS] ?? "Octans"; // the last row is the south pole
}
export const CONSTELLATIONS = {
  And: "Andromeda", Ant: "Antlia", Aps: "Apus", Aqr: "Aquarius", Aql: "Aquila", Ara: "Ara", Ari: "Aries", Aur: "Auriga", Boo: "Boötes", Cae: "Caelum", Cam: "Camelopardalis",
  Cnc: "Cancer", CVn: "Canes Venatici", CMa: "Canis Major", CMi: "Canis Minor", Cap: "Capricornus", Car: "Carina", Cas: "Cassiopeia", Cen: "Centaurus", Cep: "Cepheus", Cet: "Cetus",
  Cha: "Chamaeleon", Cir: "Circinus", Col: "Columba", Com: "Coma Berenices", CrA: "Corona Australis", CrB: "Corona Borealis", Crv: "Corvus", Crt: "Crater", Cru: "Crux", Cyg: "Cygnus",
  Del: "Delphinus", Dor: "Dorado", Dra: "Draco", Equ: "Equuleus", Eri: "Eridanus", For: "Fornax", Gem: "Gemini", Gru: "Grus", Her: "Hercules", Hor: "Horologium", Hya: "Hydra", Hyi: "Hydrus",
  Ind: "Indus", Lac: "Lacerta", Leo: "Leo", LMi: "Leo Minor", Lep: "Lepus", Lib: "Libra", Lup: "Lupus", Lyn: "Lynx", Lyr: "Lyra", Men: "Mensa", Mic: "Microscopium", Mon: "Monoceros", Mus: "Musca",
  Nor: "Norma", Oct: "Octans", Oph: "Ophiuchus", Ori: "Orion", Pav: "Pavo", Peg: "Pegasus", Per: "Perseus", Phe: "Phoenix", Pic: "Pictor", Psc: "Pisces", PsA: "Piscis Austrinus", Pup: "Puppis",
  Pyx: "Pyxis", Ret: "Reticulum", Sge: "Sagitta", Sgr: "Sagittarius", Sco: "Scorpius", Scl: "Sculptor", Sct: "Scutum", Ser: "Serpens", Sex: "Sextans", Tau: "Taurus", Tel: "Telescopium",
  Tri: "Triangulum", TrA: "Triangulum Australe", Tuc: "Tucana", UMa: "Ursa Major", UMi: "Ursa Minor", Vel: "Vela", Vir: "Virgo", Vol: "Volans", Vul: "Vulpecula",
} as const;
