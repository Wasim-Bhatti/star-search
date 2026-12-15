// Study tier: SUPPORTING
//
// The portrait: a star drawn in characters from its own figures, by one fixed rule.
//
// THE RULE (Wasim, 2026-12-13: "portraits by a fixed rule"). One pure function. The same
// figures always give the same picture, on every device, and nothing in it is random.
//
//   Colour of every character   from the temperature, on the map's own colour ramp. No
//                               temperature: the neutral grey of the interface (#a9a59d).
//   Size of the disc            3.8 + 1.6 x log10(radius in Suns) rows, kept between 1.6 rows
//                               and 0.6 rows short of the middle of the picture. A tenfold
//                               wider star is 1.6 rows bigger. No radius: an outline of dots
//                               at 3.8 rows (the Sun's size), never a guessed disc.
//   Reach of the soft glow      0.35 + 0.45 x log10(luminosity + 1) rows, fading outward with
//                               exp(-distance / reach). No luminosity: no glow.
//   Shading toward the edge     fixed for every star: 0.55 in the middle and 0.55 + 0.45 x
//                               sqrt(1 - (d / R)^2) inside the disc, a drawing convention.
//   Grain of the texture        a fixed wobble of 0.86 to 1.0 on the brightness of each
//                               character, from the star's identifier and the cell's place
//                               only. It is decoration: it says nothing about the star.
//   Characters                  " .·:+*", faintest to brightest, as on the home page's galaxy.
//
// What would change if the rule changed: the table above is the whole rule, and each row has
// a number in it. A different 3.8 or 1.6 moves every disc; a different 0.35 or 0.45 moves
// every glow; a different ramp recolours every star; a different identifier (or a different
// hash) changes only the grain. Temperature changes the colour and nothing else.
//
// This is a port of `portrait()` in `docs/design/concept/source/build-concept-v2.mjs`, the
// design's reference, character for character (`portrait.test.ts` compares them). Three
// small differences, all for input the reference never meets: a figure that is zero,
// negative, infinite or NaN counts as missing (the reference would draw garbage for a
// negative radius), the grid is checked, and the colour comes from the map's ramp in
// `../data/derive.ts` instead of a second copy of it (same 13 stops, same rounding).
//
// Approach and trade-offs:
//   Why a fixed rule and not a model: a researcher can check it, the same star looks the
//   same everywhere, and nothing invented can pass for a measurement. The cost is that the
//   picture is plain: it is a drawing of three numbers, so two stars with the same three
//   numbers differ only in grain. The disc is logarithmic so a dwarf and a supergiant both
//   fit, which means it cannot show size to scale: in a 21 by 11 picture every star wider
//   than about 2.4 Suns has the same disc (`discRows` says when that happened, and the
//   words under the picture say so). The grain uses `Math.sin`, whose last digits may differ
//   between engines; a character changes only if its brightness lies within about 1e-11 of
//   a glyph boundary, and the test replaces the maths functions with slightly wrong ones to
//   show that no fixture picture is that close. That is not a proof for every star in every
//   browser, and it was run in V8 only. The hash is FNV-1a over the identifier's text, so a
//   number and its digits as text give the same grain.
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

/**
 * The disc's radius in rows for a radius in Suns: 3.8 + 1.6 x log10(radius), kept between
 * 1.6 and (middle of the picture - 0.6). `limit` says which end held it, so the words can
 * say the disc is not to scale. `rows` is the picture's height.
 */
export function discRows(radius: number, rows: number): { rows: number; limit: "largest" | "smallest" | null } {
  const wanted = 3.8 + 1.6 * Math.log10(radius);
  const R = clamp(wanted, 1.6, (rows - 1) / 2 - 0.6);
  return { rows: R, limit: R === wanted ? null : wanted > R ? "largest" : "smallest" };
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

/** FNV-1a over the identifier's text: a fixed whole number from the same text on every machine. */
function hashId(id: number | string): number {
  let h = 2166136261;
  for (const ch of String(id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
/** A fixed pseudo-random number in [0, 1) for a cell: the classic one-line sine hash. */
function noise(c: number, r: number): number {
  const n = Math.sin(c * 127.1 + r * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * Draws the portrait of one star. Pure: no randomness, no clock, no network; the same
 * figures and grid always return the same `text`, `colour` and `form`.
 *
 * @returns `text` (lines joined by "\n", trailing spaces removed), `colour` as `#rrggbb`,
 *   and `form`: "full", "glow unknown" (a disc with no glow) or "width unknown" (an outline).
 * @throws RangeError if the grid is not whole numbers from 1 to 200.
 */
export function portrait(figures: Figures, grid: Grid = {}): Drawing {
  const { cols, rows } = resolveGrid(grid);
  const cx = (cols - 1) / 2;
  const cy = (rows - 1) / 2;
  const colour = colourOf(figures.teff);
  const lines: string[] = [];

  if (!known(figures.radius)) {
    // Width unknown: an outline at the Sun's size, never a guessed disc.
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

  const R = discRows(figures.radius, rows).rows;
  const G = known(figures.luminosity) ? 0.35 + 0.45 * Math.log10(figures.luminosity + 1) : 0;
  const salt = hashId(figures.id) % 997;
  for (let r = 0; r < rows; r++) {
    let line = "";
    for (let c = 0; c < cols; c++) {
      const x = (c - cx) * 0.6; // 0.6: a character is narrower than a line is tall
      const y = r - cy;
      const d = Math.hypot(x, y);
      const I = d <= R ? 0.55 + 0.45 * Math.sqrt(1 - (d / R) ** 2) : G ? 0.5 * Math.exp(-(d - R) / G) : 0;
      const grain = 0.86 + 0.14 * noise(c + salt, r);
      line += GLYPHS[clamp(Math.floor(I * grain * GLYPHS.length), 0, GLYPHS.length - 1)];
    }
    lines.push(line.replace(/\s+$/, ""));
  }
  return { text: lines.join("\n"), colour, form: G ? "full" : "glow unknown" };
}
