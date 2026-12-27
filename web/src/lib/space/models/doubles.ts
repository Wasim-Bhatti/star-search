// Study tier: SUPPORTING
//
// Double stars whose orbit is measured, read from `doubles.json` (built by
// `python -m starsearch.mapdata.doubles`), and where the second star is at any moment of a round.
//
// Approach and trade-offs:
//   Both stars go round their common middle. We stay with the star one came to, so the other goes round
//   it: the same ellipse, seen from one of the two, as astronomers draw it. Whoever comes to the second star sees the
//   first go round that.
//   A round takes years to centuries, so the picture runs it in seconds, starting from where the stars are
//   today. For eyes that want calm it stays at today.
//   The file is fetched when somebody comes to a star, not with the page: it holds 478 pairs.
import { DataError, type Catalogue, type Source } from "../../data";
import type { Vec3 } from "../frame";
import { cross, scaled } from "../camera";
import { daysSince2000, eccentricAnomaly, LY_PER_AU } from "../planets";
import type { StarNumbers } from "../starlook";
import { pathAt, type Orbit } from "./measured";

export type Double = Orbit & {
  readonly star: number; /** The second star's number on our map, or 0. */ readonly other: number;
  /** How well the orbit is known: 1 is best, 5 a first sketch. */ readonly grade: number; readonly by: string;
  /** The second star's light, worked out from its brightness. */ readonly partner: StarNumbers;
};
export const DOUBLES_FILE = "doubles.json";

const fail = (detail: string): never => {
  throw new DataError(DOUBLES_FILE, "type", detail);
};
const list = (x: unknown, most: number): readonly unknown[] => (Array.isArray(x) && x.length <= most ? x : fail(`expected a list of at most ${most}`));
const real = (x: unknown, min: number, max: number): number => (typeof x === "number" && x >= min && x <= max ? x : fail(`expected a number from ${min} to ${max}`));
const direction = (x: unknown): Vec3 => {
  const [a, b, c] = list(x, 3);
  return [real(a, -1, 1), real(b, -1, 1), real(c, -1, 1)];
};

export function parseDoubles(json: unknown): readonly Double[] {
  if (typeof json !== "object" || json === null || !("format" in json && "version" in json && "pairs" in json)) return fail("expected an object");
  if (json.format !== "star-search-doubles" || json.version !== 1) fail("not a version 1 star-search-doubles file");
  return list(json.pairs, 5000).map((x) => {
    const [star, other, days, squash, au, nearest, axes, grade, by, kelvin, light, wide] = list(x, 12);
    const [a, b] = list(axes, 2);
    return {
      star: real(star, 1, 1e8), other: real(other, 0, 1e8), days: real(days, 0.1, 1e7), squash: real(squash, 0, 0.99), au: real(au, 1e-3, 1e4),
      nearest: real(nearest, -1e8, 1e8), axes: [direction(a), direction(b)] as const, grade: real(grade, 1, 5),
      by: typeof by === "string" && by.length <= 12 ? by : fail("expected the short name of a paper"),
      partner: { kelvin: real(kelvin, 1000, 200_000), lightSuns: real(light, 0, 1e7), radiusSuns: real(wide, 1e-4, 3000) },
    };
  });
}

/** What the engine and the strip need of the other star of a pair. */
export type Beside = {
  /** From the star one is at to the other, in light years, after a share of a round since the closest approach. */ readonly at: (phase: number) => Vec3;
  readonly star: StarNumbers; /** Its row on our map, or -1. */ readonly row: number;
  readonly ring: readonly Vec3[]; /** How far apart they come, in light years. */ readonly reach: number; readonly up: Vec3;
  /** Where on the round they are today. */ readonly today: number;
  /** How far apart they are through one round, in AU. */ readonly apart: readonly number[];
  readonly days: number; readonly grade: number; readonly by: string;
};
export function besideOf(d: Double, second: boolean, star: StarNumbers, row: number, day = daysSince2000(new Date())): Beside {
  const side = second ? -1 : 1;
  const at = (phase: number): Vec3 => scaled(pathAt(d, eccentricAnomaly(2 * Math.PI * phase, d.squash)), side);
  return {
    at, star, row, days: d.days, grade: d.grade, by: d.by,
    ring: Array.from({ length: 256 }, (_, k) => scaled(pathAt(d, (k / 128) * Math.PI), side)),
    reach: d.au * (1 + d.squash) * LY_PER_AU, up: cross(d.axes[0], d.axes[1]),
    today: (((day - d.nearest) / d.days) % 1 + 1) % 1,
    apart: Array.from({ length: 50 }, (_, k) => Math.hypot(...at(k / 50)) / LY_PER_AU),
  };
}

let asked: Promise<readonly Double[]> | null = null;
/** The other star beside this one, or null when nobody has measured such an orbit. */
export async function bringBeside(stars: Catalogue, source: Source, row: number, numbers: (row: number) => StarNumbers): Promise<Beside | null> {
  asked ??= source.json(DOUBLES_FILE, 256 * 1024).then(parseDoubles);
  asked.catch(() => (asked = null)); // a failed load can be tried again
  const ids = stars.column("star_id");
  const id = ids[row];
  const found = (await asked).find((d) => d.star === id || d.other === id);
  if (found === undefined) return null;
  const second = found.star !== id;
  const other = ids.indexOf(second ? found.star : found.other);
  return besideOf(found, second, other < 0 ? found.partner : numbers(other), other);
}
