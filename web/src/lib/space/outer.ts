// Study tier: SUPPORTING
//
// The galaxies of the cosmic web whose width and tilt somebody has measured. Our map had them as points only.
//
// Approach and trade-offs:
//   They are put behind the named galaxies in one list, so that everything that draws, taps or models a galaxy works
//   for them as it stands: a row past the last named one is one of these. A list of their own would have needed each
//   of those steps twice.
//   Their places are read from the web's own file, so that a disc stands exactly on its point. Hence a file that says
//   which row of that file each one is.
//   A link names a galaxy by its number in the PGC catalogue. Our rows move when the list is made anew, and that does not.
//   The three files are 2 MB, so they are fetched only by those who go among the galaxies.
import { DataError, type Source } from "../data";
import { checkFaces, FACE_BYTES } from "./models/faces";

const WHO = "cosmos-who.bin";
const SHAPES = "cosmos-shapes.bin";
const FACES = "cosmos-faces.bin";
const [WHO_BYTES, SHAPE_BYTES, MOST] = [8, 5, 1_000_000];

export type Outer = {
  /** Each one's row in the cosmic web. */ readonly rows: Uint32Array;
  /** 0 where it is in no such list. */ readonly pgc: Uint32Array;
  /** As `Space.shapes` has them. */ readonly shapes: Int8Array;
};

export function parseOuter(who: ArrayBuffer, shapes: ArrayBuffer, webCount: number): Outer {
  const bad = (file: string, why: string): never => {
    throw new DataError(file, "malformed", why);
  };
  const n = who.byteLength / WHO_BYTES;
  if (!Number.isInteger(n) || n === 0) return bad(WHO, `${who.byteLength} bytes is no whole number of galaxies`);
  if (shapes.byteLength !== n * SHAPE_BYTES) return bad(SHAPES, `${shapes.byteLength} bytes for ${n} galaxies`);
  const both = new Uint32Array(who);
  const rows = new Uint32Array(n);
  const pgc = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    rows[i] = both[2 * i];
    pgc[i] = both[2 * i + 1];
    if (rows[i] >= webCount || (i > 0 && rows[i] <= rows[i - 1])) return bad(WHO, `galaxy ${i} points at row ${rows[i]}`);
  }
  return { rows, pgc, shapes: new Int8Array(shapes) };
}

export const loadOuter = async (source: Source, webCount: number): Promise<Outer> => {
  const [who, shapes] = await Promise.all([source.bytes(WHO, MOST * WHO_BYTES), source.bytes(SHAPES, MOST * SHAPE_BYTES)]);
  return parseOuter(who, shapes, webCount);
};
/** What their photographs show, as in models/faces.ts. */
export const loadOuterFaces = async (source: Source, count: number): Promise<Uint8Array> => checkFaces(await source.bytes(FACES, MOST * FACE_BYTES), count, FACES);

/** The named galaxies with these behind them: places as in the files, three numbers each, and shapes, five each. */
export function joined(named: Uint16Array, namedShapes: Int8Array, web: Uint16Array, outer: Outer): { readonly rows: Uint16Array; readonly shapes: Int8Array } {
  const rows = new Uint16Array(named.length + 3 * outer.rows.length);
  rows.set(named);
  outer.rows.forEach((row, i) => rows.set(web.subarray(3 * row, 3 * row + 3), named.length + 3 * i));
  const shapes = new Int8Array(namedShapes.length + outer.shapes.length);
  shapes.set(namedShapes);
  shapes.set(outer.shapes, namedShapes.length);
  return { rows, shapes };
}
