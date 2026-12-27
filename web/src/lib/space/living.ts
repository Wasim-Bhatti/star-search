// Study tier: SUPPORTING
//
// Stars that change: from a star's own measured light curve to what moves in the 3D picture.
//
// Approach and trade-offs:
//   Our light curves come from one satellite (TESS) that watched each star for about a month. Folded on
//   the star's period they give one clean repeat, and that repeat drives the picture. What moves
//   depends on why the star changes, and that is not ours to say: it is the type that astronomers
//   gave it in the Variable Star Index (VSX). Four kinds of movement cover most types:
//     a pair    two stars take turns to hide each other (shape found by models/pair.ts, CORE)
//     patches   dark patches turn in and out of view; where they are round the star follows from the light
//     breath    the whole star swells and shrinks, hottest while it swells fastest
//     waves     one side is a little hotter, the other a little cooler, and the pattern runs round
//   A star with no type, or a type of another kind, stays as it was. Nothing is made up for it.
//   Real changes are mostly far too small to see (a hundredth and less), so patches, breath and waves
//   are drawn stronger. The page says by how much the light really changes.
//   For a few famous pairs the shape has been measured much better than one light curve allows, with
//   mirrors far apart that act as one. Those numbers are used as published, and named.
//   This file and the renderer of pairs load only when somebody comes to a star that needs them.
import { loadFolds, loadLightFeatures, type Catalogue, type Source } from "../data";
import type { Basis } from "./camera";
import { basisFor, cross, dot, plus, scaled, unit } from "./camera";
import type { Vec3 } from "./frame";
import type { Bodies, Shot, StarLook } from "./gl/bodies";
import { Pairs, type PairShape } from "./gl/pair";
import { fitPair, foldOf, lobe, pairPlace, sharedArea, STARTS, type Pair, type PairKind } from "./models/pair";
import type { Beside } from "./models/doubles";
import { series } from "./models/population";
import { LY_PER_AU } from "./planets";
import { massGuess, type StarNumbers } from "./starlook";
import { chance, SUN_RADIUS_LY } from "./worlds";

const AU_IN_SUNS = LY_PER_AU / SUN_RADIUS_LY;
export type Manner = "pair" | "patches" | "breath" | "waves" | "round";

/** Why a star changes, from its type in the Variable Star Index; null where we have no picture for it. */
export function mannerOf(type: string): Exclude<Manner, "round"> | null {
  const first = type.replace(/:/g, "").split(/[+|]/)[0];
  if (/^(E|EA|EB|EW|ELL)(\/|$)/.test(first)) return "pair";
  if (/^(ACV|SXARI|BY|RS|ROT|TTS\/ROT|FKCOM)$/.test(first)) return "patches";
  if (/^(DCEP|DCEPS|CEP|CW|RR|RRAB|RRC)$/.test(first)) return "breath";
  if (/^(DSCT|DSCTC|HADS|GDOR|SPB|SPBe|BCEP|BCEPS|roAp|PULS)$/.test(first)) return "waves";
  return null;
}
/** The types of pair where the catalogue says how full the stars' share of space is. */
export const pairKindOf = (type: string): PairKind => (/EW|\/KW|\/KE|\/K\b/.test(type) ? "touching" : /\/SD/.test(type) ? "one fills its lobe" : "apart");

/** Everything the light strip and the picture need. Angles, sizes and weights are in degrees, Suns and kelvin. */
export type Eye = { readonly range: readonly [number, number]; readonly by: string };
export type Couple = {
  readonly pair: Pair; readonly kind: PairKind; readonly kelvin: readonly [number, number];
  /** How far apart the stars are on average, in light years. */ readonly apartLy: number;
  /** Who measured the shape; null when it is our own fit to one light curve. */ readonly by: string | null;
  /** What of the shape is not measured, although the rest is, as a sentence. */ readonly guess?: string;
  /** Magnitudes at its brightest and dimmest in the light the eye sees best, where somebody lists them. */ readonly eye?: Eye;
  /** How far our fit is off the light it was made from, as a share of the light. */ readonly off: number;
};

type Known = { readonly days: number; readonly wide: readonly [number, number]; readonly suns: readonly [number, number]; readonly kelvin: readonly [number, number]; readonly apart: number; readonly tilt: number; readonly squash: number; readonly kind: PairKind; readonly by: string; readonly eye?: Eye; readonly guess?: string };
/** By Hipparcos number. Widths and distance in Suns' radii; `tilt` is the angle of the orbit to the sky; the hotter star first. */
export const KNOWN_PAIRS: Readonly<Record<number, Known>> = {
  14576: { days: 2.867328, wide: [2.73, 3.48], suns: [3.17, 0.7], kelvin: [12_550, 4900], apart: 13.3, tilt: 98.7, squash: 0, kind: "one fills its lobe", by: "Baron et al. 2012, ApJ 752, 20; temperatures: Kolbas et al. 2015, MNRAS 451, 4150", eye: { range: [2.1, 3.4], by: "AAVSO" /* V magnitudes; archive.aavso.org/vsots_betaper, read 2026-12-25 */ } },
  65474: { days: 4.0145, wide: [7.47, 3.74], suns: [11.43, 7.21], kelvin: [25_300, 20_900], apart: 28.2, tilt: 63.1, squash: 0, kind: "apart", by: "Tkachenko et al. 2016, MNRAS 458, 1964" },
  24608: { days: 104.02128, wide: [8.83, 11.98], suns: [2.4828, 2.5687], kelvin: [5730, 4970], apart: 0.74272 * AU_IN_SUNS, tilt: 137.156, squash: 0, kind: "apart", by: "Torres et al. 2015, ApJ 807, 26" },
  // Menkalinan
  28360: { days: 3.96004673, wide: [2.762, 2.568], suns: [2.376, 2.291], kelvin: [9350, 9200], apart: 17.6, tilt: 76.8, squash: 0, kind: "apart", by: "Southworth et al. 2007, A&A 467, 1215" },
  // Mizar. How far apart follows from both speeds and the tilt.
  65378: { days: 20.5385, wide: [2.4, 2.4], suns: [2.2224, 2.2381], kelvin: [9000, 9000], apart: 51.95, tilt: 60.5, squash: 0.5415, kind: "apart", by: "Behr et al. 2011, AJ 142, 6; widths, heat and tilt: Hummel et al. 1998, AJ 116, 2536", guess: "The two look alike, so both were given the same width and heat." },
};
/** The same for pairs in other galaxies, by their number in Gaia's fourth release. */
export const FAR_PAIRS: Readonly<Record<string, Known>> = {
  // VFTS 352
  "4657678216202797440": { days: 1.1241452, wide: [7.22, 7.25], suns: [28.63, 28.85], kelvin: [42_540, 41_120], apart: 17.55, tilt: 55.6, squash: 0, kind: "touching", by: "Almeida et al. 2015, ApJ 812, 102" },
  // Melnick 34. How far apart follows from the two weights and the time of a round (Kepler's third law): 266 Suns, 154.55 days.
  "4657685534828257792": { days: 154.55, wide: [19.3, 18.2], suns: [139, 127], kelvin: [53_000, 53_000], apart: 3.62 * AU_IN_SUNS, tilt: 50, squash: 0.68, kind: "apart", by: "Tehrani et al. 2019, MNRAS 484, 2692", guess: "The tilt is not measured directly: at 50 degrees the two ways of weighing these stars agree." },
  // HD 5980
  "4690516883290136832": { days: 19.2656, wide: [24, 16], suns: [61, 66], kelvin: [60_000, 60_000], apart: 151, tilt: 86, squash: 0.27, kind: "apart", by: "Koenigsberger et al. 2014, AJ 148, 62; widths: Perrier et al. 2009, as given there", guess: "The heat is measured for the bigger star only, and the other is given the same. A third star seen in the same spot is left out." },
};
export function farLife(gaia: string | null, place: Vec3): Life | null {
  const known = gaia !== null && Object.hasOwn(FAR_PAIRS, gaia) ? FAR_PAIRS[gaia] : null;
  return known === null ? null : lifeOfPair(knownCouple(known), place, gaia!, known.days, "", null);
}
export function knownCouple(k: Known): Couple {
  const { wide, suns, apart, tilt } = k;
  const weights = suns[1] / suns[0];
  return {
    kind: k.kind, kelvin: k.kelvin, apartLy: apart * SUN_RADIUS_LY, by: k.by, eye: k.eye, guess: k.guess, off: 0,
    pair: { hot: wide[0] / apart, cool: Math.min(wide[1] / apart, k.kind === "one fills its lobe" ? lobe(weights) : 1), tilt: Math.abs(Math.cos((tilt * Math.PI) / 180)), glow: glowOf(k.kelvin[1], k.kelvin[0]), squash: k.squash, weights },
  };
}

/** Light of one patch of surface against another's, in the red light that TESS sees (Planck's law at 0.8 micrometres). */
const TESS = 17_985;
export const glowOf = (cool: number, hot: number): number => Math.expm1(TESS / hot) / Math.expm1(TESS / cool);
/** The other way round: how hot the cool star is. */
export const coolerOf = (glow: number, hot: number): number => TESS / Math.log1p(Math.expm1(TESS / hot) / glow);

const pause = (): Promise<void> => new Promise((r) => setTimeout(r, 24));
/** Finds a pair's shape from its light, a start at a time with pictures drawn in between. */
export async function coupleFrom(light: readonly number[], kind: PairKind, days: number, star: StarNumbers): Promise<Couple> {
  let best = { pair: null as Pair | null, off: Infinity };
  for (const s of STARTS) {
    await pause();
    const found = fitPair(light, kind, [s]);
    if (found.off < best.off) best = found;
  }
  const pair = best.pair!;
  // Kepler: the heavier the pair and the longer its year, the wider it is. The weight is a guess from the star's light.
  const suns = massGuess(star) * (1 + pair.weights);
  return { pair, off: best.off, kind, kelvin: [star.kelvin, coolerOf(pair.glow, star.kelvin)], apartLy: Math.cbrt(suns * (days / 365.25) ** 2) * LY_PER_AU, by: null };
}

/**
 * How dark each direction round a turning star is, from its light: 64 values from 0 to 1, starting at the
 * side that faces us in the dimmest moment. One dot of light cannot hold more than two broad patches: what
 * is finer blurs out as the star turns. So only the first two waves of the light are used, and each is
 * divided by how much of such a wave survives being seen as half a ball.
 */
export function darkness(light: ArrayLike<number>): Float64Array {
  const n = light.length;
  const out = new Float64Array(64);
  for (const [k, kept] of [[1, 1 / 4], [2, 1 / (3 * Math.PI)]]) {
    let [c, s] = [0, 0];
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * k * i) / n;
      c += (light[i] * Math.cos(a)) / n;
      s += (light[i] * Math.sin(a)) / n;
    }
    // At phase f the side at longitude -f faces us, so the pattern runs the other way round the star.
    for (let j = 0; j < 64; j++) {
      const a = (2 * Math.PI * k * j) / 64;
      out[j] -= (2 * (c * Math.cos(a) - s * Math.sin(a))) / kept;
    }
  }
  const [low, high] = [Math.min(...out), Math.max(...out)];
  return out.map((v) => (high > low ? (v - low) / (high - low) : 0));
}

/** Fourteen patches that lie where the star is dark: direction and radius of each. How high up they sit nobody can tell from one dot. */
export function patches(dark: ArrayLike<number>, seed: number, wide: number): Float32Array {
  const next = series(seed);
  const weight = Array.from(dark, (v) => v ** 3);
  const all = weight.reduce((s, v) => s + v, 0);
  const out = new Float32Array(56);
  for (let i = 0; i < 14; i++) {
    // Inverse transform sampling, as in models/population.ts: an even number picks a side by its share of the dark.
    let left = ((i + next()) / 14) * all;
    let j = 0;
    while (j < weight.length - 1 && left > weight[j]) left -= weight[j++];
    const [lon, up] = [((j + next()) / weight.length) * 2 * Math.PI, (next() - 0.5) * 1.5];
    const flat = Math.sqrt(1 - up * up);
    out.set([flat * Math.cos(lon), flat * Math.sin(lon), up, wide * (0.45 + 0.95 * next() ** 2)], i * 4);
  }
  return out;
}

/** How wide a breathing star is through its beat, -1 to 1: it grows while it is brighter than usual. */
export function breath(light: ArrayLike<number>): Float64Array {
  const n = light.length;
  const mean = Array.from(light).reduce((s, v) => s + v, 0) / n;
  const out = new Float64Array(n);
  for (let i = 1; i < n; i++) out[i] = out[i - 1] + light[i - 1] - mean;
  const [low, high] = [Math.min(...out), Math.max(...out)];
  return out.map((v) => (high > low ? (2 * (v - low)) / (high - low) - 1 : 0));
}

const at = (values: ArrayLike<number>, phase: number): number => {
  const x = (((phase % 1) + 1) % 1) * values.length;
  const i = Math.floor(x);
  return values[i] + (values[(i + 1) % values.length] - values[i]) * (x - i);
};

/** What the engine asks of a star that lives. */
export type Life = {
  readonly manner: Manner;
  /** How far out the whole thing reaches, when that is more than the star; and the plane it turns in. */
  readonly radiusLy: number | null; readonly basis: Basis | null;
  /** Its light through one repeat, 1 at the brightest, for the strip. `measured` is false where only the shape is known. */
  readonly light: readonly number[]; readonly measured: boolean;
  readonly days: number; readonly type: string; readonly couple: Couple | null;
  /** Draws the pair; null for a single star, which `look` changes. `from` leads from the eye to the middle of the pair. */
  readonly draw: ((s: Shot, bodies: Bodies, from: Vec3, phase: number) => void) | null;
  /** The two stars of a pair, each with the way to it from the eye and how much of it the other leaves open; null for a single star. `middle` leads from the eye to the middle of the pair. */
  readonly both: ((middle: Vec3, phase: number) => readonly { readonly from: Vec3; readonly star: StarNumbers; readonly open: number }[]) | null;
  /** Another star that goes round this one on a measured orbit. It moves with the beat, unless `waits`: then the beat is the star's own. */
  readonly beside?: Beside & { readonly waits: boolean };
  readonly look: (look: StarLook, star: StarNumbers, phase: number) => { readonly look: StarLook; readonly star: StarNumbers; /** Turns since the dimmest moment, for a star that shows its rotation. */ readonly turn: number | null };
};

/** The plane of a pair's orbit: tilted to our line of sight as measured. Which way round on the sky is not known. */
export function orbitBasis(place: Vec3, tilt: number, id: string): Basis {
  const home = unit(scaled(place, -1));
  const [a, b] = basisFor(home);
  const w = chance(id, 31) * 2 * Math.PI;
  const side = plus(scaled(a, Math.cos(w)), scaled(b, Math.sin(w)));
  const pole = plus(scaled(home, tilt), scaled(side, Math.sqrt(1 - tilt * tilt)));
  const towards = unit(plus(home, scaled(pole, -dot(home, pole))));
  return [cross(towards, pole), towards, pole];
}

let drawer: Pairs | null = null;
export function lifeOfPair(couple: Couple, place: Vec3, id: string, days: number, type: string, light: readonly number[] | null): Life {
  const { pair, kind, kelvin, apartLy } = couple;
  const basis = orbitBasis(place, pair.tilt, id);
  const shape = light ?? Array.from(foldOf(pair, 50));
  const most = Math.max(...shape);
  return {
    manner: "pair", basis, couple, days, type, measured: light !== null, light: shape.map((v) => v / most),
    radiusLy: apartLy * 0.78 * (1 + Math.abs(pair.squash)),
    draw(s, bodies, from, phase) {
      const [x, z] = pairPlace(pair.squash, phase);
      const far = Math.hypot(x, z);
      const along = plus(scaled(basis[0], x / far), scaled(basis[1], z / far));
      const now: PairShape = { wide: [pair.hot / far, pair.cool / far], kelvin, weights: pair.weights, touching: kind === "touching", flows: kind === "one fills its lobe" };
      const size = apartLy * far;
      drawer = drawer?.of(bodies) ?? new Pairs(bodies);
      // Both stars go round their common middle, the lighter one farther out.
      drawer.draw(s, { from: plus(from, scaled(along, (-size * pair.weights) / (1 + pair.weights))), radiusLy: size, axes: [along, cross(basis[2], along), basis[2]] }, now);
    },
    both(middle, phase) {
      const [x, z] = pairPlace(pair.squash, phase);
      const to = plus(scaled(basis[0], x * apartLy), scaled(basis[1], z * apartLy));
      const own = (share: number, wide: number, k: number) => {
        const [from, radiusSuns] = [plus(middle, scaled(to, share)), (wide * apartLy) / SUN_RADIUS_LY];
        return { from, far: Math.hypot(...from), wide: (wide * apartLy) / Math.hypot(...from), star: { kelvin: k, radiusSuns, lightSuns: radiusSuns ** 2 * (k / 5772) ** 4 } };
      };
      const [near, back] = [own(-pair.weights / (1 + pair.weights), pair.hot, kelvin[0]), own(1 / (1 + pair.weights), pair.cool, kelvin[1])].sort((a, b) => a.far - b.far);
      const between = Math.hypot(...plus(scaled(near.from, 1 / near.far), scaled(back.from, -1 / back.far)));
      return [{ ...near, open: 1 }, { ...back, open: 1 - sharedArea(near.wide, back.wide, between) / (Math.PI * back.wide ** 2) }];
    },
    look: (look, star) => ({ look, star, turn: null }),
  };
}

export function lifeOfOne(manner: "patches" | "breath" | "waves", light: readonly number[], days: number, type: string, id: string): Life {
  const most = Math.max(...light);
  const dark = manner === "patches" ? darkness(light) : null;
  const swell = manner === "breath" ? breath(light) : null;
  const [low, high] = [Math.min(...light), Math.max(...light)];
  // Spots on the Sun's kind are cool holes in the light. On hot stars the patches are of other metals, and paler.
  const metals = /ACV|SXARI/.test(type);
  const spots = dark === null ? null : patches(dark, Math.floor(chance(id, 41) * 2 ** 31), metals ? 0.62 : 0.34);
  const stain = metals ? 0.36 : 1;
  return {
    manner, radiusLy: null, basis: null, couple: null, days, type, measured: true, light: light.map((v) => v / most), draw: null, both: null,
    look(look, star, phase) {
      if (spots !== null) return { look: { ...look, spots: 0, life: { spots, stain, wave: 0, beat: 0 } }, star, turn: phase };
      if (manner === "waves") return { look: { ...look, spots: 0, life: { spots: null, stain: 0, wave: 0.12, beat: phase }, light: look.light * 0.8 }, star, turn: null };
      const [warm, wide] = [high > low ? (at(light, phase) - low) / (high - low) : 0.5, at(swell!, phase)];
      return { look: { ...look, spots: 0, light: look.light * (0.5 + 0.55 * warm) }, star: { ...star, radiusSuns: star.radiusSuns * (1 + 0.08 * wide), kelvin: star.kelvin * (0.93 + 0.13 * warm) }, turn: null };
    },
  };
}

/** One repeat of a star's light in even steps from its dimmest moment, as shares of its usual light, and how long it takes. */
export function repeatOf(fold: Uint8Array, amplitude: number, ours: number, theirs: number, pair: boolean): { readonly light: number[]; readonly days: number } | null {
  const light = Array.from(fold, (v) => 1 - amplitude * (1 - v / 255));
  const times = theirs / ours;
  if (Math.abs(times - 1) < 0.02) return { light, days: theirs };
  // Two dips alike look like one dip twice as often. The catalogue, with years of watching, knows better.
  if (Math.abs(times - 2) < 0.03) return { light: [...light, ...light], days: theirs };
  if (Math.abs(times - 0.5) < 0.01) return { light: light.slice(0, light.length / 2).map((v, i) => (v + light[i + light.length / 2]) / 2), days: theirs };
  return pair ? null : { light, days: ours }; // where a pair's two periods do not agree, there is no shape to trust
}
/** Changes smaller than this are too near the noise of one light curve to say how they go. */
export const LEAST = { pair: 0.004, patches: 0.0015, breath: 0.004, waves: 0.0015 } as const;

/** A star that is quiet itself, with another that goes round it. */
export const lifeOfRound = (beside: Beside): Life => ({
  manner: "round", beside: { ...beside, waits: false }, days: beside.days, light: beside.apart.map((v) => v / Math.max(...beside.apart)), measured: true,
  radiusLy: null, basis: null, type: "", couple: null, draw: null, both: null, look: (look, star) => ({ look, star, turn: null }),
});

/** The life of one star of our map, or null when it has none that we can show. */
export async function bringLife(stars: Catalogue, source: Source, row: number, numbers: (row: number) => StarNumbers, place: Vec3): Promise<Life | null> {
  const [own, beside] = await Promise.all([
    ownLife(stars, source, row, numbers(row), place),
    import("./models/doubles").then((m) => m.bringBeside(stars, source, row, numbers)).catch((e: unknown) => (console.warn("no list of double stars", e), null)), // the star itself still lives
  ]);
  if (beside === null || own?.draw) return own; // two stars that nearly touch fill the picture, and a third far out would only confuse
  // Patches and waves hardly show beside a second star. A star that beats, like Polaris, keeps its beat.
  return own?.manner !== "breath" ? lifeOfRound(beside) : { ...own, beside: { ...beside, waits: true } };
}
async function ownLife(stars: Catalogue, source: Source, row: number, star: StarNumbers, place: Vec3): Promise<Life | null> {
  await stars.loadColumns(["hip", "tic_id", "vsx_type", "vsx_period_d"]);
  const [hip, type, tic] = [stars.column("hip")[row], stars.label("vsx_type", row), stars.column("tic_id")[row]];
  const known = Object.hasOwn(KNOWN_PAIRS, hip) ? KNOWN_PAIRS[hip] : null;
  const manner = known !== null ? "pair" : type === null ? null : mannerOf(type);
  if (manner === null) return null;
  const features = await loadLightFeatures(source, (t) => stars.rowOfTic(t) !== undefined);
  const seen = features.byTic.get(tic);
  const fold = seen === undefined || seen.periodD === null ? undefined : (await loadFolds(source, features)).get(tic);
  const [id, name] = [`s${row}`, type ?? ""];
  const repeat = fold === undefined || !((seen!.amplitude ?? 0) >= LEAST[manner]) ? null : repeatOf(fold, seen!.amplitude!, seen!.periodD!, known?.days ?? stars.column("vsx_period_d")[row], manner === "pair");
  if (known !== null) return lifeOfPair(knownCouple(known), place, id, known.days, name, repeat?.light ?? null);
  if (repeat === null) return null;
  if (manner !== "pair") return lifeOfOne(manner, repeat.light, repeat.days, name, id);
  return lifeOfPair(await coupleFrom(repeat.light, pairKindOf(name), repeat.days, star), place, id, repeat.days, name, repeat.light);
}
