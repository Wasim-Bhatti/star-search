// Study tier: PLUMBING
//
// For the tests only: the shipped files put together as the page does, without a picture. The real
// `Universe` needs a graphics card to be made, so this one is made without running its constructor and
// given just the fields that its look-up methods read. Used by the tests; not part of the site.
import { readFileSync } from "node:fs";
import { loadCatalogue, parsePlanets, type Source } from "../data";
import { Universe, type NamedLayer3 } from "../space/engine";
import { parsePlanetNames, renamed } from "../space/planetnames";
import { byNumber, parseQuasars } from "../space/quasarstories";
import { Clouds, parseClouds } from "../space/models/clouds";
import { parseHosts } from "../space/systems";
import { loadSpace } from "../space/universe";
import type { World } from "./subject";

const at = (p: string): string => `public/data/${p}`;
export const readJson = (p: string): unknown => JSON.parse(readFileSync(at(p), "utf8"));
const bytes = (p: string): ArrayBuffer => new Uint8Array(readFileSync(at(p))).buffer;
const COLUMNS = [
  "glon_deg", "glat_deg", "dist_pc", "dist_lo_pc", "dist_hi_pc", "dist_class", "dist_source", "dist_note", "mag", "mag_band", "teff_k", "teff_source", "teff_is_estimate", "star_id", "hip", "hd", "tic_id",
  "radius_rsun", "radius_factor", "radius_source", "lum_lsun", "lum_factor", "lum_source", "abs_mag", "abs_mag_err", "vsx_type", "vsx_period_d", "has_light_curve", "ra_deg", "dec_deg",
] as const;
export const sourceOf = (folder: string): Source => ({ base: `/data/${folder}/`, json: async (p) => readJson(`${folder}/${p}`), bytes: async (p) => bytes(`${folder}/${p}`) });

export async function shippedWorld(): Promise<World> {
  const stars = await loadCatalogue(sourceOf("map"), COLUMNS);
  const space = await loadSpace(sourceOf("space"));
  const planets = parsePlanets(readJson("map/planets.json"));
  const names = renamed(readJson("map/stars/text.json") as NonNullable<World["names"]>, stars.column("star_id"), parsePlanetNames(readJson("map/planet-names.json")));
  const deepNames = readJson("deep/names.json") as { [k: string]: string[] };
  const layers = new Map<NamedLayer3, Uint16Array>(await Promise.all((["clusters", "globulars", "galaxies"] as const).map(async (l) => [l, await space.layer(l)] as const)));
  const universe = Object.assign(Object.create(Universe.prototype) as Universe, {
    stars, space, planets, layers, deepNames, shapes: await space.shapes(), power: Float32Array.from(stars.column("lum_lsun")), text: names, markRows: new Map(), days: 0, filled: null, hosts: parseHosts(readJson("space/systems.json")), clouds: Object.assign(Object.create(Clouds.prototype) as Clouds, parseClouds(readJson("space/nebulae.json")), { worn: null }),
    systems: new Map(), quasars: byNumber(parseQuasars(readJson("space/famous-quasars.json"))),
  });
  return { universe, stars, space, planets, source: sourceOf("map"), names, deepNames };
}
