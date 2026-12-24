// Study tier: CORE
//
// Learning map: places in space, and how bright a star looks from somewhere else.
//   Row 40 of docs/learning/LEARNING_MAP.md; walkthrough: docs/learning/walkthroughs/2026-12-24-any_centre.md
//
// What to understand:
//   1. Two angles and a distance name a point in space. Turning them into x, y, z is what lets
//      us stand somewhere other than the Sun: seen from star E, star S is simply at S - E.
//   2. Brightness falls with the square of distance. In magnitudes that is a plain addition:
//      moving from distance d to distance e changes the magnitude by 5 log10(e / d).
//   3. An error along the line of sight from the Sun becomes a sideways error from anywhere
//      else. A star "200 give or take 20" light years away does not shift in our own sky, but
//      somebody 100 light years to the side of it may see it 11 degrees from where we draw it.
//
// Why it is written this way:
//   The axes are the Milky Way's: x to its centre, y to l = 90 degrees (the way the Sun
//   travels round it), z to its north pole, with the Sun at 0, 0, 0 and light years as the
//   unit. That is right-handed and the same as Astropy's galactic frame, which the tests use
//   as an outside check. Numbers are 64-bit, because a planet beside a star 1,000 light years
//   away needs 13 digits; the graphics card, which has 7, is only ever given differences.
//
// Alternatives considered:
//   Keeping angles and moving the centre with spherical trigonometry: the same answer from
//   longer formulas that break down at the poles. Equatorial axes: every map of the galaxy
//   would then be tilted by 63 degrees.
//
// Check yourself:
//   From Alpha Centauri (l 315.7, b -0.7, 4.34 light years), in which direction is the Sun,
//   and how bright? (Opposite: l 135.7, b +0.7, near Cassiopeia, at magnitude 0.45.)

/** x to the Milky Way's centre, y to l = 90 degrees, z to its north pole; the Sun is at 0, 0, 0. */
export type Vec3 = readonly [number, number, number];

const RAD = Math.PI / 180;
export const LY_PER_PARSEC = 3.26156;
/** The Sun's true brightness as an absolute magnitude (V band). */
export const SUN_ABSOLUTE_MAG = 4.83;

export function place(lDeg: number, bDeg: number, ly: number): Vec3 {
  const flat = Math.cos(bDeg * RAD) * ly;
  return [flat * Math.cos(lDeg * RAD), flat * Math.sin(lDeg * RAD), Math.sin(bDeg * RAD) * ly];
}

export function minus(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
export function length(a: Vec3): number {
  return Math.hypot(a[0], a[1], a[2]);
}

/** Where `thing` appears to somebody at `eye`: galactic longitude, latitude and distance. */
export function seenFrom(eye: Vec3, thing: Vec3): { lDeg: number; bDeg: number; ly: number } {
  const [x, y, z] = minus(thing, eye);
  const l = Math.atan2(y, x) / RAD;
  // why atan2 and not asin(z / ly): asin loses half its digits near the poles.
  return { lDeg: l < 0 ? l + 360 : l, bDeg: Math.atan2(z, Math.hypot(x, y)) / RAD, ly: Math.hypot(x, y, z) };
}

/** The magnitude at distance `there`, of a thing that has magnitude `mag` at distance `here`. */
export function magnitudeAt(mag: number, here: number, there: number): number {
  return mag + 5 * Math.log10(there / here);
}

/** Absolute magnitude: how bright it would look from 10 parsecs (32.6 light years). */
export function absoluteMagnitude(mag: number, ly: number): number {
  return magnitudeAt(mag, ly, 10 * LY_PER_PARSEC);
}

/**
 * How far off, in degrees, a thing may appear from `eye` because its distance from the Sun is
 * only known to `errorLy`. The error points along the line from the Sun, so only the part of it
 * that is sideways as seen from `eye` counts.
 */
export function directionError(eye: Vec3, thing: Vec3, errorLy: number): number {
  const fromSun = length(thing);
  const line = minus(thing, eye);
  const far = length(line);
  if (fromSun === 0 || far === 0) return 0;
  const along = (thing[0] * line[0] + thing[1] * line[1] + thing[2] * line[2]) / (fromSun * far);
  const sideways = errorLy * Math.sqrt(Math.max(0, 1 - along * along));
  return Math.atan2(sideways, far) / RAD;
}
