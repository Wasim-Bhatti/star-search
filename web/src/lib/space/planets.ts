// Study tier: CORE
//
// Learning map: where the planets are on a given day.
//   Row 42 of docs/learning/LEARNING_MAP.md; walkthrough: docs/learning/walkthroughs/2026-12-24-where_are_the_planets.md
//
// What to understand:
//   1. An orbit is an ellipse with the Sun at one focus, and six numbers fix it: its size and
//      squash (a, e), how it is turned in space (inclination, node, perihelion) and where the
//      planet is on it (mean longitude).
//   2. A planet moves faster near the Sun, so "time since closest approach" is not an angle you
//      can plot. Kepler's equation M = E - e sin E links the two, and it cannot be turned round
//      into E = ... with ordinary functions. We solve it by Newton's method: guess, see how
//      wrong the guess is, divide by the slope, repeat.
//   3. The planets pull on each other, so the six numbers drift. JPL publishes straight-line
//      fits that hold from 1800 to 2050; outside those years this file says no.
//
// Why it is written this way:
//   Six numbers and six drifts per planet are 1 kB. The answer is good to a few hundredths of a
//   degree (the tests compare with Astropy, which uses a different theory), and no screen shows
//   that. Positions come out in the page's own axes (frame.ts), in light years.
//
// Alternatives considered:
//   JPL's own ephemeris files: exact to kilometres and 100 MB. Even circles: wrong by up to 24
//   degrees for Mercury and 11 for Mars.
//
// Check yourself:
//   With e = 0.2, where does Newton's method start and why there? (At M + e sin M, already
//   right to about e squared; three rounds then reach the last digit.)
import type { Vec3 } from "./frame";

export const LY_PER_AU = 1.581250740982066e-5;
export const PLANET_NAMES = ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"] as const;
export type PlanetName = (typeof PLANET_NAMES)[number];

/** Per planet: a (au), e, inclination, mean longitude, longitude of perihelion, node (degrees), then the change in each per century. Standish, JPL, 1800 to 2050. "Earth" is the balance point of Earth and Moon. */
const ELEMENTS: Record<PlanetName, readonly number[]> = {
  Mercury: [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 3.7e-7, 1.906e-5, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  Venus: [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 3.9e-6, -4.107e-5, -0.0007889, 58517.81538729, 0.00268329, -0.27769418],
  Earth: [1.00000261, 0.01671123, -1.531e-5, 100.46457166, 102.93768193, 0, 5.62e-6, -4.392e-5, -0.01294668, 35999.37244981, 0.32327364, 0],
  Mars: [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 1.847e-5, 7.882e-5, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  Jupiter: [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  Saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  Uranus: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503, -0.00196176, -4.397e-5, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
  Neptune: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 0.00026291, 5.105e-5, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
  Pluto: [39.48211675, 0.2488273, 17.14001206, 238.92903833, 224.06891629, 110.30393684, -0.00031596, 5.17e-5, 4.818e-5, 145.20780515, -0.04062942, -0.01183482],
};

const RAD = Math.PI / 180;
/** Days since noon on 1 January 2000, the usual zero of time (the minute between clocks and "terrestrial time" is ignored). */
export const daysSince2000 = (when: Date): number => when.getTime() / 86_400_000 - 10_957.5;

/** Solves M = E - e sin E for E, in radians. */
export function eccentricAnomaly(m: number, e: number): number {
  const turn = 2 * Math.PI;
  const M = m - turn * Math.round(m / turn);
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 12; i++) {
    const step = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= step;
    if (Math.abs(step) < 1e-14) break;
  }
  return E;
}

/** Ecliptic x, y, z (year 2000) to the Milky Way's axes: two fixed turns multiplied out. */
const TO_GALAXY = [
  [-0.05487565771259, -0.99382134832992, -0.09647688735807],
  [0.49410943719273, -0.11099100843877, 0.86228583435125],
  [-0.86766613755966, -0.0003516382183287, 0.49714721168168],
] as const;
export const toGalaxy = (x: number, y: number, z: number): Vec3 =>
  TO_GALAXY.map((r) => r[0] * x + r[1] * y + r[2] * z) as unknown as Vec3;

/** The six numbers on a day, with angles in degrees. */
function elementsOn(name: PlanetName, days: number): readonly number[] {
  const t = days / 36525;
  if (t < -2.0 || t > 0.51) throw new RangeError("these orbits hold from 1800 to 2050 only");
  return ELEMENTS[name].slice(0, 6).map((v, i) => v + ELEMENTS[name][i + 6] * t);
}

/** A point of an ellipse, `E` round from its closest end, in light years and the page's axes. */
function pointOn([a, e, inc, , peri, node]: readonly number[], E: number): Vec3 {
  const x = a * (Math.cos(E) - e);
  const y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const w = (peri - node) * RAD;
  const [cw, sw, cn, sn, ci, si] = [Math.cos(w), Math.sin(w), Math.cos(node * RAD), Math.sin(node * RAD), Math.cos(inc * RAD), Math.sin(inc * RAD)];
  const u = cw * x - sw * y;
  const v = sw * x + cw * y;
  const p = toGalaxy(cn * u - sn * ci * v, sn * u + cn * ci * v, si * v);
  return [p[0] * LY_PER_AU, p[1] * LY_PER_AU, p[2] * LY_PER_AU];
}

/** Where a planet is, from the Sun, in light years. */
export function planetPlace(name: PlanetName, days: number): Vec3 {
  const el = elementsOn(name, days);
  return pointOn(el, eccentricAnomaly((el[3] - el[4]) * RAD, el[1]));
}

/** The whole orbit as `n` points, evenly spread in the angle E, for drawing the line. */
export function orbitPath(name: PlanetName, days: number, n = 256): Vec3[] {
  const el = elementsOn(name, days);
  return Array.from({ length: n }, (_, i) => pointOn(el, (2 * Math.PI * i) / n));
}
