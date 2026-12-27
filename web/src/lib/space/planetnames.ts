// Study tier: SUPPORTING
//
// What planets and their stars are called: the official names that the International Astronomical Union took, the names written
// out in full, and the names that people use for stars which our own list knows only by a HIP number.
//
// Approach and trade-offs:
//   A planet keeps the name of our lists as its title, because every paper uses that one. The others stand on its card and
//   are found by the search. A star of ours that has only a HIP number does change its name, on the map as well: "HR 8799"
//   tells people something and "HIP 114189" does not. The old number still finds it. The file (31 KB) comes after the first
//   picture, and without it everything keeps the name it had.
import { DataError, type Source } from "../data";

export const PLANET_NAMES_FILE = "planet-names.json";
export type PlanetNames = {
  /** By the planet's name in our lists. */ readonly planets: ReadonlyMap<string, { readonly official: string | null; readonly spelled: string | null }>;
  /** By a near star's number. */ readonly stars: ReadonlyMap<number, { readonly name: string; readonly also: readonly string[] }>;
  /** Official names of far stars, by their name in our lists. */ readonly hosts: ReadonlyMap<string, string>;
};
export const NO_PLANET_NAMES: PlanetNames = { planets: new Map(), stars: new Map(), hosts: new Map() };

export function parsePlanetNames(json: unknown): PlanetNames {
  const bad = (what: string): never => { throw new DataError(PLANET_NAMES_FILE, "shape", what); };
  const record = (v: unknown, what: string): Record<string, unknown> => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : bad(what));
  const text = (v: unknown): string => (typeof v === "string" && v.length > 0 && v.length <= 60 ? v : bad("a name"));
  const entries = (v: unknown, what: string): [string, unknown][] => {
    const list = Object.entries(record(v, what));
    return list.length <= 10_000 ? list : bad(what);
  };
  const file = record(json, "not an object");
  if (file.format !== "star-search-planet-names" || file.version !== 1) return bad("not a list of planets' names");
  return {
    planets: new Map(entries(file.planets, "planets").map(([key, v]) => {
      const { official, spelled } = record(v, key);
      return [text(key), { official: official === undefined ? null : text(official), spelled: spelled === undefined ? null : text(spelled) }];
    })),
    stars: new Map(entries(file.stars, "stars").map(([key, v]) => {
      const { name, also } = record(v, key);
      return [/^\d{1,9}$/.test(key) ? Number(key) : bad("a star's number"), { name: text(name), also: also === undefined ? [] : Array.isArray(also) && also.length <= 9 ? also.map(text) : bad("a star's other names") }];
    })),
    hosts: new Map(entries(file.hosts, "hosts").map(([key, v]) => [text(key), text(v)])),
  };
}
export const loadPlanetNames = async (map: Source): Promise<PlanetNames> => parsePlanetNames(await map.json(PLANET_NAMES_FILE, 200_000));

/** The names of our stars, with the known name in place of a bare number. `ids` are the stars' numbers, row by row. */
export const renamed = <T extends { readonly name: readonly string[] }>(text: T, ids: ArrayLike<number>, { stars }: PlanetNames): T =>
  stars.size === 0 ? text : { ...text, name: text.name.map((name, row) => stars.get(ids[row])?.name ?? name) };

/** What a planet's card says of its other names. */
export function namesLine(planet: string, { planets }: PlanetNames): string[] {
  const { official = null, spelled = null } = planets.get(planet) ?? {};
  const full = spelled === null || spelled === planet ? "" : spelled;
  if (official !== null) return [`Its official name is ${official}.${full === "" ? "" : ` Written in full, its other name is ${full}.`}`];
  return full === "" ? [] : [`Written in full, its name is ${full}.`];
}
