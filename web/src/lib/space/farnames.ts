// Study tier: SUPPORTING
//
// The stars of other galaxies that have a name and a story, read from far-stars/named.json. They stand apart from the code
// that draws such stars (farstars.ts), so that the search can list them without fetching that.
import { DataError } from "../data";
import { FAR_GALAXIES, type FarGalaxy } from "./engine";
import type { FarStar } from "./farstars";
import type { Vec3 } from "./frame";
import { TILES } from "./startiles";

export const FAMOUS = "far-stars/named.json";
/** The true brightness of far stars, as magnitudes: the brightest that a file can hold, and how far it goes from there. */
export const LIGHT = { brightest: -12, span: 16 } as const;

/** A star with a story of its own. Some of them are in no cube, since Gaia's list of members left them out, and some have no light to draw: `mag`, the true brightness, is null then. */
export type Named = {
  readonly in: FarGalaxy; readonly name: string; readonly also: string; readonly what: string; readonly story: string; readonly sources: readonly string[];
  /** Gaia's number as text, its brightness in Gaia's band, and the flags as in `About`. */
  readonly gaia: string | null; readonly g: number | null; readonly flags: number;
  /** Where it stands, in light years from the middle of its galaxy, and how far that is from the Sun. */
  readonly at: Vec3; readonly ly: number; readonly mag: number | null; readonly kelvin: number | null; /** Whether the heat comes from its spectrum and not from its colour. */ readonly spectrum: boolean;
  /** The year in which it stopped shining, or in which its light was lost and nobody is sure what is left. */
  readonly gone: number | null; readonly hidden: number | null;
  /** Whether there is no light to draw: gone, hidden, or too faint for Gaia. */
  readonly dark: boolean; /** How far the glowing gas that its blasts left reaches, in light years; null where there is none to show. */ readonly remains: number | null; readonly cube: Omit<FarStar, "in"> | null;
};
export function parseNamed(json: unknown): readonly Named[] {
  const bad = (what: string): never => {
    throw new DataError(FAMOUS, "shape", what);
  };
  const { format, version, stars } = (typeof json === "object" && json !== null ? json : bad("not an object")) as Record<string, unknown>;
  if (format !== "star-search-far-named" || version !== 1 || !Array.isArray(stars) || stars.length > 500) return bad("not a list of named far stars");
  return stars.map((s: Record<string, unknown>, i) => {
    const text = (v: unknown, most: number): string => (typeof v === "string" && v.length <= most ? v : bad(`star ${i}: a text`));
    const real = (v: unknown, lo: number, hi: number): number => (typeof v === "number" && v >= lo && v <= hi ? v : bad(`star ${i}: a number out of range`));
    const maybe = <T>(v: unknown, read: (v: unknown) => T): T | null => (v === null ? null : read(v));
    const cube = maybe(s.cube, (c) => (Array.isArray(c) ? { key: text(c[0], 13), row: real(c[1], 0, TILES.most - 1) } : bad(`star ${i}: cube`)));
    if (!(FAR_GALAXIES as readonly unknown[]).includes(s.galaxy) || !Array.isArray(s.at) || s.at.length !== 3) return bad(`star ${i}: where it is`);
    if (!Array.isArray(s.source) || s.source.length === 0 || s.source.length > 9 || !s.source.every((x) => /^https:\/\/[\w./-]+$/.test(text(x, 200)))) return bad(`star ${i}: source`);
    const [mag, gone, hidden] = [maybe(s.true, (v) => real(v, LIGHT.brightest, LIGHT.brightest + LIGHT.span)), maybe(s.gone, (v) => real(v, 1000, 3000)), maybe(s.hidden, (v) => real(v, 1000, 3000))];
    return {
      in: s.galaxy as FarGalaxy, name: text(s.name, 60) || bad(`star ${i}: name`), also: text(s.also, 60), what: text(s.what, 120), story: text(s.story, 900), sources: s.source as string[],
      gaia: maybe(s.gaia, (v) => (/^\d{1,20}$/.test(text(v, 20)) ? (v as string) : bad(`star ${i}: gaia`))), g: maybe(s.g, (v) => real(v, 0, 30)), flags: real(s.flags, 0, 255),
      at: s.at.map((x) => real(x, -131_072, 131_072)) as unknown as Vec3, ly: real(s.ly, 1e4, 1e8), mag, kelvin: maybe(s.kelvin, (v) => real(v, 1000, 300_000)), spectrum: s.kelvin_from_spectrum === true,
      remains: maybe(s.remains, (v) => real(v, 0.01, 1000)), gone, hidden, dark: mag === null || gone !== null || hidden !== null, cube,
    };
  });
}
/** How an address names one: by Gaia's number, or by its name in small letters and digits where it has none. */
export const codeOf = (n: Named): string => n.gaia ?? n.name.toLowerCase().replace(/[^a-z0-9]/g, "");
