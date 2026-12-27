// Study tier: PLUMBING
//
// Reads `planets.json`: the known planets of the map's stars, from the NASA Exoplanet Archive,
// keyed by our star number. Checked at the door like every other file.
import type { Source } from "./source";
import { DataError } from "./types";

export type Planet = {
  readonly name: string;
  readonly year: number | null;
  readonly method: string;
  readonly periodD: number | null;
  readonly radiusEarth: number | null;
  readonly massEarth: number | null;
  /** How warm it would be with no air, in kelvin. */
  readonly kelvin: number | null;
  // Marks of doubt, there only where they are true.
  /** Its width was worked out from its weight by a rule, or its weight from its width. Nobody measured it. */
  readonly widthByRule?: true;
  readonly weightByRule?: true;
  /** Its weight is the least it can have: from its star's wobble alone one learns no more. */
  readonly atLeast?: true;
  /** Its width is the most it can have: nobody saw the planet itself, or a wider one would be pulled apart. */
  readonly atMost?: true;
  /** A published paper questions this planet. */
  readonly doubt?: true;
  /** `kelvin` was seen in the planet's own glow. */
  readonly warmSeen?: true;
};
/** Whether its width was seen, as a dip in its star's light. The width of a planet known only by its glow comes from a model, and a limit is no width. */
export const widthSeen = (p: Planet): boolean => p.radiusEarth !== null && p.widthByRule !== true && p.atMost !== true && p.method !== "Imaging";
/** A mark that is there only when it is true. */
export const mark = (x: unknown): true | undefined => (x === true ? true : undefined);
export type Planets = ReadonlyMap<number, readonly Planet[]>;

const FILE = "planets.json";
const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const fail = (rule: string, detail: string): never => {
  throw new DataError(FILE, rule, detail);
};
const figure = (v: unknown, what: string, max: number): number | null =>
  v === null ? null : typeof v === "number" && v >= 0 && v <= max ? v : fail("range", `${what} is not a number from 0 to ${max}`);

export function parsePlanets(json: unknown): Planets {
  if (!isRecord(json) || json.format !== "star-search-planets" || json.version !== 1 || !isRecord(json.stars)) return fail("format", "not a version 1 star-search-planets file");
  const out = new Map<number, Planet[]>();
  for (const [key, list] of Object.entries(json.stars)) {
    if (!/^[1-9]\d{0,9}$/.test(key) || !Array.isArray(list) || list.length < 1 || list.length > 30) return fail("type", "each star needs a number and a list of planets");
    out.set(
      Number(key),
      (list as unknown[]).map((p) => {
        if (!isRecord(p) || typeof p.name !== "string" || p.name.length > 80 || typeof p.method !== "string" || p.method.length > 80) return fail("type", "a planet needs a name and a method");
        return {
          name: p.name,
          method: p.method,
          year: figure(p.year, "year", 3000),
          periodD: figure(p.period_d, "period_d", 1e9),
          radiusEarth: figure(p.radius_earth, "radius_earth", 1e4),
          massEarth: figure(p.mass_earth, "mass_earth", 1e6),
          kelvin: figure(p.temperature_k ?? null, "temperature_k", 1e5),
          widthByRule: mark(p.radius_by_rule), weightByRule: mark(p.mass_by_rule), atLeast: mark(p.mass_at_least),
        };
      }),
    );
  }
  return out;
}

export async function loadPlanets(source: Source): Promise<Planets> {
  return parsePlanets(await source.json(FILE, 2 * 1024 * 1024));
}
