// Study tier: SUPPORTING
//
// What galaxies look like on their photographs: how many arms, how tightly wound, whether with a bar, how big the
// middle, and whether something pulled them out of shape.
//
// Approach and trade-offs:
//   A type such as "Sb" says roughly how a galaxy looks. These answers say it for the one galaxy. They come from
//   Zoobot, a program that learned from the volunteers of Galaxy Zoo (docs/data/sources/galaxy-shapes.md), so they
//   are judgements and not measurements: each has the share of people who would say the same, and is missing where
//   that is under a half. The model then guesses only what is missing.
//   The words are in faces.json as well. They are typed here because the drawing depends on their order, and a test
//   holds the two together.
import { DataError } from "../../data";

export const FACE_BYTES = 11;
export const QUESTIONS = {
  arms: ["1", "2", "3", "4", "more than 4"],
  wound: ["tight", "medium", "loose"],
  bar: ["none", "weak", "strong"],
  bulge: ["none", "small", "moderate", "large", "dominant"],
  merging: ["no", "a little disturbed", "much disturbed", "merging"],
} as const;
export type Question = keyof typeof QUESTIONS;
const ORDER = Object.keys(QUESTIONS) as Question[];
/** The answer to each question, counted from 1 in the order above, with the share of people who would give it, in percent. A question without a sure answer is left out. */
export type Face = {
  readonly [q in Question]?: { readonly answer: number; /** Missing for the galaxies in cubes: more than half. */ readonly sure?: number };
} & {
  /** Who said what kind of galaxy it is, where it was not HyperLEDA's old list. */
  readonly kindBy?: "atlas" | "program";
  /** Its width on the sky is the Siena Galaxy Atlas's, not HyperLEDA's. */
  readonly widthBy?: "atlas";
  /** The motions of its stars or gas show which edge is nearer to us. A photograph alone does not. */
  readonly nearSide?: true;
};
export const NO_FACE: Face = {};

/** Refuses a file that is not a whole number of galaxies long, or has another number of them than its list. */
export function checkFaces(bytes: ArrayBuffer, count: number, file: string): Uint8Array {
  if (bytes.byteLength !== count * FACE_BYTES) throw new DataError(file, "truncated", `${bytes.byteLength} bytes for ${count} galaxies`);
  return new Uint8Array(bytes);
}
export function faceOf(faces: Uint8Array | null, row: number): Face {
  const at = row * FACE_BYTES;
  if (faces === null || at + FACE_BYTES > faces.length) return NO_FACE;
  const flags = faces[at];
  const said = ORDER.flatMap((q, i) => {
    const [answer, sure] = [faces[at + 1 + 2 * i], faces[at + 2 + 2 * i]];
    return answer >= 1 && answer <= QUESTIONS[q].length ? [[q, { answer, sure }] as const] : [];
  });
  return { ...Object.fromEntries(said), ...(flags & 4 ? { kindBy: "program" as const } : flags & 2 ? { kindBy: "atlas" as const } : {}), ...(flags & 8 ? { widthBy: "atlas" as const } : {}), ...(flags & 32 ? { nearSide: true as const } : {}) };
}
