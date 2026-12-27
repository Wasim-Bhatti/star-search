// Study tier: PLUMBING
//
// Makes the list the search looks through, from the star names and the outer universe's names.
// It runs once, when somebody first puts the cursor in the search field.
import type { Catalogue, Planets } from "../data";
import { unpack, type DeepSky } from "../deep";
import { formatLy } from "../render";
import { NO_PLANET_NAMES, renamed, type PlanetNames } from "../space/planetnames";
import type { Host } from "../space/systems";
import type { Void } from "../space/voids";
import { keysFor, type Entry } from "./search";

const about = (ly: number): string => `${formatLy(Number(ly.toPrecision(2)))} light years`;

/** The search shows an official name with the one of our list, so that whoever typed "Dimidium" sees why this is it. */
const officially = (name: string | null | undefined): string => (name == null ? "" : `${name}, `);
const otherNames = (planet: string, { planets }: PlanetNames): string[] => [planets.get(planet)?.official ?? "", planets.get(planet)?.spelled ?? ""];

/** Whoever knows no planet by name can still ask for one. */
const ANY_PLANET = ["exoplanet", "planet of another star"];

/** `planets` may be null (not loaded, or not there): stars are then found by their own names only. `apart` gives each planet its own line, for a view that can go to one. */
export async function buildEntries(stars: Catalogue, deep: DeepSky | null, planets: Planets | null = null, apart = false, known: PlanetNames = NO_PLANET_NAMES): Promise<Entry[]> {
  await stars.loadColumns(["hip", "hd", "tic_id"]);
  const hip = stars.column("hip");
  const hd = stars.column("hd");
  const tic = stars.column("tic_id");
  const mag = stars.column("mag");
  if (planets !== null) await stars.loadColumns(["star_id"]);
  const text = planets === null ? await stars.text() : renamed(await stars.text(), stars.column("star_id"), known);
  const out: Entry[] = [];
  for (let row = 0; row < stars.rows; row++) {
    const ly = stars.derived.distLy[row];
    const label = text.proper[row] || text.name[row];
    const around = planets?.get(stars.column("star_id")[row]) ?? [];
    const worlds = around.length === 0 ? "star" : `star with ${around.length} known planet${around.length === 1 ? "" : "s"}`;
    out.push({
      target: { kind: "star", row },
      label,
      note: `${worlds}, ${ly === ly ? about(ly) : "distance unknown"}`,
      keys: keysFor(
        label, text.name[row], ...(planets === null ? [] : known.stars.get(stars.column("star_id")[row])?.also ?? []), hip[row] > 0 ? `HIP ${hip[row]}` : "", hd[row] > 0 ? `HD ${hd[row]}` : "",
        tic[row] === tic[row] ? `TIC ${tic[row]}` : "", text.gaia_dr3[row] === "" ? "" : `Gaia DR3 ${text.gaia_dr3[row]}`,
        ...(apart ? [] : around.map((p) => p.name)), // "TRAPPIST-1 e" finds its star, and so does the part before the letter
      ),
      rank: (text.proper[row] === "" ? 20 : 0) + mag[row],
    });
    if (apart) around.forEach((p, index) => out.push({ target: { kind: "planet", row, index }, label: p.name, note: `${officially(known.planets.get(p.name)?.official)}planet of ${label}, ${about(ly)}`, keys: keysFor(p.name, ...otherNames(p.name, known), ...ANY_PLANET), rank: 40 + Math.min(9, ly / 100) }));
  }
  if (deep === null) return out;
  deep.index.landmarks.forEach((m, index) => {
    const number = /Messier \d+/.exec(m.what)?.[0] ?? "";
    out.push({ target: { kind: "landmark", index }, label: m.name, note: `${m.what}, ${about(m.ly)}`, keys: keysFor(m.name, number, number.replace("Messier ", "M")), rank: -30 });
  });
  const names = await deep.names();
  const kinds = { clusters: "star cluster", globulars: "ball of old stars", galaxies: "galaxy" } as const;
  for (const layer of ["clusters", "globulars", "galaxies"] as const) {
    const pairs = await deep.load(layer);
    names[layer].forEach((name, index) => {
      if (deep.index.landmarks.some((m) => m.name === name)) return; // it is in the list already
      out.push({ target: { kind: "deep", layer, index }, label: name, note: `${kinds[layer]}, ${about(unpack(deep.index, pairs, index).ly)}`, keys: keysFor(name, name.replace(/^Messier /, "M")), rank: name.startsWith("PGC") ? 60 : 40 });
    });
  }
  return out;
}

/** Stars with planets that are not in our own list of stars, and their planets. */
export function hostEntries(hosts: readonly Host[], known: PlanetNames = NO_PLANET_NAMES): Entry[] {
  return hosts.flatMap((h, host): Entry[] => {
    const [many, ly] = [h.planets.length, about(h.ly)];
    return [
      { target: { kind: "host", index: host }, label: h.name, note: `${officially(known.hosts.get(h.name))}star with ${many === 1 ? "a planet" : `${many} planets`}, ${ly}`, keys: keysFor(h.name, known.hosts.get(h.name) ?? ""), rank: 45 - Math.min(many, 8) },
      ...h.planets.map((p, index): Entry => ({ target: { kind: "world", host, index }, label: p.name, note: `${officially(known.planets.get(p.name)?.official)}planet of ${h.name}, ${ly}`, keys: keysFor(p.name, ...otherNames(p.name, known), ...ANY_PLANET), rank: 50 })),
    ];
  });
}

/** The voids that people have a name for. The 786 that are only a number in a survey's list are found by flying. */
export function voidEntries(voids: readonly Void[]): Entry[] {
  return voids.flatMap((v, index): Entry[] =>
    v.kind === "survey" ? [] : [{ target: { kind: "void", index }, label: v.name, note: `an empty room between galaxies, ${about(2 * v.radiusLy)} wide`, keys: keysFor(v.name), rank: v.kind === "famous" ? -10 : 30 }]);
}
