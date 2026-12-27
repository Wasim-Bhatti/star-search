// Study tier: SUPPORTING
//
// Stars with planets that are too far or too faint for our own list of stars: what is known of them, and
// where each planet is drawn.
//
// Approach and trade-offs:
//   Every confirmed planet has a star, but most of those stars are fainter than the ones we ship. So the list
//   brings the star along: its place, brightness, heat, and weight and width where somebody measured them.
//   What is missing is worked out from the light, as for any star, and the card says so.
//   How far a planet is from its star comes from the length of its year (Kepler's third law), unless the list
//   gives it. Where on its orbit it is today, and how the orbit is turned, nobody knows for nearly all of
//   them. They are drawn at a place that is tied to the planet's name, the same on every visit.
import { DataError, mark, type Planet, type Source } from "../data";
import { place, type Vec3 } from "./frame";
import { LY_PER_AU } from "./planets";
import { allLight, massGuess, type StarNumbers } from "./starlook";
import { basisFor, unit } from "./camera";
import { chance, EARTH_RADIUS_LY, orbitLy, widthOf } from "./worlds";

export type World = Planet & {
  /** Distance from the star in astronomical units, where the list has it. */
  readonly au: number | null;
  /** The papers and lists its numbers come from; first the one of its size. */
  readonly from: readonly string[];
};
export type Host = {
  readonly name: string; readonly at: Vec3; readonly ly: number;
  /** Absolute magnitude, and heat in kelvin or null. */
  readonly mag: number; readonly heat: number | null;
  /** The same star among the tiles, if it is there. */
  readonly tile: { readonly key: string; readonly row: number } | null;
  /** How far off its distance may be, in percent, where that is over ten. */
  readonly lyOff: number | null;
  /** Nobody has seen this star, only weighed it: its light, and often its heat, are the usual ones for its weight. */
  readonly unseen: boolean;
  /** Weight and width in Suns, where somebody measured them. */
  readonly mass: number | null; readonly radius: number | null;
  /** Gaia's number for it (DR3), which outlives other names. */
  readonly gaia: string | null;
  /** The papers and lists its numbers come from; first the one of its size. */
  readonly from: readonly string[];
  readonly planets: readonly World[];
};
/** A star and its planets, wherever they came from. `id` is the same on every visit. */
export type System = { readonly id: string; readonly at: Vec3; readonly numbers: StarNumbers; readonly mass: number; readonly planets: readonly (Planet & { readonly au?: number | null })[] };

const FILE = "systems.json";
const bad = (why: string): never => {
  throw new DataError(FILE, "format", why);
};
/** A star of 12 kilometres' radius, as pulsars are (Riley and others 2021, ApJL 918, L27). Nobody has seen these shine, so how hot they are is a guess. */
const PULSAR = { heat: 1e5, radius: 1.72e-5, mag: 20.8 };
const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const text = (x: unknown, what: string, most = 80): string => (typeof x === "string" && x.length > 0 && x.length <= most ? x : bad(`${what} is not a short text`));
const figure = (x: unknown, what: string, least: number, most: number): number => (typeof x === "number" && x >= least && x <= most ? x : bad(`${what} is not a number from ${least} to ${most}`));
const maybe = (x: unknown, what: string, most: number): number | null => (x === null || x === undefined ? null : figure(x, what, 0, most));

export function parseHosts(json: unknown): readonly Host[] {
  if (!isRecord(json) || json.format !== "star-search-systems" || json.version !== 1 || !Array.isArray(json.hosts) || json.hosts.length > 20_000) return bad("not a version 1 list of stars with planets");
  const sources = Array.isArray(json.sources) ? json.sources.map((s) => text(s, "a source", 400)) : [];
  const cited = (x: unknown): string[] => (Array.isArray(x) ? x.map((i) => sources[figure(i, "a source's number", 0, sources.length - 1)]) : []);
  return (json.hosts as unknown[]).map((h): Host => {
    if (!isRecord(h) || !Array.isArray(h.planets) || h.planets.length < 1 || h.planets.length > 30) return bad("a star needs a list of planets");
    const ly = figure(h.ly, "ly", 1, 1e5);
    // The list gives such a star the light of an ordinary one of its weight, which would put a second Sun where a dead one is.
    const dead = h.planets.some((p: unknown) => isRecord(p) && p.method === "Pulsar Timing");
    const inTiles = typeof h.key === "string" && /^r[0-7]{0,12}$/.test(h.key);
    return {
      name: text(h.name, "a star's name"), ly, at: place(figure(h.l, "l", 0, 360), figure(h.b, "b", -90, 90), ly),
      mag: dead ? PULSAR.mag : figure(h.M, "M", -12, 30), heat: dead ? PULSAR.heat : maybe(h.heat, "heat", 3e5), mass: maybe(h.mass, "mass", 300), radius: dead ? PULSAR.radius : maybe(h.radius, "radius", 3000), gaia: h.gaia == null ? null : text(h.gaia, "Gaia's number"), from: cited(h.from),
      lyOff: maybe(h.lyOff, "lyOff", 100), unseen: Array.isArray(h.guess),
      tile: inTiles ? { key: h.key as string, row: figure(h.row, "row", 0, 8191) } : null,
      planets: (h.planets as unknown[]).map((p): World => {
        if (!isRecord(p)) return bad("a planet is not a record");
        return {
          name: text(p.name, "a planet's name"), method: text(p.method, "a method"), year: maybe(p.year, "year", 3000), periodD: maybe(p.periodD, "periodD", 1e9),
          radiusEarth: maybe(p.radiusEarth, "radiusEarth", 1e4), massEarth: maybe(p.massEarth, "massEarth", 1e6), kelvin: maybe(p.warmK, "warmK", 1e5), au: maybe(p.au, "au", 1e5), from: cited(p.from),
          atLeast: mark(p.atLeast), atMost: mark(p.atMost), doubt: mark(p.doubt), warmSeen: mark(p.warmSeen),
        };
      }),
    };
  });
}
export const loadHosts = async (source: Source): Promise<readonly Host[]> => parseHosts(await source.json(FILE, 8e6));

/** Heat, light and width of a host: what was measured, and the rest from its light. */
export function hostNumbers(h: Host): StarNumbers {
  const kelvin = h.heat ?? 5500;
  const lightSuns = allLight(h.mag, kelvin);
  return { kelvin, lightSuns, radiusSuns: h.radius ?? Math.sqrt(lightSuns) * (5772 / kelvin) ** 2 };
}
export function systemOfHost(h: Host): System {
  const numbers = hostNumbers(h);
  return { id: h.name, at: h.at, numbers, mass: h.mass ?? massGuess(numbers), planets: h.planets };
}

export type Orbit = { /** From its star, in light years. A small number: added to the star's place it would lose its last digits. */ readonly from: Vec3; readonly radiusLy: number; readonly orbit: number; readonly up: Vec3 };
/** Where a planet is drawn. Its distance from the star is measured or worked out; its place on the orbit is made up. */
export function orbitOf(s: System, index: number): Orbit {
  const p = s.planets[index];
  const orbit = p.au != null ? p.au * LY_PER_AU : orbitLy(p.periodD ?? 30, s.mass);
  const up = unit([chance(s.id, 5) - 0.5, chance(s.id, 6) - 0.5, 0.35 + chance(s.id, 7) * 0.4]);
  const [a, b] = basisFor(up);
  const angle = chance(p.name, 9) * 2 * Math.PI;
  return {
    from: [0, 1, 2].map((i) => orbit * (Math.cos(angle) * a[i] + Math.sin(angle) * b[i])) as unknown as Vec3,
    radiusLy: widthOf(p) * EARTH_RADIUS_LY, orbit, up,
  };
}
/** The orbit that the first view of a star is made for, so that its worlds are in the picture: the widest, but none over 40 times the innermost,
 * since the inner ones would shrink to a dot. Null where no world has a known orbit. */
export function openingOrbit(s: System): Orbit | null {
  const orbits = s.planets.flatMap((p, i) => (p.periodD === null && p.au == null ? [] : [orbitOf(s, i)])).sort((a, b) => a.orbit - b.orbit);
  return orbits.filter((o) => o.orbit <= 40 * orbits[0].orbit).at(-1) ?? null;
}
/** A planet's warmth in kelvin: from the list, or from its star's light and its distance. */
export function warmthOf(s: System, index: number): number {
  return s.planets[index].kelvin ?? (278 * s.numbers.lightSuns ** 0.25) / Math.sqrt(orbitOf(s, index).orbit / LY_PER_AU);
}
