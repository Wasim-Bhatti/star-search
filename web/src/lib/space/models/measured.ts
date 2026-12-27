// Study tier: SUPPORTING
//
// What somebody has measured of clusters and black holes, read from `measured.json` (built by
// `python -m starsearch.mapdata.measured`) and `feeding.json` (`python -m starsearch.mapdata.feeding`),
// and where the star beside a black hole is today.
//
// Approach and trade-offs:
//   One small file of numbers, checked at the door like every other. The page works without it: then
//   every model has the usual numbers for its kind, as before, and the cards say so.
//   The star goes round by the same sum as our planets (`eccentricAnomaly`, CORE C9). The pipeline has
//   already turned the angles of the orbit into two directions in space, so nothing is left here but
//   an ellipse. A black hole that feeds has the same numbers and a few more, so it goes through the same
//   reader. What nobody can see stays unknown: for most of these orbits the mirror image, along
//   our line of sight, would fit the measurements just as well.
//   A cluster's number of stars is not in the lists, but its weight is. We let 2,000 stars be born by
//   the same law the model uses, let them age, and ask how many shine for each Sun of weight left.
import { DataError } from "../../data";
import { place, type Vec3 } from "../frame";
import { eccentricAnomaly, LY_PER_AU } from "../planets";
import { hydrogenYears, lifeOf, newbornMass } from "./population";
import type { StarNumbers } from "../starlook";

/** An ellipse round a heavy thing, and where on it a star was. */
export type Orbit = {
  readonly days: number; readonly squash: number; readonly au: number; /** Days since 2000 of a closest approach. */ readonly nearest: number;
  /** Towards closest approach, and a quarter turn on. */ readonly axes: readonly [Vec3, Vec3];
};
export type Sleeper = Orbit & {
  readonly name: string; readonly at: Vec3; readonly ly: number; /** The distance may be off by this share. */ readonly off: number;
  readonly suns: number; readonly between: readonly [number, number];
  readonly star: StarNumbers; /** The star's weight in Suns. */ readonly weight: number;
  /** Whether the mirror image is ruled out. */ readonly sure: boolean;
  /** What is known of its meals; null for one that sleeps. */ readonly feeds: Feeds | null;
};
export type Feeds = {
  /** Another name, or "". */ readonly also: string; /** How far its orbit is tilted, in degrees: 0 is seen from above. */ readonly tilt: number;
  /** It eats from the star's wind, and not from a stream. */ readonly wind: boolean;
  /** Who weighed it, and who says how far it is. */ readonly weighed: string; readonly placed: string;
  /** Who timed the orbit, and where the star's heat and width are from. */ readonly timed: string; readonly heat: string; readonly width: string;
};
export type Weighed = { readonly suns: number; readonly off: number; readonly by: string };
/** One value per cluster, 0 where nobody has measured it. `age` is a power of ten, and `half` and `core` are in light
 * years: half the light lies within the first, and at the second the cluster is about half as bright as in its middle. */
type Columns = { readonly half: readonly number[]; readonly age: readonly number[]; readonly suns: readonly number[] };
export type ClusterNumbers = Columns & { /** The row of `agePapers`. */ readonly ageBy: readonly number[] };
export type GlobularNumbers = Columns & {
  readonly core: readonly number[];
  /** How much shorter the short way across is than the long one, as we see it. */ readonly flat: readonly number[];
  /** How the long way lies: degrees from galactic north towards growing longitude. */ readonly turn: readonly number[];
  /** Of the stars that burn helium in their heart: -1 where all are red, 1 where all are blue. Null where nobody has counted. */ readonly blue: readonly (number | null)[];
  /** Iron beside the Sun's as a power of ten, -2.4 to 0; null where unknown. */ readonly metals: readonly (number | null)[];
};
export type Measured = { readonly near: readonly Sleeper[]; readonly galaxies: ReadonlyMap<number, Weighed>; readonly clusters: ClusterNumbers; readonly globulars: GlobularNumbers; readonly agePapers: readonly string[] };

export const MEASURED_FILE = "measured.json";
export const FEEDING_FILE = "feeding.json";
/** Only stars this heavy, in Suns, blow a wind that is strong enough to feed a black hole well. In our list the next one has 3.6. */
const WINDY = 10;
const EMPTY = { half: [], age: [], suns: [], ageBy: [], core: [], flat: [], turn: [], blue: [], metals: [] };
export const NOTHING_MEASURED: Measured = { near: [], galaxies: new Map(), clusters: EMPTY, globulars: EMPTY, agePapers: [] };

let reading = MEASURED_FILE; // named in errors; reading never waits, so two files cannot mix
const fail = (detail: string): never => {
  throw new DataError(reading, "type", detail);
};
type Json = { readonly [k: string]: unknown };
const record = (x: unknown): Json => (typeof x === "object" && x !== null && !Array.isArray(x) ? (x as Json) : fail("expected an object"));
const list = (x: unknown, most: number): unknown[] => (Array.isArray(x) && x.length <= most ? x : fail(`expected a list of at most ${most}`));
const real = (x: unknown, min: number, max: number): number => (typeof x === "number" && x >= min && x <= max ? x : fail(`expected a number from ${min} to ${max}`));
const words = (x: unknown, most: number): string => (typeof x === "string" && x.length > 0 && x.length <= most ? x : fail("expected short text"));
const direction = (x: unknown): Vec3 => {
  const [a, b, c] = list(x, 3);
  return [real(a, -1, 1), real(b, -1, 1), real(c, -1, 1)];
};

function besideStar(x: unknown): Sleeper {
  const r = record(x);
  const ly = real(r.ly, 1, 1e7);
  const [a, b] = list(r.axes, 2);
  const [low, high] = list(r.between, 2);
  const [kelvin, radiusSuns] = [real(r.kelvin, 1000, 200_000), real(r.wide, 1e-3, 2000)];
  return {
    name: words(r.name, 40), ly, at: place(real(r.l, 0, 360), real(r.b, -90, 90), ly), off: real(r.off, 0, 1),
    suns: real(r.suns, 1, 1000), between: [real(low, 0, 1000), real(high, 0, 1000)] as const,
    star: { kelvin, radiusSuns, lightSuns: radiusSuns ** 2 * (kelvin / 5772) ** 4 }, weight: real(r.star, 0.01, 300),
    days: real(r.days, 0.01, 1e6), squash: real(r.squash, 0, 0.999), au: real(r.au, 1e-4, 1e4), nearest: real(r.nearest, -1e6, 1e6),
    axes: [direction(a), direction(b)] as const, sure: r.sure === true, feeds: null,
  };
}

/** The black holes that pull gas from a star, in the order of the file, which never changes. */
export function parseFeeding(json: unknown): Sleeper[] {
  reading = FEEDING_FILE;
  const all = record(json);
  if (all.format !== "star-search-feeding" || all.version !== 1) fail("not a version 1 star-search-feeding file");
  const sources = list(all.sources, 60).map((s) => words(s, 400));
  return list(all.list, 200).map((x) => {
    const [r, hole] = [record(x), besideStar(x)];
    const from = record(r.from);
    const who = (k: string): string => sources[real(from[k], 0, sources.length - 1)] ?? fail("a source is not in the list");
    const also = r.also === "" ? "" : words(r.also, 40);
    return { ...hole, feeds: { also, tilt: real(r.tilt, 0, 90), wind: hole.weight > WINDY, weighed: who("suns"), placed: who("ly"), timed: who("days"), heat: who("kelvin"), width: who("wide") } };
  });
}

export function parseMeasured(json: unknown): Measured {
  reading = MEASURED_FILE;
  const all = record(json);
  if (all.format !== "star-search-measured" || all.version !== 1) fail("not a version 1 star-search-measured file");
  const columns = (x: unknown, most: Readonly<Record<string, number>>): number[][] => {
    const c = record(x);
    const all = Object.entries(most).map(([k, top]) => list(c[k], 20_000).map((v) => real(v, 0, top)));
    return all.every((v) => v.length === all[0].length) ? all : fail("the columns of the clusters differ in length");
  };
  const agePapers = list(all.age_papers, 20).map((s) => words(s, 80));
  const usual = { half: 5000, age: 11, suns: 1e8 };
  const [half, age, suns, ageBy] = columns(all.clusters, { ...usual, age_by: agePapers.length - 1 });
  const [ballHalf, ballAge, ballSuns, core, flat, turn] = columns(all.globulars, { ...usual, core: 5000, flat: 0.9, turn: 180 });
  const known = (x: unknown, min: number, max: number): (number | null)[] => {
    const c = list(x, 20_000).map((v) => (v === null ? null : real(v, min, max)));
    return c.length === ballHalf.length ? c : fail("the columns of the clusters differ in length");
  };
  const balls = record(all.globulars);
  return {
    near: list(all.near, 200).map(besideStar),
    galaxies: new Map(list(all.galaxies, 5000).map((x) => {
      const [row, suns, off, by] = list(x, 4);
      return [real(row, 0, 1e7), { suns: real(suns, 1, 1e12), off: real(off, 0, 1000), by: words(by, 80) }];
    })),
    clusters: { half, age, suns, ageBy },
    globulars: { half: ballHalf, age: ballAge, suns: ballSuns, core, flat, turn, blue: known(balls.blue, -1, 1), metals: known(balls.metals, -3, 1) },
    agePapers,
  };
}

/** A point of the star's path, in light years from the hole. `e` is Kepler's angle, 0 at closest approach. */
export function pathAt(s: Orbit, e: number): Vec3 {
  const size = s.au * LY_PER_AU;
  const [along, across] = [size * (Math.cos(e) - s.squash), size * Math.sqrt(1 - s.squash ** 2) * Math.sin(e)];
  const [p, q] = s.axes;
  return [along * p[0] + across * q[0], along * p[1] + across * q[1], along * p[2] + across * q[2]];
}
/** Where the star is on a day, seen from the hole. */
export const starBeside = (s: Orbit, days: number): Vec3 => pathAt(s, eccentricAnomaly((2 * Math.PI * (days - s.nearest)) / s.days, s.squash));

/** How many shining stars of `lightest` Suns and more a cluster of this weight and age has. */
export function starsIn(suns: number, years: number, lightest: number): number {
  const born = 2000;
  let [shining, weight] = [0, 0];
  for (let i = 0; i < born; i++) {
    const m = newbornMass((i + 0.5) / born, 0.08);
    const alive = lifeOf(m, years) !== null;
    if (alive && m >= lightest) shining++;
    // A burnt-out star leaves a white dwarf of about 0.6 Suns, a heavy one 1.4 or more, if it stays at all.
    weight += alive || hydrogenYears(m) > years ? m : m < 8 ? 0.6 : 1.4;
  }
  return Math.round((shining / weight) * suns);
}
