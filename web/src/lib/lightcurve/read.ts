// Study tier: PLUMBING
//
// Reads one light curve from its binary file: `n` little-endian float32 times (days since the
// first point), then `n` float32 relative fluxes (1.0 is the star's usual brightness), found
// only through the index entry that F1's reader checked (`MAP_DATA.md`, "Light curves"; the
// release may put many curves in one file and gives each an `offset`). Plain words: this
// turns the bytes of a light curve file into two lists of numbers, and refuses a file that
// is too short or whose times do not go forward, with an error that names the file.
//
// It does not repair anything. A flux that is NaN stays NaN; deciding what to do about it is
// the drawing's and the words' business (`isUsable`), so the same rule is used everywhere.
import { lightCurvePath, type LightCurveEntry } from "../data/sidefiles";
import type { Source } from "../data/source";
import { DataError } from "../data/types";

export type LightCurve = {
  readonly ticId: number;
  readonly sector: number;
  /** Seconds between the original measurements (120 for TESS's 2-minute data). */
  readonly cadenceS: number;
  readonly n: number;
  /** Days since the curve's first measurement, strictly increasing. */
  readonly time: Float32Array;
  /** Flux divided by the curve's usual (median) flux. NaN where there is no measurement. */
  readonly flux: Float32Array;
};

/** The most a light-curve file may hold: a release shard of about 100 curves is under 2 MB; this is the cap, not an expectation. */
export const MAX_FILE_BYTES = 8 * 1024 * 1024;

/** What a gap is written as in the compact form. */
const GAP = 65535;

/** A point can be drawn and counted only if its time and its flux are real numbers and the flux is above zero. */
export function isUsable(time: number, flux: number): boolean {
  return Number.isFinite(time) && Number.isFinite(flux) && flux > 0;
}

/** Decodes the curve that starts `entry.offset` bytes into `buffer`. Copies the numbers out. */
export function decodeLightCurve(buffer: ArrayBuffer, entry: LightCurveEntry): LightCurve {
  const file = lightCurvePath(entry);
  if (entry.packed !== null) return unpackLightCurve(buffer, entry, entry.packed);
  const { n, offset } = entry;
  if (buffer.byteLength < offset + 8 * n) {
    throw new DataError(file, "length", `${buffer.byteLength} bytes, but ${n} points at offset ${offset} need ${offset + 8 * n}`);
  }
  const view = new DataView(buffer, offset, 8 * n);
  const time = new Float32Array(n);
  const flux = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    time[i] = view.getFloat32(4 * i, true);
    flux[i] = view.getFloat32(4 * (n + i), true);
  }
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(time[i])) throw new DataError(file, "finite", `time ${i} is not a real number`);
    if (i > 0 && !((time[i] as number) > (time[i - 1] as number))) throw new DataError(file, "order", `time ${i} does not come after time ${i - 1}`);
  }
  return { ticId: entry.ticId, sector: entry.sector, cadenceS: entry.cadenceS, n, time, flux };
}

/** The compact form: whole numbers on an even grid. Only the slots that hold a measurement come out. */
function unpackLightCurve(buffer: ArrayBuffer, entry: LightCurveEntry, { stepS, low, high }: NonNullable<LightCurveEntry["packed"]>): LightCurve {
  const { offset, n: slots } = entry;
  if (buffer.byteLength < offset + 2 * slots) {
    throw new DataError(lightCurvePath(entry), "length", `${buffer.byteLength} bytes, but ${slots} points at offset ${offset} need ${offset + 2 * slots}`);
  }
  const view = new DataView(buffer, offset, 2 * slots);
  const time: number[] = [];
  const flux: number[] = [];
  for (let i = 0; i < slots; i++) {
    const v = view.getUint16(2 * i, true);
    if (v === GAP) continue;
    time.push((i * stepS) / 86400);
    flux.push(low + (v / (GAP - 1)) * (high - low));
  }
  return { ticId: entry.ticId, sector: entry.sector, cadenceS: entry.cadenceS, n: time.length, time: Float32Array.from(time), flux: Float32Array.from(flux) };
}

/** Fetches the file the index names (from the source's fixed base) and decodes the curve. */
export async function loadLightCurve(source: Source, entry: LightCurveEntry): Promise<LightCurve> {
  return decodeLightCurve(await source.bytes(lightCurvePath(entry), MAX_FILE_BYTES), entry);
}
