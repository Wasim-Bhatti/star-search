// Study tier: SUPPORTING
//
// The named voids: vast rooms between the galaxies with almost nothing in them. Which one is a place in?
//
// Approach and trade-offs:
//   The list (src/starsearch/mapdata/voids.py) gives each void as a ball, although real ones are crooked and
//   have no edge. That is enough to say "you are in the Local Void", and too little to say where it ends, so the
//   picture draws the edge as a dashed line. What is seen in the ball comes from the measured crowding (crowding.ts).
//   Where two balls overlap the smaller one gives the name, because it says more.
//   809 distances are quick to work out, so there is no index of them.
import { DataError, type Source } from "../data";
import { length, minus, place, type Vec3 } from "./frame";

const FILE = "voids.json";
const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
export type Void = {
  readonly name: string; readonly at: Vec3;
  /** How far its middle is, and its radius, in light years. */
  readonly ly: number; readonly radiusLy: number;
  readonly source: string;
  /** One people speak of, one within about 70 million light years, or one that only a survey's list knows. */
  readonly kind: "famous" | "near" | "survey";
  /** Its galaxies beside those of the same room around it, counted in our own map; null where our map cannot say. */
  readonly crowd: number | null;
  readonly note: string;
};

export function parseVoids(json: unknown): Void[] {
  const bad = (why: string): never => {
    throw new DataError(FILE, "malformed", why);
  };
  if (!isRecord(json) || json.format !== "star-search-voids" || json.version !== 1 || !Array.isArray(json.voids) || json.voids.length > 5000) return bad("not a version 1 list of voids");
  return json.voids.map((v: unknown, i) => {
    if (!isRecord(v)) return bad(`void ${i}`);
    const number = (key: string, least: number, most: number): number => {
      const x = v[key];
      return typeof x === "number" && x >= least && x <= most ? x : bad(`void ${i}: ${key}`);
    };
    const words = (x: unknown, most: number): string => (typeof x === "string" && x.length <= most ? x : bad(`void ${i}: words`));
    const kind = v.kind === "famous" || v.kind === "near" || v.kind === "survey" ? v.kind : bad(`void ${i}: kind`);
    const ly = number("ly", 1e6, 1e10);
    return {
      name: words(v.name, 80), at: place(number("l", 0, 360), number("b", -90, 90), ly), ly, radiusLy: number("radius_ly", 1e6, 1e9), source: words(v.source, 200), kind,
      crowd: v.crowd === undefined ? null : number("crowd", 0, 100), note: v.note === undefined ? "" : words(v.note, 400),
    };
  });
}

export async function loadVoids(source: Source): Promise<Void[]> {
  return parseVoids(await source.json(FILE, 1e6));
}

/**
 * The smallest void that holds this place, or null. `ratio` is how many galaxies our own map finds here beside the usual
 * number, or null where it cannot say. Where it finds as many as usual there is no void, whatever the balls say: two of
 * them reach over our own group of galaxies.
 */
export function voidAt(voids: readonly Void[], p: Vec3, ratio: number | null): Void | null {
  if (ratio !== null && ratio >= 1) return null;
  let best: Void | null = null;
  for (const v of voids) if ((best === null || v.radiusLy < best.radiusLy) && length(minus(v.at, p)) < v.radiusLy) best = v;
  return best;
}
