// Study tier: SUPPORTING
//
// What the map draws, worked out once at load from the checked columns: distance in light
// years, the "Around us" position, the colour of each star and the size of its dot.
//
// Approach and trade-offs:
//   These are the formulas that change what a visitor sees, so each is small, written out
//   with its units and checked in `derive.test.ts` against numbers worked out by hand.
//   Distance: parsecs x 3.26156 (`MAP_DATA.md`). Position: the map is seen from above the
//   Galaxy's disc with the Galaxy's centre at the top, and a star sits at its true distance
//   d in the direction of its galactic longitude l, so the screen offset is
//   (x, y) = (-d sin l, -d cos l) in page pixels (x to the right, y DOWN). Height above the
//   disc is "folded in": the radius on screen is the full distance d, not its flat part
//   d cos b, so the scale bar measures real distance. Longitude grows counter-clockwise on
//   this map (l = 90 degrees is to the left): the Galactic frame is right-handed with the
//   centre on +X, l = 90 on +Y and the north pole on +Z, and a right-handed frame seen from
//   +Z turns X into Y counter-clockwise (checked on real stars in the tests). A star whose
//   distance class is "unknown" gets NaN for distance and position, even if the file holds
//   a number (AT-HYG gives some distances with no error): it keeps only its direction
//   (`dirX`, `dirY`, from longitude) so the map can put it on the "direction only" ring and
//   never at a made-up depth. Colour: straight lines between the 13 black-body stops of the
//   design (the same values as `--star-3000` to `--star-20000` in `tokens.css`), clamped at
//   both ends, and neutral grey where the temperature is missing. Dot size: radius in CSS
//   pixels from the apparent magnitude, bigger for brighter, clamped (the concept's rule).
//   Trade-offs: positions and sizes are 32-bit floats (seven digits is plenty for pixels,
//   and WebGL takes them as they are); the colour is stored as four bytes per star so it can
//   be uploaded unchanged; none of this is stored per star as an object.
//
// Cost, for n rows: one pass, O(n) time (one sin and one cos per row, a scan of at most 13
// stops per coloured star). Space: 29 bytes per row (five 32-bit position and distance
// arrays 20, class 1, colour 4, dot radius 4) plus 4 bytes per unknown-distance row (and a short-lived 4 bytes per row to collect them).
import { DataError, DIST_LABELS, DIST_UNKNOWN } from "./types";

/** Light years in one parsec (`MAP_DATA.md`). */
export const LY_PER_PC = 3.26156;

export function lightYears(parsecs: number): number {
  return parsecs * LY_PER_PC;
}

// ---- colour ----------------------------------------------------------------------------

/** Temperature in kelvin and red, green, blue of the 13 stops (`tokens.css`, `--star-*`). */
export const STAR_RAMP: readonly (readonly [number, number, number, number])[] = [
  [3000, 255, 180, 107], [3500, 255, 195, 138], [4000, 255, 206, 166], [4500, 255, 218, 187],
  [5000, 255, 228, 206], [5500, 255, 237, 222], [6000, 255, 243, 239], [6500, 255, 249, 253],
  [7000, 245, 243, 255], [8000, 227, 232, 255], [10000, 204, 219, 255], [13000, 188, 208, 255],
  [20000, 168, 197, 255],
];
/** The colour of a star with no temperature: the `--muted` token, #a9a59d. */
export const NO_TEMPERATURE_RGB = [169, 165, 157] as const;

// The ramp as one flat array (kelvin, red, green, blue, ...): no destructuring in the hot loop.
const RAMP = Float64Array.from(STAR_RAMP.flat());
const RAMP_STOPS = STAR_RAMP.length;

/** Writes the colour of a star at `offset` in `out` as red, green, blue, alpha (255). */
export function writeStarColour(out: Uint8Array, offset: number, teffK: number): void {
  let r: number = NO_TEMPERATURE_RGB[0];
  let g: number = NO_TEMPERATURE_RGB[1];
  let b: number = NO_TEMPERATURE_RGB[2];
  if (teffK > 0) {
    // Find the first stop at or above the temperature (a scan of at most 13 stops).
    let hi = 0;
    while (hi < RAMP_STOPS && RAMP[hi * 4] < teffK) hi++;
    if (hi === 0 || hi === RAMP_STOPS || RAMP[hi * 4] === teffK) {
      // Below the first stop, above the last, or exactly on a stop: that stop's colour.
      const s = (hi === RAMP_STOPS ? RAMP_STOPS - 1 : hi) * 4;
      r = RAMP[s + 1];
      g = RAMP[s + 2];
      b = RAMP[s + 3];
    } else {
      const lo = (hi - 1) * 4;
      const up = hi * 4;
      const t = (teffK - RAMP[lo]) / (RAMP[up] - RAMP[lo]);
      r = Math.round(RAMP[lo + 1] + (RAMP[up + 1] - RAMP[lo + 1]) * t);
      g = Math.round(RAMP[lo + 2] + (RAMP[up + 2] - RAMP[lo + 2]) * t);
      b = Math.round(RAMP[lo + 3] + (RAMP[up + 3] - RAMP[lo + 3]) * t);
    }
  }
  out[offset] = r;
  out[offset + 1] = g;
  out[offset + 2] = b;
  out[offset + 3] = 255;
}

// ---- dot size --------------------------------------------------------------------------

export const DOT_MIN_PX = 0.55;
export const DOT_MAX_PX = 2.8;
/** A star at or brighter than this magnitude gets a soft glow ("you can see it by eye"). */
export const GLOW_MAG_LIMIT = 6;

/** Dot radius in CSS pixels from the apparent magnitude: 0.55 + (12 - mag) x 0.17, kept between 0.55 and 2.8. */
export function dotRadiusPx(mag: number): number {
  const r = 0.55 + (12 - mag) * 0.17;
  return r < DOT_MIN_PX ? DOT_MIN_PX : r > DOT_MAX_PX ? DOT_MAX_PX : r;
}

// ---- position --------------------------------------------------------------------------

const RAD = Math.PI / 180;

/** Screen direction (right, down) of galactic longitude `glonDeg`, as a unit vector. `0 -` avoids -0. */
export function aroundDirection(glonDeg: number): [number, number] {
  const a = glonDeg * RAD;
  return [0 - Math.sin(a), 0 - Math.cos(a)];
}

// ---- all of it, once -------------------------------------------------------------------

export type Derived = {
  /** `DIST_SURE`, `DIST_ROUGH` or `DIST_UNKNOWN` for every row, whatever the file's codes are. */
  readonly distClass: Uint8Array;
  /** Distance in light years; NaN for the class "unknown". */
  readonly distLy: Float32Array;
  /** Unit direction on the screen (x right, y down) from galactic longitude; finite for every row. */
  readonly dirX: Float32Array;
  readonly dirY: Float32Array;
  /** Around-us position in light years, x to the right and y DOWN the screen; NaN for "unknown". */
  readonly xLy: Float32Array;
  readonly yDownLy: Float32Array;
  /** Red, green, blue, alpha for every row (4 bytes each). */
  readonly colourRgba: Uint8Array;
  /** Dot radius in CSS pixels. */
  readonly dotRadiusPx: Float32Array;
  /** The rows whose distance class is "unknown", in row order. */
  readonly unknownRows: Uint32Array;
};

export type DeriveInput = {
  readonly glon_deg: Float32Array;
  readonly dist_pc: Float32Array;
  readonly dist_class: Uint8Array;
  readonly mag: Float32Array;
  readonly teff_k: Float32Array;
};

/** Fixed class code for each code the file uses, from the file's own label list. */
export function classCodeTable(categories: readonly string[]): Uint8Array {
  const table = new Uint8Array(256).fill(255);
  categories.forEach((label, code) => {
    table[code] = (DIST_LABELS as readonly string[]).indexOf(label);
  });
  return table;
}

export function derive(input: DeriveInput, classCodes: Uint8Array): Derived {
  const n = input.glon_deg.length;
  const distClass = new Uint8Array(n);
  const distLy = new Float32Array(n);
  const dirX = new Float32Array(n);
  const dirY = new Float32Array(n);
  const xLy = new Float32Array(n);
  const yDownLy = new Float32Array(n);
  const colourRgba = new Uint8Array(n * 4);
  const dotRadius = new Float32Array(n);
  const unknownScratch = new Uint32Array(n);
  let unknown = 0;
  for (let i = 0; i < n; i++) {
    const cls = classCodes[input.dist_class[i]];
    distClass[i] = cls;
    const a = input.glon_deg[i] * RAD;
    const dx = 0 - Math.sin(a);
    const dy = 0 - Math.cos(a);
    dirX[i] = dx;
    dirY[i] = dy;
    if (cls === DIST_UNKNOWN) {
      unknownScratch[unknown++] = i;
      distLy[i] = NaN;
      xLy[i] = NaN;
      yDownLy[i] = NaN;
    } else {
      const pc = input.dist_pc[i];
      if (!(pc > 0))
        throw new DataError("stars/dist_pc.bin", "distance-for-class", `row ${i} has a distance class but no distance`);
      const d = pc * LY_PER_PC;
      distLy[i] = d;
      xLy[i] = dx * d;
      yDownLy[i] = dy * d;
    }
    writeStarColour(colourRgba, i * 4, input.teff_k[i]);
    dotRadius[i] = dotRadiusPx(input.mag[i]);
  }
  const unknownRows = unknownScratch.slice(0, unknown);
  return { distClass, distLy, dirX, dirY, xLy, yDownLy, colourRgba, dotRadiusPx: dotRadius, unknownRows };
}
