// Study tier: SUPPORTING
//
// Where a moon is, from its planet's middle, on any day from 1900 to 2050, and the difference
// between the clock on the wall and the even time that orbits keep.
//
// Approach and trade-offs:
//   `moons.json` holds ten numbers for each moon, fitted to JPL's positions by
//   `src/starsearch/mapdata/moons.py`, which explains them. The path is an ellipse whose near end
//   and whose plane both turn slowly. Checked on positions the fit never saw, the worst is half a
//   degree (Enceladus) and most are ten times better. JPL's own files would be exact and weigh
//   hundreds of megabytes.
//   Our own Moon is pulled so hard by the Sun that no ellipse will do. It is a sum of waves, 114 of
//   them, whose speeds are known mixes of four angles and whose heights are fitted. Good to about
//   a hundredth of a degree, which puts the shadow of an eclipse within some tens of kilometres.
//   The Earth's spin is slowing and uneven, so our clocks run behind even time: by 69 seconds now.
//   The Moon goes 70 km in that time, so an eclipse shows it.
//   Moons follow such a path for a few centuries. Outside the years we fitted we say no.
import data from "./moons.json";
import type { Vec3 } from "./frame";
import { toGalaxy } from "./planets";

type Path = { km: number; e: number; tilt: number; lon: number; perDay: number; near: number; nearPerDay: number; node: number; nodePerDay: number; axes: number[][] };
const PATHS = data.moons as unknown as Readonly<Record<string, Path>>;
const RAD = Math.PI / 180;

/** In kilometres, on the page's axes. */
export function moonFrom(name: string, days: number): Vec3 {
  const p = PATHS[name];
  const near = (p.near + p.nearPerDay * days) * RAD;
  const node = (p.node + p.nodePerDay * days) * RAD;
  // why the remainder first: a century is thousands of turns, and the digits are needed for the last one.
  const m = ((p.lon + ((p.perDay * days) % 360)) % 360) * RAD - near;
  const { e } = p;
  const v = m + (2 * e - e ** 3 / 4) * Math.sin(m) + 1.25 * e * e * Math.sin(2 * m);
  const r = (p.km * (1 - e * e)) / (1 + e * Math.cos(v));
  const u = v + near - node;
  const [cn, sn, cu, su, ci, si] = [Math.cos(node), Math.sin(node), Math.cos(u), Math.sin(u), Math.cos(p.tilt * RAD), Math.sin(p.tilt * RAD)];
  const flat = [cn * cu - sn * su * ci, sn * cu + cn * su * ci, su * si];
  const at = (i: number): number => r * (flat[0] * p.axes[0][i] + flat[1] * p.axes[1][i] + flat[2] * p.axes[2][i]);
  return toGalaxy(at(0), at(1), at(2));
}

type Wave = readonly [D: number, M: number, m: number, F: number, height: number];
type Sum = { still: [number, number]; waves: Wave[] };
const OURS = data.moon as unknown as { lon: Sum; lat: Sum; km: Sum };

/** Our Moon from the Earth's middle, in kilometres, on the page's axes. */
export function moonOfEarth(days: number): Vec3 {
  const t = days / 36525;
  const D = (297.8501921 + 445267.1114034 * t - 0.0018819 * t * t) * RAD;
  const M = (357.5291092 + 35999.0502909 * t - 0.0001536 * t * t) * RAD;
  const m = (134.9633964 + 477198.8675055 * t + 0.0087414 * t * t) * RAD;
  const F = (93.272095 + 483202.0175233 * t - 0.0036539 * t * t) * RAD;
  const add = (s: Sum, wave: (x: number) => number): number => s.waves.reduce((sum, [d, a, b, f, h]) => sum + h * wave(d * D + a * M + b * m + f * F), s.still[0] + s.still[1] * t);
  const lon = (218.3164477 + 481267.88123421 * t - 0.0015786 * t * t - 1.396971 * t + add(OURS.lon, Math.sin)) * RAD;
  const lat = add(OURS.lat, Math.sin) * RAD;
  const r = add(OURS.km, Math.cos);
  return toGalaxy(r * Math.cos(lat) * Math.cos(lon), r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat));
}

/** Seconds that even time is ahead of the clock on the wall, by year (IERS and Espenak and Meeus; after 2026 a guess). */
const AHEAD: readonly (readonly [year: number, seconds: number])[] = [[1900, -2.8], [1910, 10.4], [1920, 21.2], [1930, 24], [1940, 24.3], [1950, 29.1], [1960, 33.1], [1970, 40.2], [1980, 50.5], [1990, 56.9], [2000, 63.8], [2010, 66.1], [2020, 69.4], [2026, 69.1], [2050, 72]];
/** Even time, in days since 2000, for a clock time in the same count. */
export function evenTime(days: number): number {
  const year = 2000 + days / 365.25;
  const i = Math.max(1, AHEAD.findIndex(([y]) => y >= year));
  const [[a, s], [b, e]] = [AHEAD[i - 1], AHEAD[i]];
  return days + (s + ((e - s) * Math.max(0, year - a)) / (b - a)) / 86_400;
}
