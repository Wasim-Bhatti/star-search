// Study tier: SUPPORTING
//
// The portrait: a star drawn in characters from its own figures, by one fixed rule.
//
// THE RULE (Wasim, 2026-12-13: "portraits by a fixed rule"). One pure function. The same
// figures always give the same picture, on every device, and nothing in it is random.
//
//   Colour of every character   from the temperature, on the map's own colour ramp. No
//                               temperature: the neutral grey of the interface (#a9a59d).
//   Size of the disc           lo + (hi - lo) / 4 x (log10(radius in Suns) + 1) rows, where
//                               lo = 1.6 rows and hi = 0.6 rows short of the middle of the
//                               picture ((rows - 1) / 2 - 0.6). So 0.1 Suns is lo, 1,000 Suns
//                               is hi, and every tenfold step is (hi - lo) / 4 rows. Fitted to
//                               the picture, so a giant is visibly bigger than Algol. Beyond
//                               0.1 to 1,000 Suns the disc stays at lo or hi (and the words
//                               say it is not to scale). Worked examples at 11 rows (the star
//                               panel), lo = 1.6, hi = 4.4, step 0.7:
//                                 the Sun, 1 Sun:      1.6 + 0.7 x (0 + 1) = 2.3 rows
//                                 a 100-Sun giant:     1.6 + 0.7 x (2 + 1) = 3.7 rows
//                               No radius: an outline of dots at a fixed 3.8 rows (it is not
//                               the size of any star), never a guessed disc.
//   Reach of the soft glow      0.35 + 0.45 x log10(luminosity + 1) rows, fading outward with
//                               exp(-distance / reach). No luminosity: no glow.
//   Shading toward the edge     fixed for every star: 0.55 in the middle and 0.55 + 0.45 x
//                               sqrt(1 - (d / R)^2) inside the disc, a drawing convention.
//   Grain of the texture        a fixed wobble of 0.86 to 1.0 on the brightness of each
//                               character, from the star's identifier and the cell's place
//                               only. It is decoration: it says nothing about the star.
//                               Whole numbers only (see THE GRAIN HASH below).
//   Characters                  " .·:+*", faintest to brightest, as on the home page's galaxy.
//
// Approach and trade-offs:
//   Why a fixed rule and not a model: a researcher can check it, the same star looks the
//   same everywhere, and nothing invented can pass for a measurement. The cost is that the
//   picture is plain: it is a drawing of three numbers, so two stars with the same three
//   numbers differ only in grain. The disc is logarithmic so a dwarf and a supergiant both
//   fit; the scale is fitted to the picture, so 0.1 to 1,000 Suns take the whole range of
//   sizes the picture has, and a tenfold wider star is a fixed number of rows bigger. It is
//   still a log scale, so it shows order of size and not true proportion: a 100-Sun giant is
//   3.7 rows against the Sun's 2.3, not 100 times as big. Only stars beyond that range hold
//   at the edge (`discRows` says so, and the words under the picture say so). The cost of
//   fitting: every disc is smaller than before in the same picture (the Sun was 3.8 rows,
//   now 2.3 at 11 rows), and the disc depends on the picture's height. The hash is
//   FNV-1a over the identifier's text, then a MurmurHash3 finaliser per cell, so a number
//   and its digits as text give the same grain.
//
// THE GRAIN HASH (2026-12-16; before that the grain used Math.sin, whose last digits the
// JavaScript standard lets each browser engine choose). It is integer-only, so it gives the
// same number in Node, Chrome, Firefox and Safari. Step by step, all in 32-bit whole numbers:
//   1. id text -> number: FNV-1a. Start h = 2166136261; for each character of the id's text,
//      h = imul(h xor charCode, 16777619). `Math.imul` is the exact low 32 bits of the product.
//   2. mix in the cell: h = h xor imul(column, 0x9E3779B1) xor imul(row + 1, 0x85EBCA77).
//      Those two odd constants spread neighbouring cells far apart.
//   3. scramble (the finaliser of MurmurHash3): h ^= h >>> 16; h = imul(h, 0x85EBCA6B);
//      h ^= h >>> 13; h = imul(h, 0xC2B2AE35); h ^= h >>> 16. Every input bit now changes
//      about half the output bits.
//   4. u = (h >>> 0) / 2^32, a number in [0, 1). Dividing by a power of two is exact.
//   The grain is then 0.86 + 0.14 x u. Nothing here uses sin, cos, exp or pow; the test
//   `portrait.test.ts` checks the source of `grain` for them and checks known answers
//   against a slow second version written with BigInt (`slow-reference.mjs`).
// What is still floating point: log10, sqrt, exp and hypot in the disc and the glow. They are
// not hashed or compared exactly; a character changes only when a value sits within about
// 1e-12 of a glyph boundary (the "maths library" test shows no fixture picture does).
//
// What would change if the rule changed: the table above is the whole rule, and each row has
// a number in it. A different lo, hi or range moves every disc; a different 0.35 or 0.45 moves
// every glow; a different ramp recolours every star; a different identifier (or a different
// hash) changes only the grain. Temperature changes the colour and nothing else.
//
// This began as a port of `portrait()` in `docs/design/concept/source/build-concept-v2.mjs`,
// the design's reference. Since 2026-12-16 it differs from it in two decided ways: the grain
// hash and the disc size rule (the designer's script still has the old ones; the tests
// compare everything else with it, by switching those two parts back to the old form).
// Three small differences, all for input the reference never meets: a figure that is zero,
// negative, infinite or NaN counts as missing (the reference would draw garbage for a
// negative radius), the grid is checked, and the colour comes from the map's ramp in
// `../data/derive.ts` instead of a second copy of it (same 13 stops, same rounding).
//
// Cost: O(cols x rows) time and O(cols x rows) space for the text. 21 by 11 takes about
// 0.01 ms (`portrait.test.ts` checks it stays under 1 ms; `portrait.spec.ts` in `e2e/F4`
// measures it in the browser).
import { writeStarColour } from "../data/derive";

/** The characters, faintest to brightest (the home page galaxy's ramp). */
export const GLYPHS = " .·:+*";

/** The reference's grid, used when none is given. The star panel uses 21 by 11. */
export const DEFAULT_COLS = 31;
export const DEFAULT_ROWS = 15;
/** The largest grid accepted, so a mistaken size cannot ask for millions of characters. */
export const MAX_GRID = 200;

/** The figures a portrait is drawn from. Missing figures are `null`, `undefined` or NaN. */
export type Figures = {
  /** Temperature in kelvin. */
  teff?: number | null;
  /** Radius in Suns. */
  radius?: number | null;
  /** Luminosity ("true brightness") in Suns. */
  luminosity?: number | null;
  /** The catalogue number (AT-HYG id). It seeds the grain and nothing else. */
  id: number | string;
};
export type Grid = { cols?: number; rows?: number };
/** `full`, or the figure that is missing. A missing temperature changes only the colour. */
export type Form = "full" | "glow unknown" | "width unknown";
export type Drawing = { text: string; colour: string; form: Form };

const MUTED_GREY = "#a9a59d";
const known = (x: number | null | undefined): x is number => typeof x === "number" && Number.isFinite(x) && x > 0;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Checks a grid and fills in the reference's size. Throws `RangeError` for anything but whole numbers from 1 to 200. */
export function resolveGrid(grid: Grid = {}): { cols: number; rows: number } {
  const cols = grid.cols ?? DEFAULT_COLS;
  const rows = grid.rows ?? DEFAULT_ROWS;
  for (const [what, n] of [["cols", cols], ["rows", rows]] as const) {
    if (!Number.isInteger(n) || n < 1 || n > MAX_GRID) throw new RangeError(`portrait ${what} must be a whole number from 1 to ${MAX_GRID}, not ${String(n)}`);
  }
  return { cols, rows };
}

/** The radii, in Suns, that span the picture's sizes: 0.1 gives the smallest disc and 1,000 the largest. */
export const SMALLEST_SUNS = 0.1;
export const LARGEST_SUNS = 1000;
/** The smallest disc, in rows. */
export const MIN_DISC_ROWS = 1.6;
const DECADES = Math.log10(LARGEST_SUNS / SMALLEST_SUNS); // 4

/**
 * The disc's radius in rows for a radius in Suns: lo + (hi - lo) / 4 x (log10(radius) + 1),
 * where lo = 1.6 and hi = (rows - 1) / 2 - 0.6, so 0.1 Suns is lo and 1,000 Suns is hi.
 * Outside that range the disc stays at lo or hi, and `limit` says which end held it, so the
 * words can say the disc is not to scale. `rows` is the picture's height.
 */
export function discRows(radius: number, rows: number): { rows: number; limit: "largest" | "smallest" | null } {
  const lo = MIN_DISC_ROWS;
  const hi = Math.max(lo, (rows - 1) / 2 - 0.6);
  const wanted = lo + ((hi - lo) / DECADES) * (Math.log10(radius) + 1);
  const R = clamp(wanted, lo, hi);
  const limit = radius > LARGEST_SUNS ? "largest" : radius < SMALLEST_SUNS ? "smallest" : null;
  return { rows: R, limit };
}

/** The colour of a temperature as `#rrggbb`: the map's ramp, or the interface's grey where it is missing. */
export function colourOf(teff: number | null | undefined): string {
  if (!known(teff)) return MUTED_GREY;
  const out = scratch;
  writeStarColour(out, 0, teff);
  return "#" + hex(out[0]!) + hex(out[1]!) + hex(out[2]!);
}
const scratch = new Uint8Array(4);
const hex = (v: number) => v.toString(16).padStart(2, "0");

/** FNV-1a over the identifier's text (step 1 of the grain hash): a fixed whole number from the same text on every machine. */
function hashId(id: number | string): number {
  let h = 2166136261;
  for (const ch of String(id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
/**
 * The grain's number in [0, 1) for one cell of one star, from whole numbers only: the id's
 * hash, mixed with the column and the row, scrambled by the MurmurHash3 finaliser, divided
 * by 2^32. The same on every engine. Written as one function so that a test can read its
 * source and check it uses no maths-library call.
 */
export function grain(idHash: number, c: number, r: number): number {
  let h = idHash ^ Math.imul(c, 0x9e3779b1) ^ Math.imul(r + 1, 0x85ebca77);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Which disc size and grain to use. The real rule is `RULE`; the tests swap parts to compare the rest with the design's script. */
export type Parts = {
  disc: (radius: number, rows: number) => number;
  grain: (idHash: number, c: number, r: number) => number;
};
export const RULE: Parts = { disc: (radius, rows) => discRows(radius, rows).rows, grain };

/**
 * Draws the portrait of one star. Pure: no randomness, no clock, no network; the same
 * figures and grid always return the same `text`, `colour` and `form`.
 *
 * @returns `text` (lines joined by "\n", trailing spaces removed), `colour` as `#rrggbb`,
 *   and `form`: "full", "glow unknown" (a disc with no glow) or "width unknown" (an outline).
 * @throws RangeError if the grid is not whole numbers from 1 to 200.
 */
export function portrait(figures: Figures, grid: Grid = {}): Drawing {
  return portraitWith(figures, grid, RULE);
}

/** `portrait` with the disc size and grain given. Only the tests use it, to compare the unchanged parts with the design's script. */
export function portraitWith(figures: Figures, grid: Grid, parts: Parts): Drawing {
  const { cols, rows } = resolveGrid(grid);
  const cx = (cols - 1) / 2;
  const cy = (rows - 1) / 2;
  const colour = colourOf(figures.teff);
  const lines: string[] = [];

  if (!known(figures.radius)) {
    // Width unknown: an outline at a fixed size, never a guessed disc.
    const R = Math.min(3.8, cy - 0.6);
    for (let r = 0; r < rows; r++) {
      let line = "";
      for (let c = 0; c < cols; c++) {
        const d = Math.hypot((c - cx) * 0.6, r - cy);
        line += Math.abs(d - R) < 0.42 ? "·" : " ";
      }
      lines.push(line.replace(/\s+$/, ""));
    }
    return { text: lines.join("\n"), colour, form: "width unknown" };
  }

  const R = parts.disc(figures.radius, rows);
  const G = known(figures.luminosity) ? 0.35 + 0.45 * Math.log10(figures.luminosity + 1) : 0;
  const idHash = hashId(figures.id);
  for (let r = 0; r < rows; r++) {
    let line = "";
    for (let c = 0; c < cols; c++) {
      const x = (c - cx) * 0.6; // 0.6: a character is narrower than a line is tall
      const y = r - cy;
      const d = Math.hypot(x, y);
      const I = d <= R ? 0.55 + 0.45 * Math.sqrt(1 - ((d / R) * (d / R))) : G ? 0.5 * Math.exp(-(d - R) / G) : 0;
      const wobble = 0.86 + 0.14 * parts.grain(idHash, c, r);
      line += GLYPHS[clamp(Math.floor(I * wobble * GLYPHS.length), 0, GLYPHS.length - 1)];
    }
    lines.push(line.replace(/\s+$/, ""));
  }
  return { text: lines.join("\n"), colour, form: G ? "full" : "glow unknown" };
}
