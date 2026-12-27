// Study tier: SUPPORTING
//
// Real places inside other galaxies (clouds where stars are born, clusters, stars that blew up): which ones a galaxy has,
// where each stands in it, and which star we stand beside when we visit it.
//
// Approach and trade-offs:
//   A telescope tells the direction of such a place exactly and its depth not at all. A disc is thin, so we follow the
//   line of sight until it meets the disc, and that is where the place goes. In a galaxy that we see from the edge that
//   line runs along the disc and meets it nowhere in particular, and a round galaxy has no disc. There the place gets the
//   distance of the galaxy's middle, which is a guess, and `sure` says so. The same goes for a place whose line meets
//   the disc's plane far outside the disc: a ball of old stars that circles the galaxy, say.
//   At the place itself there is nothing to draw yet, so a visit ends beside the nearest invented star (invented.ts), one
//   of the bright ones, and a blue one where stars are young. Outside the galaxy no star is invented, and then
//   `beside` gives null.
//   The lists come from space/galaxy-places.json (by hand, with stories) and space/supernovae.json (by a program,
//   supernovae.py), both by the galaxy's name in deep/names.json.
import { DataError } from "../../data";
import { basisFor, dot, scaled } from "../camera";
import { minus, place, type Vec3 } from "../frame";
import { sizesAt, starIn, type Cube, type Home } from "./invented";
import type { GalaxyModel } from "./show";

export const [PLACES, BLASTS] = ["galaxy-places.json", "supernovae.json"] as const;
const KINDS = ["cloud", "cluster", "blast", "remnant", "hole", "pulsar", "star"] as const;
/** What has been measured of a cloud or a cluster; null where nobody has, or where we have not found it. */
export type Look = {
  /** Widths on the sky in arcminutes. In a cluster they are those of the glowing gas round it. */ readonly long: number | null; readonly short: number | null;
  /** Which way the long side points, in degrees from north towards east, as astronomers count it. */ readonly angle: number | null;
  /** Years since it was born, or since the star blew up. */ readonly age: number | null;
  /** The circle on the sky that holds half its light, from the middle, in light years. */ readonly half: number | null;
  /** How many Suns its stars weigh. */ readonly suns: number | null;
  /** For each measured field, who measured it. */ readonly from: ReadonlyMap<string, string>;
};
export type RealPlace = {
  readonly look: Look | null;
  readonly name: string; readonly kind: (typeof KINDS)[number]; readonly what: string; readonly story: string;
  /** Where it is in our sky, in degrees along and off the Milky Way. */ readonly l: number; readonly b: number;
  /** The article it was read in, the sentence it rests on, and the day; null for a star that blew up and is only on the list. */
  readonly source: { readonly page: string; readonly quote: string; readonly read: string } | null;
};
/** The kinds that have a width, and so something to draw. A star that blew up long ago left nothing that we could see. */
export const isSite = (p: RealPlace): boolean => p.kind === "cloud" || p.kind === "cluster" || p.kind === "remnant";
type ByGalaxy = ReadonlyMap<string, readonly RealPlace[]>;

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const reader = (file: string) => {
  const bad = (why: string): never => {
    throw new DataError(file, "shape", why);
  };
  return {
    bad,
    text: (v: unknown, most: number): string => (typeof v === "string" && v.length > 0 && v.length <= most ? v : bad("a text")),
    real: (v: unknown, lo: number, hi: number): number => (typeof v === "number" && v >= lo && v <= hi ? v : bad("a number out of range")),
    /** The part of the file that holds a list for each galaxy. */
    galaxies: (json: unknown, format: string): [string, unknown[]][] => {
      if (!isRecord(json) || json.format !== format || json.version !== 1 || !isRecord(json.galaxies)) return bad(`not a ${format} file`);
      return Object.entries(json.galaxies).map(([name, list]) => (Array.isArray(list) && list.length <= 200 ? [name, list] : bad(name)));
    },
  };
};

export function parsePlaces(json: unknown): ByGalaxy {
  const { bad, text, real, galaxies } = reader(PLACES);
  const sources = (isRecord(json) && Array.isArray(json.sources) && json.sources.length <= 40 ? json.sources : bad("sources")).map((s) => text(s, 160));
  const FIELDS = { long: [0.01, 60], short: [0.01, 60], angle: [0, 180], age: [1, 1.4e10], half: [0.1, 500], suns: [10, 1e8] } as const;
  const lookOf = (x: unknown): Look => {
    if (!isRecord(x) || !isRecord(x.from)) return bad("look");
    const from = x.from;
    const field = (k: keyof typeof FIELDS): number | null => (x[k] === undefined ? null : real(x[k], FIELDS[k][0], FIELDS[k][1]));
    const who = Object.keys(FIELDS).filter((k) => x[k] !== undefined).map((k): [string, string] => [k, sources[real(from[k], 0, sources.length - 1)] ?? bad(`who measured ${k}`)]);
    return { long: field("long"), short: field("short"), angle: field("angle"), age: field("age"), half: field("half"), suns: field("suns"), from: new Map(who) };
  };
  return new Map(galaxies(json, "star-search-galaxy-places").map(([galaxy, list]) => [galaxy, list.map((p): RealPlace => {
    if (!isRecord(p)) return bad(galaxy);
    return {
      name: text(p.name, 60), kind: KINDS.find((k) => k === p.kind) ?? bad(`${galaxy}: kind`), what: text(p.what, 60), story: text(p.story, 200),
      l: real(p.l, 0, 360), b: real(p.b, -90, 90), look: p.look === undefined ? null : lookOf(p.look), source: { page: text(p.page, 80), quote: text(p.quote, 420), read: text(p.read, 10) },
    };
  })]));
}

/** What sort of star it was, by the third column of the list: not known, a dead one, a heavy one. */
const SORTS = ["", " It was a small, dead star that blew up as a whole.", " It was a heavy star whose middle fell in on itself."] as const;
export function parseBlasts(json: unknown): ByGalaxy {
  const { bad, text, real, galaxies } = reader(BLASTS);
  return new Map(galaxies(json, "star-search-supernovae").map(([galaxy, list]) => [galaxy, list.map((s): RealPlace => {
    if (!Array.isArray(s)) return bad(galaxy);
    const year = real(s[0], 1000, 3000);
    return { name: text(s[1], 20), kind: "blast", what: `A star that blew up in ${year}`, story: `The light of the blast reached us in ${year}.${SORTS[real(s[4], 0, 2)]}`, l: real(s[2], 0, 360), b: real(s[3], -90, 90), look: null, source: null };
  })]));
}

/** The places of one galaxy, those with a story first. A star that is on both lists comes once. */
export function placesOf(galaxy: string, told: ByGalaxy, blasts: ByGalaxy): readonly RealPlace[] {
  const first = told.get(galaxy) ?? [];
  return [...first, ...(blasts.get(galaxy) ?? []).filter((s) => !first.some((p) => p.name === s.name))];
}

/** Where a line of sight meets the galaxy, in its radii and along its own axes. `sure` is false where the depth is a guess. */
export function standsAt(m: Pick<GalaxyModel, "at" | "axis" | "radiusLy" | "recipe">, { l, b }: Pick<RealPlace, "l" | "b">): { readonly at: Vec3; readonly sure: boolean } {
  const [way, basis] = [place(l, b, 1), basisFor(m.axis)];
  const inside = (depth: number): Vec3 => {
    const off = scaled(minus(scaled(way, depth), m.at), 1 / m.radiusLy);
    return [dot(off, basis[0]), dot(off, basis[1]), dot(off, basis[2])];
  };
  const lean = dot(way, basis[2]);
  // why 0.15: seen from so near its edge (9 degrees), a degree of doubt in the disc's tilt moves a place by an eighth of its way out. Andromeda, at 13 degrees, still counts.
  if (m.recipe.form !== "round" && Math.abs(lean) > 0.15) {
    const at = inside(dot(m.at, basis[2]) / lean);
    if (Math.hypot(...at) < 1.35) return { at, sure: true };
  }
  return { at: inside(dot(way, m.at)), sure: false };
}

/** The invented star to stand beside: a bright one within a few cubes of the place. Null where the galaxy has none. */
export function beside(shape: Omit<Home, "apart">, at: Vec3, kind: RealPlace["kind"]): { readonly size: number; readonly cube: Cube } | null {
  const g: Home = { ...shape, apart: null };
  const young = kind === "cloud"; // where stars are born
  let [best, least]: [{ size: number; cube: Cube } | null, number] = [null, Infinity];
  // From the fourth size on, whose stars are bright. A wider cube holds a rarer star, so it is only asked where the smaller ones had none.
  for (const { k } of sizesAt(g, at).slice(3)) {
    const cell = 2 ** k / g.radiusLy;
    const mid = at.map((v) => Math.floor(v / cell));
    for (let n = 0; n < 7 ** 3; n++) {
      const cube: Cube = [mid[0] + (n % 7) - 3, mid[1] + (Math.floor(n / 7) % 7) - 3, mid[2] + Math.floor(n / 49) - 3];
      const star = starIn(g, k, cube);
      if (star === null) continue;
      // A star of the wrong colour counts as twice as far, so that a blue one is taken only if it is near.
      const far = Math.hypot(star.at[0] - at[0], star.at[1] - at[1], star.at[2] - at[2]) * (young && star.hue !== "blue" ? 2 : 1);
      if (far < least) [best, least] = [{ size: k, cube }, far];
    }
    if (best !== null && least < 3 * cell) break;
  }
  return best;
}
