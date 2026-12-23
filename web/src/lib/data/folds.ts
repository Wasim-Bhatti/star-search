// Study tier: PLUMBING
//
// Reads `folds.bin`: one repeat of each star's light, as 50 bytes from 0 (dimmest) to 255 (brightest),
// starting at the dimmest. The stars are those with a period in `light_features.json`, in the order of
// their TIC numbers.
import type { LightFeatures } from "./sidefiles";
import type { Source } from "./source";
import { DataError } from "./types";

export const FOLD_STEPS = 50;
export type Folds = ReadonlyMap<number, Uint8Array>;

export function parseFolds(buffer: ArrayBuffer, features: LightFeatures): Folds {
  const tics = [...features.byTic].filter(([, f]) => f.periodD !== null).map(([tic]) => tic).sort((a, b) => a - b);
  if (buffer.byteLength !== tics.length * FOLD_STEPS)
    throw new DataError("folds.bin", "length", `${buffer.byteLength} bytes, expected ${FOLD_STEPS} for each of ${tics.length} stars`);
  return new Map(tics.map((tic, i) => [tic, new Uint8Array(buffer, i * FOLD_STEPS, FOLD_STEPS)]));
}

const files = new WeakMap<LightFeatures, Promise<Folds>>();
/** Fetched once for each set of features. */
export function loadFolds(source: Source, features: LightFeatures): Promise<Folds> {
  let p = files.get(features);
  if (p === undefined) {
    p = source.bytes("folds.bin", features.byTic.size * FOLD_STEPS).then((b) => parseFolds(b, features));
    p.catch(() => files.delete(features));
    files.set(features, p);
  }
  return p;
}
