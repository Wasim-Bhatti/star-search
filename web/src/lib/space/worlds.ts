// Study tier: SUPPORTING
//
// The Solar System's bodies: how big, how tilted, how fast they turn, and what they wear.
//
// Approach and trade-offs:
//   Sizes, poles and spins are the International Astronomical Union's (Archinal et al. 2018),
//   so the side of a world that faces you, and where its day begins, are right for the moment on
//   the clock. The Moon's place comes from the largest terms of Meeus's series (good to about a
//   tenth of a degree; the tests compare with Astropy). The other moons have their true
//   distance, size and tilt of orbit, but not their true place along it today: that needs a
//   theory for each, and the page says so. Planets that spin fast bulge at the middle (Saturn is a
//   tenth wider than it is tall), and are drawn so.
//   The thickness of the air is each world's own, measured straight down: the Earth's from the
//   way its gas scatters each colour (Bodhaine and others 1999, with a little for ozone), the
//   others' set by eye against photographs. How each is lit is in gl/world.ts.
import { cross, plus, scaled, unit } from "./camera";
import { length, place, type Vec3 } from "./frame";
import { PLAIN_STYLE, type Air, type WorldStyle } from "./gl/bodies";
import type { TileSet } from "./gl/tiles";
import { LY_PER_AU, planetPlace, toGalaxy, type PlanetName } from "./planets";

export const KM_PER_LY = 9.4607304725808e12;
export const SUN_RADIUS_LY = 695_700 / KM_PER_LY;
export const EARTH_RADIUS_LY = 6371 / KM_PER_LY;
const RAD = Math.PI / 180;

export type Body = {
  readonly name: string;
  /** The mean radius. */
  readonly radiusKm: number;
  /** Radius at the equator, for worlds that bulge; the height over the width follows from both. */
  readonly wide?: { readonly km: number; readonly flat: number };
  /** Pole's right ascension and declination, then the prime meridian's angle at noon on 1 January 2000 and its turn per day (degrees). */
  readonly spin: readonly [number, number, number, number];
  readonly wears: Wears;
  readonly style: Partial<WorldStyle>;
  /** How low you can fly, in radii. */
  readonly low: number;
  /** For a moon: what it circles, how far (km), days per orbit, tilt of its orbit to the planet's equator (degrees). */
  readonly orbit?: { readonly of: PlanetName; readonly km: number; readonly days: number; readonly tilt: number };
  readonly line: string;
};
/** The pictures a world wears, by the name of the file. `small` ones exist for phones. */
export type Wears = { readonly map?: string; readonly small?: true; readonly relief?: string; readonly clouds?: string; readonly night?: string; readonly rings?: string; readonly tiles?: TileSet };

/** Screen colour (0 to 255) as light, so that colours below can be read off a photograph. */
const seen = (r: number, g: number, b: number): Vec3 => [r, g, b].map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)) as unknown as Vec3;

export const BODIES: readonly Body[] = [
  { name: "Mercury", radiusKm: 2439.4, spin: [281.0097, 61.4143, 329.5469, 6.1385025], wears: { map: "mercury", relief: "mercury_relief" }, low: 0.2, style: { limb: 0.92, steep: 0.5, gain: 0.95 }, line: "The smallest planet, and the nearest to the Sun. It has almost no air, so days burn and nights freeze." },
  { name: "Venus", radiusKm: 6051.8, spin: [272.76, 67.16, 160.2, -1.4813688], wears: {}, low: 0.25, style: { look: "haze", colourA: seen(226, 208, 172), colourB: seen(246, 236, 214), air: { depth: [0.06, 0.09, 0.15], height: 0.0012, colour: [1, 0.95, 0.85], lobe: 0.5 }, bands: 3.2, limb: 1.42 }, line: "Wrapped in thick clouds that never part. The ground below is hot enough to melt lead." },
  { name: "Earth", radiusKm: 6371.0, wide: { km: 6378.1, flat: 0.99665 }, spin: [0, 90, 190.147, 360.9856235], wears: { map: "earth", small: true, clouds: "clouds", night: "night", tiles: { map: "earth", across: 16, extra: { map: "clouds", planes: 1 } } }, low: 0.1, style: { look: "earth", air: { depth: [0.052, 0.108, 0.228], height: 0.00133, colour: [1, 1, 1], lobe: 0 }, limb: 0.1, gain: 1.08 }, line: "Home. Every person you have ever heard of has lived here." },
  { name: "Mars", radiusKm: 3389.5, wide: { km: 3396.2, flat: 0.99411 }, spin: [317.68143, 52.8865, 176.63, 350.89198226], wears: { map: "mars", small: true, relief: "mars_relief", tiles: { map: "mars", across: 8, extra: { map: "mars_relief", planes: 2 } } }, low: 0.15, style: { limb: 0.55, steep: 0.35, gain: 0.95, air: { depth: [0.07, 0.08, 0.10], height: 0.0032, colour: [1, 0.86, 0.72], lobe: 0.45 } }, line: "A cold desert, red with rust. Its rivers dried up billions of years ago." },
  { name: "Jupiter", radiusKm: 69911, wide: { km: 71492, flat: 0.93513 }, spin: [268.056595, 64.495303, 284.95, 870.536], wears: { map: "jupiter" }, low: 0.25, style: { look: "clouds", limb: 1.46, gain: 1.08 }, line: "The biggest planet. Its Great Red Spot is a storm wider than the Earth." },
  { name: "Saturn", radiusKm: 58232, wide: { km: 60268, flat: 0.90204 }, spin: [40.589, 83.537, 38.9, 810.7939024], wears: { map: "saturn", rings: "rings" }, low: 0.3, style: { look: "clouds", rings: true, limb: 1.36, gain: 1.05, air: { depth: [0.01, 0.02, 0.05], height: 0.001, colour: [1, 1, 1], lobe: 0 } }, line: "Its rings are countless pieces of ice, and in most places only about ten metres thick." },
  { name: "Uranus", radiusKm: 25362, wide: { km: 25559, flat: 0.97707 }, spin: [257.311, -15.175, 203.81, -501.1600928], wears: {}, low: 0.3, style: { look: "haze", colourA: seen(178, 214, 220), colourB: seen(190, 224, 228), bands: 1.5, limb: 1.34, gain: 1 }, line: "It rolls round the Sun on its side." },
  { name: "Neptune", radiusKm: 24622, wide: { km: 24764, flat: 0.98292 }, spin: [299.36, 43.46, 253.18, 536.3128492], wears: {}, low: 0.3, style: { look: "haze", colourA: seen(140, 184, 210), colourB: seen(164, 204, 224), bands: 5, limb: 1.36, gain: 1 }, line: "The farthest planet, with the fastest winds we know in the Solar System." },
  { name: "Pluto", radiusKm: 1188.3, spin: [132.993, -6.163, 302.695, 56.3625225], wears: { map: "pluto" }, low: 0.3, style: { limb: 0.4, air: { depth: [0.003, 0.0055, 0.011], height: 0.04, colour: [1, 1, 1], lobe: 0.5 } }, line: "A dwarf planet of ice. The plain part in the south has never been photographed." },
  { name: "Moon", radiusKm: 1737.4, spin: [269.9949, 66.5392, 38.3213, 13.17635815], wears: { map: "moon", small: true, relief: "moon_relief", tiles: { map: "moon", across: 8, extra: { map: "moon_relief", planes: 2 } } }, low: 0.14, style: { limb: 0.98, steep: 0.7, gain: 0.95 }, orbit: { of: "Earth", km: 384400, days: 27.321661, tilt: 0 }, line: "The only other world where people have walked." },
  { name: "Io", radiusKm: 1821.5, spin: [268.05, 64.5, 0, 0], wears: { map: "io" }, low: 0.3, style: { limb: 0.5 }, orbit: { of: "Jupiter", km: 421800, days: 1.769138, tilt: 0.04 }, line: "The most volcanic world we know." },
  { name: "Europa", radiusKm: 1560.8, spin: [268.08, 64.51, 0, 0], wears: { map: "europa" }, low: 0.3, style: { limb: 0.35 }, orbit: { of: "Jupiter", km: 671100, days: 3.551181, tilt: 0.47 }, line: "A shell of ice, and under it, almost surely, a deep salty sea." },
  { name: "Ganymede", radiusKm: 2631.2, spin: [268.2, 64.57, 0, 0], wears: { map: "ganymede" }, low: 0.3, style: { limb: 0.5, gain: 1.25 }, orbit: { of: "Jupiter", km: 1070400, days: 7.154553, tilt: 0.18 }, line: "The largest moon of all, bigger than Mercury." },
  { name: "Callisto", radiusKm: 2410.3, spin: [268.72, 64.83, 0, 0], wears: { map: "callisto" }, low: 0.3, style: { limb: 0.8 }, orbit: { of: "Jupiter", km: 1882700, days: 16.689018, tilt: 0.19 }, line: "Covered in craters. Its face has hardly changed in four billion years." },
  { name: "Enceladus", radiusKm: 252.1, spin: [40.66, 83.52, 0, 0], wears: { map: "enceladus" }, low: 0.3, style: { limb: 0.25 }, orbit: { of: "Saturn", km: 238400, days: 1.370218, tilt: 0.0 }, line: "Tiny and white. It sprays water from a hidden sea into space." },
  { name: "Titan", radiusKm: 2574.8, spin: [39.4827, 83.4279, 0, 0], wears: {}, low: 0.3, style: { look: "haze", colourA: seen(214, 158, 72), colourB: seen(226, 176, 92), bands: 1.5, limb: 1.4, gain: 1, air: { depth: [0.035, 0.06, 0.12], height: 0.015, colour: [0.9, 0.85, 1], lobe: 0.35 } }, orbit: { of: "Saturn", km: 1221870, days: 15.945421, tilt: 0.33 }, line: "A moon with thick orange air, and lakes of liquid gas." },
  { name: "Triton", radiusKm: 1352.6, spin: [299.36, 41.17, 0, 0], wears: { map: "triton" }, low: 0.3, style: { limb: 0.3 }, orbit: { of: "Neptune", km: 354759, days: 5.876854, tilt: 156.9 }, line: "It circles backwards, so it was probably captured. The plain part has never been photographed." },
  { name: "Charon", radiusKm: 606, spin: [132.993, -6.163, 0, 0], wears: { map: "charon" }, low: 0.3, style: { limb: 0.6 }, orbit: { of: "Pluto", km: 19596, days: 6.387221, tilt: 0 }, line: "Half as wide as Pluto. The two always show each other the same face." },
];
/** The radius a world is drawn with: at its equator. */
export const widestKm = (b: Body): number => b.wide?.km ?? b.radiusKm;
export const bodyNamed = (name: string): Body | undefined => BODIES.find((b) => b.name === name);

/** Right ascension and declination (degrees) as a direction in the page's axes. */
export function fromSky(ra: number, dec: number): Vec3 {
  const [a, d] = [ra * RAD, dec * RAD];
  const [x, y, z] = [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
  // Equatorial (ICRS) to galactic: the fixed turn every catalogue uses.
  return [
    -0.0548755604162154 * x - 0.873437090234885 * y - 0.48383501554871 * z,
    0.494109427875584 * x - 0.444829629960011 * y + 0.746982244497219 * z,
    -0.867666149019005 * x - 0.198076373431202 * y + 0.455983776175067 * z,
  ];
}

/** A world's own axes on a day: x through longitude 0 on its equator, z through its north pole. */
export function axesOf(body: Pick<Body, "spin">, days: number): readonly [Vec3, Vec3, Vec3] {
  const [ra, dec, w0, perDay] = body.spin;
  const z = fromSky(ra, dec);
  const node = fromSky(ra + 90, 0);
  const w = ((w0 + perDay * days) % 360) * RAD;
  const x = plus(scaled(node, Math.cos(w)), scaled(cross(z, node), Math.sin(w)));
  return [x, cross(z, x), z];
}

/** The Moon from the Earth's middle, in light years (the largest terms of Meeus, chapter 47). */
export function moonPlace(days: number): Vec3 {
  const t = days / 36525;
  const s = (d: number): number => Math.sin(d * RAD);
  const c = (d: number): number => Math.cos(d * RAD);
  const D = 297.8501921 + 445267.1114034 * t;
  const M = 357.5291092 + 35999.0502909 * t;
  const m = 134.9633964 + 477198.8675055 * t;
  const F = 93.272095 + 483202.0175233 * t;
  const lon = 218.3164477 + 481267.88123421 * t + 6.288774 * s(m) + 1.274027 * s(2 * D - m) + 0.658314 * s(2 * D) + 0.213618 * s(2 * m) - 0.185116 * s(M) - 0.114332 * s(2 * F)
    + 0.058793 * s(2 * D - 2 * m) + 0.057066 * s(2 * D - M - m) + 0.053322 * s(2 * D + m) + 0.045758 * s(2 * D - M) - 0.040923 * s(M - m) - 0.03472 * s(D) - 0.030383 * s(M + m);
  const lat = 5.128122 * s(F) + 0.280602 * s(m + F) + 0.277693 * s(m - F) + 0.173237 * s(2 * D - F) + 0.055413 * s(2 * D - m + F) + 0.046271 * s(2 * D - m - F) + 0.032573 * s(2 * D + F);
  const km = 385000.56 - 20905.355 * c(m) - 3699.111 * c(2 * D - m) - 2955.968 * c(2 * D) - 569.925 * c(2 * m);
  const r = km / KM_PER_LY;
  // The series counts longitude from this year's equinox, which slides by 1.397 degrees a century.
  const l = lon - 1.396971 * t;
  return scaled(toGalaxy(c(lat) * c(l), c(lat) * s(l), s(lat)), r);
}

/** Where a body is from the Sun, in light years. */
export function bodyPlace(body: Body, days: number): Vec3 {
  if (body.orbit === undefined) return planetPlace(body.name as PlanetName, days);
  const home = planetPlace(body.orbit.of, days);
  if (body.name === "Moon") return plus(home, moonPlace(days));
  const parent = bodyNamed(body.orbit.of)!;
  const [x, y, z] = axesOf({ ...parent, spin: [parent.spin[0], parent.spin[1], 0, 0] }, 0);
  const tilt = body.orbit.tilt * RAD;
  const angle = (2 * Math.PI * days) / body.orbit.days;
  const across = plus(scaled(y, Math.cos(tilt)), scaled(z, Math.sin(tilt)));
  return plus(home, scaled(plus(scaled(x, Math.cos(angle)), scaled(across, Math.sin(angle))), body.orbit.km / KM_PER_LY));
}

/** A moon keeps one face to its planet; everything else turns by its own numbers. */
export function axesNow(body: Body, days: number, at: Vec3): readonly [Vec3, Vec3, Vec3] {
  if (body.orbit === undefined || body.name === "Moon") return axesOf(body, days);
  const home = planetPlace(body.orbit.of, days);
  const x = unit([home[0] - at[0], home[1] - at[1], home[2] - at[2]]);
  const pole = fromSky(body.spin[0], body.spin[1]);
  const z = unit(plus(pole, scaled(x, -(pole[0] * x[0] + pole[1] * x[1] + pole[2] * x[2]))));
  return [x, cross(z, x), z];
}

/** The point on a world where the Sun stands overhead: east longitude and latitude in degrees. */
export function sunOverhead(body: Body, days: number): { lon: number; lat: number } {
  const at = bodyPlace(body, days);
  const s = scaled(at, -1 / length(at));
  const [x, y, z] = axesNow(body, days, at).map((a) => a[0] * s[0] + a[1] * s[1] + a[2] * s[2]);
  return { lon: Math.atan2(y, x) / RAD, lat: Math.asin(z) / RAD };
}

/** The pole of the planets' orbits, in the page's axes: "up" for the Solar System. */
export const ECLIPTIC_POLE: Vec3 = place(96.3840, 29.8115, 1);

// ---- planets of other stars ---------------------------------------------------------------

/** A number from 0 to 1 that is always the same for the same text. */
export function chance(text: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  return ((Math.imul(h, 1597334677) >>> 0) % 100000) / 100000;
}

/** Clear air of a colour: what it scatters most is what we see. */
const airOf = (colour: Vec3, strength: number): Air => ({ depth: scaled(colour, strength * 0.4), height: 0.006, colour: [1, 1, 1], lobe: 0 });

/** An artist's impression of a planet nobody has seen, from its size (in Earths) and warmth (in kelvin). */
export function impression(name: string, radiusEarth: number, kelvin: number): { style: WorldStyle; words: string } {
  const pick = chance(name, 1);
  const base: WorldStyle = { ...PLAIN_STYLE, look: "rock", colourA: [0.12, 0.10, 0.09], colourB: [0.36, 0.30, 0.25], air: null, bands: 8, seed: chance(name, 2) * 40, gain: 1.15 };
  if (radiusEarth > 6) {
    const giant: WorldStyle = { ...base, look: "gas", limb: 1.42 };
    if (kelvin > 1400) return { words: "a giant so hot that it glows", style: { ...giant, colourA: [0.10, 0.03, 0.03], colourB: [0.75, 0.22, 0.08], air: airOf([1, 0.35, 0.15], 0.5), bands: 5 } };
    if (kelvin > 800) return { words: "a hot giant with clouds of dust", style: { ...giant, colourA: [0.05, 0.08, 0.18], colourB: [0.26, 0.32, 0.50], air: airOf([0.3, 0.5, 1], 0.5), bands: 6 } };
    if (kelvin > 250) return { words: "a warm giant with white water clouds", style: { ...giant, colourA: [0.40, 0.48, 0.58], colourB: [0.84, 0.87, 0.90], air: airOf([0.5, 0.75, 1], 0.3), bands: 7 } };
    return { words: "a cold giant like Jupiter", style: { ...giant, colourA: [0.34, 0.21, 0.12], colourB: [0.80, 0.70, 0.54], bands: 9 + 5 * pick, rings: pick > 0.8 } };
  }
  if (radiusEarth > 2) {
    const a: Vec3 = kelvin > 700 ? [0.34, 0.26, 0.28] : [0.16, 0.36, 0.52];
    return { words: "between Earth and Neptune in size, probably with deep air", style: { ...base, look: "haze", limb: 1.38, colourA: a, colourB: [a[0] + 0.14, a[1] + 0.14, a[2] + 0.14], air: airOf([0.5, 0.75, 1], 0.5), bands: 4 } };
  }
  if (kelvin > 1100) return { words: "a rocky world hot enough to melt", style: { ...base, look: "lava", colourA: [0.04, 0.03, 0.027], colourB: [0.13, 0.09, 0.08] } };
  if (kelvin > 330) return { words: "a hot, dry, rocky world", style: { ...base, colourA: [0.26, 0.14, 0.08], colourB: [0.56, 0.38, 0.24], air: airOf([1, 0.7, 0.5], 0.08) } };
  if (kelvin > 190) return { words: "a rocky world where water might be liquid. The seas are a guess", style: { ...base, look: "sea", colourA: [0.008, 0.03, 0.075], colourB: [0.17, 0.14, 0.075], air: airOf([0.24, 0.48, 1], 0.6), limb: 0.1 } };
  return { words: "a frozen world", style: { ...base, look: "ice", limb: 0.3, colourA: [0.42, 0.50, 0.58], colourB: [0.80, 0.86, 0.90] } };
}

/** How far a planet is from its star, in light years, from its year and the star's mass (Kepler's third law). */
export function orbitLy(periodDays: number, starMassSuns: number): number {
  return Math.cbrt(starMassSuns * (periodDays / 365.25) ** 2) * LY_PER_AU;
}
