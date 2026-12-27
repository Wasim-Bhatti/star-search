// Study tier: CORE
//
// Learning map: how to draw a believable family of stars from three measured numbers.
//   Row 80 of docs/learning/LEARNING_MAP.md; walkthrough: docs/learning/walkthroughs/2026-12-25-population.md
//
// What to understand:
//   1. To draw random things that follow a law, turn the law into "what share lies below x", then
//      run it backwards on an even random number. That is inverse transform sampling. It is used
//      twice here: for how far each star is from the middle, and for how heavy it is.
//   2. Stars of a cluster were born together, so its age alone says which are left. Heavy stars burn
//      out first: a star of M Suns lasts about 10 billion / M^2.5 years. The heaviest still burning
//      hydrogen marks the "turn-off". Just above it are the giants, and above those nothing we draw.
//   3. That is why a young cluster is blue and an old one is yellow, with no colour typed in.
//
// Why it is written this way:
//   Places follow Plummer's law, because its share-below-r can be turned round by hand:
//   r = a / sqrt(u^(-2/3) - 1). Its one length, a, is exactly the radius that holds half the light on
//   the sky, which is the number the catalogues list. Masses follow Kroupa's law (2001): each
//   ten times heavier is about 20 times rarer, less steeply under half a Sun.
//
// Alternatives considered:
//   King's law fits real globular clusters better, but has no formula to turn round, so each cluster
//   needs a table. It is used where the core was measured too (king.ts). Throwing away random tries until one fits (rejection) works
//   for any law; the tests use it as the slow, obviously right answer. Tables of real star models
//   (isochrones) would give better colours, and weigh megabytes.
//
// Check yourself:
//   A cluster is 100 million years old. How heavy is the heaviest star still burning hydrogen?
//   (100 million = 10 billion / M^2.5, so M = 100^0.4 = 6.3 Suns.)
//
// Cost: time and space grow in step with the number of stars; nothing is thrown away or sorted.

import { heliumStar } from "./helium";
import { kingRadius } from "./king";

export type Family = { /** Projected half-light radius, light years. */ readonly halfLy: number; readonly years: number; readonly count: number; readonly seed: number; /** The lightest star drawn, in Suns. */ readonly lightest: number } & Packing;
/** What only some balls of old stars have measured. */
export type Packing = {
  /** Width of the core, light years. With it the stars follow King's law (king.ts), without it Plummer's. */ readonly coreLy?: number;
  /** The short way through a flattened cluster, and how much shorter it is than the long one. */ readonly pressed?: { readonly along: readonly [number, number, number]; readonly by: number };
  /** Of its stars that burn helium, blue minus red over all, -1 to 1. Without it none are drawn (helium.ts). */ readonly blueness?: number;
};
export type Star = { readonly at: readonly [number, number, number]; readonly suns: number; readonly light: number; readonly kelvin: number };

const HEAVIEST = 100;
const BEND = 0.5;
const [LOW, HIGH] = [1.3, 2.3]; // Kroupa's slopes, under and over half a Sun
/** The giant stage lasts about a tenth as long as the hydrogen stage. */
const GIANT_SHARE = 0.1;
/** How much brighter a giant gets in that time, as a power of ten. */
const CLIMB = 2.8;

/** Even random numbers from 0 to 1, the same series for the same seed (mulberry32). */
export function series(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The distance from the middle that a share `u` of the stars lie within. */
export const plummerRadius = (u: number, a: number): number => a / Math.sqrt(u ** (-2 / 3) - 1);

/** The mass that a share `u` of all newborn stars from `lightest` up are lighter than. */
export function newbornMass(u: number, lightest: number): number {
  const area = (from: number, to: number, slope: number): number => (from ** (1 - slope) - to ** (1 - slope)) / (slope - 1);
  const back = (from: number, part: number, slope: number): number => (from ** (1 - slope) - part * (slope - 1)) ** (1 / (1 - slope));
  const bend = Math.max(lightest, BEND);
  // why the factor: the two pieces must meet at half a Sun, so the lighter one is scaled to fit.
  const fit = BEND ** (LOW - HIGH);
  const under = lightest < BEND ? fit * area(lightest, BEND, LOW) : 0;
  const part = u * (under + area(bend, HEAVIEST, HIGH));
  return part < under ? back(lightest, part / fit, LOW) : back(bend, part - under, HIGH);
}

export const hydrogenYears = (suns: number): number => 1e10 * suns ** -2.5;
export const turnOff = (years: number): number => (years / 1e10) ** -0.4;

/** Light and warmth of a star of this mass at this age, or null when it has burnt out. */
export function lifeOf(suns: number, years: number): { light: number; kelvin: number } | null {
  const light = suns < 0.43 ? 0.23 * suns ** 2.3 : suns < 20 ? suns ** 3.5 : 20 ** 2.5 * suns;
  const kelvin = 5772 * (light / suns ** 1.6) ** 0.25; // width grows as about M^0.8
  const spent = years / hydrogenYears(suns) - 1;
  if (spent <= 0) return { light, kelvin };
  if (spent > GIANT_SHARE) return null;
  // A giant swells slowly at first and fast at the end, brighter and cooler all the way.
  const climb = (spent / GIANT_SHARE) ** 3;
  return { light: light * 10 ** (CLIMB * climb), kelvin: kelvin + (3800 - kelvin) * climb ** 0.3 };
}

export function family(f: Family): Star[] {
  const next = series(f.seed);
  const radius = f.coreLy === undefined ? (u: number): number => plummerRadius(u * 0.985, f.halfLy) : kingRadius(f.coreLy, f.halfLy); // Plummer's last stars would lie absurdly far out
  // why the root: longer one way and shorter the other, it still covers as much sky as was measured.
  const short = 1 - (f.pressed?.by ?? 0), wide = 1 / Math.sqrt(short);
  const out: Star[] = [];
  // why a cap on the tries: with an absurd age every star would be burnt out, and this would not end.
  for (let tries = 0; out.length < f.count && tries < f.count * 20; tries++) {
    const suns = newbornMass(next(), f.lightest);
    const past = (f.years / hydrogenYears(suns) - 1) / GIANT_SHARE - 1; // since it stopped being a giant
    const life = lifeOf(suns, f.years) ?? (f.blueness === undefined ? null : heliumStar(past, suns ** 3.5 * 10 ** CLIMB, CLIMB, f.blueness, next));
    if (life === null) continue;
    const r = radius(next());
    const z = 2 * next() - 1; // even in height is even over a ball (Archimedes)
    const turn = 2 * Math.PI * next();
    const flat = r * Math.sqrt(1 - z * z);
    const [x, y, up] = [flat * Math.cos(turn), flat * Math.sin(turn), r * z];
    const [a, b, c] = f.pressed?.along ?? [0, 0, 1];
    const less = (1 - short) * (x * a + y * b + up * c);
    out.push({ at: [wide * (x - less * a), wide * (y - less * b), wide * (up - less * c)], suns, ...life });
  }
  return out;
}
