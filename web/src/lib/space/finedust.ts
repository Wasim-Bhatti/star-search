// Study tier: SUPPORTING
//
// The measured dust round the Sun in steps of 16 light years, four times finer than the wide map (dust.ts): the list of its
// bricks, and the block on the card that they are put into. docs/data/sources/dust-near.md says how it was made.
//
// Approach and trade-offs:
//   The files hold only the bricks with dust in them. On the card they become one plain block again: 38 MB, no more than a
//   table of bricks would need with nearly all of them full, and the card then blends between any two numbers by itself.
//   It is shown when all of it is there. A half filled block would show straight edges, and at its rim the data already
//   agrees with the wide map, so the change is seen only as threads that become sharp.
//   The stars go on using the wide map for the dust before them. Only the difference between two sums counts there, one from
//   the Sun and one from the eye, and ten looks for each star would miss clouds as thin as these or hit them by chance.
import { DataError, type Source } from "../data";
import { unpack } from "./dust";
import { block, type GL } from "./gl/kit";

const LY_PER_PC = 3.26156;
const [SIDE, EACH_WAY, FILES] = [32, [16, 16, 5], 16] as const;
const BRICK = SIDE ** 3;
export const FINE = {
  wide: EACH_WAY[0] * (SIDE - 1) + 1, high: EACH_WAY[2] * (SIDE - 1) + 1,
  /** Half its sides in light years, from the middle to the middles of its outermost numbers. */
  half: [1240 * LY_PER_PC, 1240 * LY_PER_PC, 387.5 * LY_PER_PC],
  /** What the largest byte stands for, as in dust.ts. */
  mostMagPerLy: 0.1 / LY_PER_PC,
} as const;
const FOLDER = "dust/";
const FILE = `${FOLDER}index.json`;

export type Brick = { /** Which one it is, counted from the corner. */ readonly at: readonly [number, number, number]; readonly file: number; readonly place: number };
export type FineIndex = { /** How many bricks each file holds. */ readonly files: readonly number[]; readonly bricks: readonly Brick[]; readonly credits: readonly string[] };
export function parseFine(json: unknown): FineIndex {
  const bad = (what: string): never => {
    throw new DataError(FILE, "shape", what);
  };
  const j = (typeof json === "object" && json !== null ? json : bad("not an object")) as Record<string, unknown>;
  if (j.format !== "star-search-dust" || j.version !== 1) return bad("not a version 1 star-search-dust file");
  // The shader is written for these numbers.
  if (j.step_pc !== 5 || j.side !== SIDE || j.top_mag_per_pc !== 0.1 || String(j.bricks_each_way) !== String(EACH_WAY)) return bad("cut in another way than we read it");
  const whole = (x: unknown, below: number): boolean => Number.isInteger(x) && (x as number) >= 0 && (x as number) < below;
  const files = j.files;
  if (!Array.isArray(files) || files.length !== FILES || !files.every((n) => whole(n, EACH_WAY[0] * EACH_WAY[1] * EACH_WAY[2] + 1))) return bad("files");
  if (!Array.isArray(j.bricks) || j.bricks.length !== files.reduce((sum, n) => sum + n, 0)) return bad("bricks");
  const bricks = j.bricks.map((b: unknown): Brick => {
    if (!Array.isArray(b) || !EACH_WAY.every((n, i) => whole(b[i], n)) || !whole(b[3], FILES) || !whole(b[4], files[b[3]])) return bad(`brick ${JSON.stringify(b)}`);
    return { at: [b[0], b[1], b[2]], file: b[3], place: b[4] };
  });
  return { files, bricks, credits: Array.isArray(j.credits) ? j.credits.slice(0, 9).map((c) => String(c).slice(0, 600)) : bad("credits") };
}

/** The bricks of one file, 32,768 bytes each. */
export const loadBricks = async (source: Source, index: FineIndex, file: number): Promise<Uint8Array> =>
  unpack(`${FOLDER}${file}.bin`, await source.bytes(`${FOLDER}${file}.bin`, 3e6), index.files[file] * BRICK);

/** Fetches all of it into a block on the card, one file after the other so that no picture waits for more than one. Null when the card takes no block of this size. */
export async function bringFine(gl: GL, source: Source): Promise<WebGLTexture | null> {
  if (gl.getParameter(gl.MAX_3D_TEXTURE_SIZE) < FINE.wide) return null;
  const index = parseFine(await source.json(FILE, 1e5));
  const texture = block(gl, FINE.wide, FINE.high, null);
  for (let file = 0; file < FILES; file++) {
    const bytes = await loadBricks(source, index, file);
    gl.bindTexture(gl.TEXTURE_3D, texture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    for (const { at: [x, y, z], place } of index.bricks.filter((b) => b.file === file))
      gl.texSubImage3D(gl.TEXTURE_3D, 0, x * (SIDE - 1), y * (SIDE - 1), z * (SIDE - 1), SIDE, SIDE, SIDE, gl.RED, gl.UNSIGNED_BYTE, bytes, place * BRICK);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }
  return texture;
}
