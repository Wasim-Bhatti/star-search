// Study tier: SUPPORTING
//
// The Hubble Ultra Deep Field with its depth given back: which galaxies are in it, where each
// one is, and how long its light has been on the way. The picture was taken apart by
// src/starsearch/mapdata/deepfield.py; this reads what came out.
//
// Approach and trade-offs:
//   The field is a tenth as wide as the Moon and 30 billion light years long, a needle a
//   thousand times longer than it is wide. Flying through a needle shows nothing. So everything is
//   stretched sideways, sizes too, by one number (`STRETCH`), and the page says so. Lengths along
//   the way are true. From the Earth the stretch cannot be seen at all: it is what a telescope
//   does. That is why the view from home is the photograph itself.
import { DataError, type Source } from "../data";
import { plus, scaled } from "./camera";
import type { Vec3 } from "./frame";

export const FIELD_COLUMNS = 9;
/** How much wider than life the field is drawn, so that it fills the view. */
export const STRETCH = 1900;
export const STAR_FLAG = 2;

export type FieldInfo = {
  readonly count: number;
  /** The picture's width in pixels, and the size of the sheet of cut-outs. */
  readonly size: number;
  readonly atlas: readonly [number, number];
  /** Half the picture's width, as a slope: how far sideways for one step ahead. */
  readonly half: number;
  readonly ahead: Vec3;
  readonly right: Vec3;
  readonly up: Vec3;
  readonly tookLy: readonly number[];
  readonly tookYears: readonly number[];
  readonly source: string;
};
export type Field = { readonly info: FieldInfo; readonly rows: Uint16Array };

const bad = (what: string): never => {
  throw new DataError("field.json", "shape", what);
};
const numbers = (v: unknown, n: number, lo: number, hi: number, what: string): number[] =>
  Array.isArray(v) && v.length === n && v.every((x) => typeof x === "number" && x >= lo && x <= hi) ? (v as number[]) : bad(what);

export function parseField(json: unknown): FieldInfo {
  if (typeof json !== "object" || json === null) return bad("not an object");
  const j = json as Record<string, unknown>;
  if (j.format !== "star-search-field" || j.version !== 1) return bad("not a version 1 star-search-field file");
  const [count, size, arcsec] = numbers([j.count, j.size, j.half_width_arcsec], 3, 1, 1e5, "count, size and width");
  const way = (v: unknown, what: string): Vec3 => numbers(v, 3, -1, 1, what) as unknown as Vec3;
  const took = (j.light_took ?? {}) as Record<string, unknown>;
  const steps = Array.isArray(took.ly) ? took.ly.length : 0;
  if (steps < 2 || steps > 64) return bad("light_took");
  return {
    count, size, atlas: numbers(j.atlas, 2, 1, 16384, "atlas") as [number, number], half: Math.tan((arcsec / 3600) * (Math.PI / 180)),
    ahead: way(j.ahead, "ahead"), right: way(j.right, "right"), up: way(j.up, "up"),
    tookLy: numbers(took.ly, steps, 0, 1e12, "light_took.ly"), tookYears: numbers(took.years, steps, 0, 2e10, "light_took.years"),
    source: typeof j.source === "string" ? j.source.slice(0, 400) : bad("source"),
  };
}

export async function loadField(source: Source): Promise<Field> {
  const info = parseField(await source.json("field.json", 16 * 1024));
  const want = info.count * FIELD_COLUMNS * 2;
  const b = await source.bytes("field.bin", want);
  if (b.byteLength !== want) throw new DataError("field.bin", "truncated", `${b.byteLength} bytes, expected ${want}`);
  return { info, rows: new Uint16Array(b) };
}

export const lyOf = (f: Field, i: number): number => 10 ** ((f.rows[i * FIELD_COLUMNS + 6] / 65535) * 11);
/** Where a galaxy is, and half its width there, with everything `stretch` times wider than life. */
export function fieldPlace(f: Field, i: number, stretch: number): { at: Vec3; radius: number } {
  const { info, rows } = f;
  const o = i * FIELD_COLUMNS;
  const ly = lyOf(f, i);
  const k = info.half * stretch * ly;
  const across = plus(scaled(info.right, ((2 * rows[o]) / 65535 - 1) * k), scaled(info.up, (1 - (2 * rows[o + 1]) / 65535) * k));
  return { at: plus(scaled(info.ahead, ly), across), radius: (Math.max(rows[o + 4], rows[o + 5]) / info.size) * k };
}

/** How many years ago the light set out that now reaches us from so far away. */
export function lightTook(info: FieldInfo, ly: number): number {
  const { tookLy: x, tookYears: y } = info;
  let i = 1;
  while (i < x.length - 1 && x[i] < ly) i++;
  const t = Math.min(1, (ly - x[i - 1]) / (x[i] - x[i - 1]));
  return y[i - 1] + t * (y[i] - y[i - 1]);
}
