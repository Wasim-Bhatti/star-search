// Study tier: SUPPORTING
//
// What the guide needs to know about the thing on the card: the key of its entry, where it stands in
// our sky, how bright it looks from here, and a few numbers of its own.
//
// Approach and trade-offs:
//   The engine knows a dozen kinds of target and the guide asks the same few questions of each. This
//   file answers them once, so the tabs, the missions and the logbook never look at a kind
//   themselves. A question without an answer gets null and the tab leaves the line out.
import { widthSeen, type Catalogue, type Planets, type Source } from "../data";
import type { NamedLayer3, Target, Universe } from "../space/engine";
import type { Space } from "../space/universe";
import { length } from "../space/frame";
import { bodyNamed, EARTH_RADIUS_LY, KM_PER_LY } from "../space/worlds";
import { toSky, worldInSky, type SkyAt } from "./sky";

/** Everything the page has loaded, handed to the guide as it is. */
export type World = {
  readonly universe: Universe; readonly stars: Catalogue; readonly space: Space; readonly planets: Planets | null; readonly source: Source;
  readonly names: { readonly proper: readonly string[]; readonly name: readonly string[] } | null;
  readonly deepNames: { readonly [layer: string]: readonly string[] } | null;
};

/** Magnitudes of the landmarks that have no catalogue number on our map, from OpenNGC. The Hyades': that of their brightest star, Theta-2 Tauri. */
export const SHINES: Readonly<Partial<Record<string, number>>> = {
  Hyades: 3.4, Pleiades: 1.2, "Beehive Cluster": 3.1, "Double Cluster": 3.7, "Omega Centauri": 5.3, "Hercules Cluster": 5.8, "47 Tucanae": 4.1,
  "Large Magellanic Cloud": 0.3, "Small Magellanic Cloud": 2.3, "Andromeda Galaxy": 3.4, "Triangulum Galaxy": 5.8, "Centaurus A": 7.2,
  "Whirlpool Galaxy": 8.4, "Pinwheel Galaxy": 7.9, "Sombrero Galaxy": 8.6, "Virgo Cluster": 9,
};
/** What it takes to see a world of the Solar System, whose brightness changes with where it is. */
export const WORLD_AID: Readonly<Partial<Record<string, string>>> = {
  Moon: "You can see it with your own eyes, even by day.",
  Mercury: "You can see it with your own eyes, low in the twilight, for a few weeks at a time.",
  Venus: "You can see it with your own eyes. It is the brightest thing in the night sky after the Moon.",
  Mars: "You can see it with your own eyes, as an orange star.",
  Jupiter: "You can see it with your own eyes. Binoculars show its four big moons.",
  Saturn: "You can see it with your own eyes. A small telescope shows its rings.",
  Uranus: "You need binoculars and a chart of the sky.",
  Neptune: "You need a small telescope and a chart of the sky.",
  Pluto: "You need a large telescope, of the kind some amateurs own.",
  Io: "Binoculars held still show it, as a dot beside Jupiter.", Europa: "Binoculars held still show it, as a dot beside Jupiter.",
  Ganymede: "Binoculars held still show it, as a dot beside Jupiter.", Callisto: "Binoculars held still show it, as a dot beside Jupiter.",
  Titan: "A small telescope shows it, as a dot beside Saturn.", Enceladus: "You need a large telescope, because Saturn outshines it.",
  Triton: "You need a large telescope, of the kind some amateurs own.", Charon: "It is so close to Pluto that even large telescopes hardly show the two apart.",
};

/** What it takes to see the brightest nebulae. Their catalogued brightness is no help: for most it is that of the stars inside. */
export const CLOUD_AID: Readonly<Partial<Record<string, string>>> = {
  "Orion Nebula": "You can see it with your own eyes from a dark place, as a small smudge below Orion's belt. Binoculars show it well.",
  "Carina Nebula": "You can see it with your own eyes from a dark place. People in Europe and most of North America never see it rise.",
  "Lagoon Nebula": "You can see it with your own eyes from a dark place, as a faint smudge. Binoculars show it better.",
  "Crab Nebula": "A small telescope shows it from a dark place, as a faint, grey patch.",
  "Ring Nebula": "A small telescope shows it, as a tiny grey ring.",
  "Dumbbell Nebula": "Binoculars show it from a dark place, as a small patch of light.",
};
/** Black holes whose star a small telescope shows. HD 226868 has magnitude 8.8 in the Hipparcos catalogue. */
export const HOLE_AID: Readonly<Partial<Record<string, string>>> = {
  "Cygnus X-1": "Nobody can see the hole. But a small telescope shows the star it feeds on, HD 226868, half a degree from Eta Cygni.",
};
const CLOUD_FAINT = "Its light is faint and spread thin. Cameras show it far better than eyes do, even at a telescope.";

/** The named thing a landmark or a target beyond the stars is, as a layer and a row; null for all else. */
export function deepRow(t: Target, w: World): { readonly layer: NamedLayer3; readonly index: number } | null {
  if (t.kind === "deep") return { layer: t.layer, index: t.index };
  return t.kind === "mark" ? w.universe.clusterRow(t.index) : null;
}

/** The key of its entry in the guide (see `guide.py`), or null for what has none. */
export function keyOf(t: Target, w: World): string | null {
  switch (t.kind) {
    case "sun": return "name:The Sun";
    case "body": return `name:${t.name}`;
    case "mark": return `name:${w.space.index.landmarks[t.index].name}`;
    case "star": return `star:${w.stars.column("star_id")[t.row]}`;
    case "planet": return `planet:${w.universe.planetsOf(t.row)[t.index].name}`;
    case "deep": {
      const name = w.deepNames?.[t.layer]?.[t.index];
      return name === undefined ? null : `${t.layer}:${name}`;
    }
    case "nebula": {
      const cloud = w.universe.cloud(t.index);
      return cloud === null ? null : `nebulae:${cloud.name}`;
    }
    default: return null;
  }
}

export type InSky = {
  /** Its place in the sky on a day; only worlds of the Solar System move enough to matter. */
  readonly at: (days: number) => SkyAt;
  readonly moves: boolean;
  /** How bright it looks from the Earth, where our own files say. */
  readonly mag: number | null;
  /** Whether its light is spread out, as that of a galaxy or a cluster is. */
  readonly wide: boolean;
  /** Words that take the place of the usual ones on what you need to see it. */
  readonly aid: string | null;
};
/** Where to look for it from the Earth; null for the Earth itself, for whole scenes and for what stands in no sky chart. */
export function inSky(t: Target, w: World): InSky | null {
  if (t.kind === "scene" || t.kind === "own" || t.kind === "invented" || t.kind === "sun" || (t.kind === "body" && t.name === "Earth")) return null;
  if (t.kind === "body") {
    const home = bodyNamed(t.name)?.orbit?.of; // a moon stands beside its planet, seen from here
    const name = home === undefined || home === "Earth" ? t.name : home;
    return { at: (days) => worldInSky(name, days), moves: true, mag: null, wide: false, aid: WORLD_AID[t.name] ?? null };
  }
  const cloud = t.kind === "nebula" ? w.universe.cloud(t.index) : null;
  if (t.kind === "nebula" && cloud === null) return null; // the list is on its way
  const fixed = toSky(t.kind === "planet" ? w.universe.starPlace(t.row) : w.universe.placeOf(t));
  const at = (): SkyAt => fixed;
  if (t.kind === "star") return { at, moves: false, mag: w.stars.column("mag")[t.row], wide: false, aid: null };
  if (t.kind === "far") {
    const own = w.universe.farNumbers(t)?.mag ?? null; // as from 32.6 light years away, so the distance has to be added
    return { at, moves: false, mag: own === null ? null : own + 5 * Math.log10(length(w.universe.placeOf(t)) / 32.6156), wide: false, aid: null };
  }
  if (t.kind === "host" || t.kind === "world") {
    const host = w.universe.hosts[t.kind === "host" ? t.index : t.host];
    if (host === undefined) return null; // the list is on its way
    const mag = host.mag + 5 * Math.log10(host.ly / 32.6156);
    return { at, moves: false, mag: t.kind === "host" ? mag : null, wide: false, aid: t.kind === "host" ? null : starAid(mag) };
  }
  if (t.kind === "planet") return { at, moves: false, mag: null, wide: false, aid: starAid(w.stars.column("mag")[t.row]) };
  // why no words for a small shell: its brightness is its own, and the guide has it.
  if (cloud !== null) return { at, moves: false, mag: null, wide: true, aid: CLOUD_AID[cloud.name] ?? (cloud.kind === "planetary" || cloud.kind === "shed" ? null : CLOUD_FAINT) };
  if (t.kind === "void") return w.universe.voids[t.index] === undefined ? null : { at, moves: false, mag: null, wide: true, aid: "There is nothing to see there, and that is how it was found." };
  if (t.kind === "field") return { at, moves: false, mag: null, wide: true, aid: "Only the largest telescopes show it, after many hours of looking." };
  if (t.kind === "mark") {
    const { name } = w.space.index.landmarks[t.index];
    const aid = name === "Centre of the Milky Way" ? "Dust hides it from our eyes. Radio, infrared and X-ray telescopes see through." : t.index >= w.space.index.landmarks.length - w.space.measured.near.length ? HOLE_AID[name] ?? "Nobody can see the hole. A telescope shows only the star beside it."
      : name === "MoM-z14" ? "Only the largest telescopes show it, after many hours of looking." : null;
    return { at, moves: false, mag: SHINES[name] ?? null, wide: true, aid };
  }
  return { at, moves: false, mag: SHINES[w.universe.nameOf(t)] ?? null, wide: true, aid: null }; // the engine gives a famous galaxy its landmark's name
}
const starAid = (mag: number): string => `Nobody can see the planet with a telescope at home. ${mag <= 6 ? "But its star is one you can see with your own eyes." : mag <= 9.5 ? "But binoculars show its star." : "Its star needs a telescope too."}`;

/** The numbers missions and the quiz go by; NaN where nobody has measured one. */
export type Numbers = { readonly ly: number; readonly radiusSuns: number; readonly radiusEarths: number; readonly kelvin: number };
export function numbersOf(t: Target, w: World): Numbers {
  const none = { ly: NaN, radiusSuns: NaN, radiusEarths: NaN, kelvin: NaN };
  if (t.kind === "star") {
    // why the columns and not `starNumbers`: that fills gaps with guesses, which are good for drawing and not for claims.
    const width = w.stars.column("radius_rsun")[t.row];
    return { ly: w.stars.derived.distLy[t.row], radiusSuns: width > 0 ? width : NaN, radiusEarths: width > 0 ? width * 109.1 : NaN, kelvin: w.stars.column("teff_k")[t.row] };
  }
  if (t.kind === "planet") {
    // why only planets seen to cross their star: the archive works out the width of the others from their weight.
    const p = w.universe.planetsOf(t.row)[t.index];
    return { ...none, ly: w.stars.derived.distLy[t.row], radiusEarths: widthSeen(p) ? p.radiusEarth! : NaN };
  }
  if (t.kind === "host" || t.kind === "world") {
    const host = w.universe.hosts[t.kind === "host" ? t.index : t.host];
    if (host === undefined) return none;
    if (t.kind === "host") return { ly: host.ly, radiusSuns: host.radius ?? NaN, radiusEarths: (host.radius ?? NaN) * 109.1, kelvin: host.heat ?? NaN };
    const p = host.planets[t.index];
    return { ...none, ly: host.ly, radiusEarths: widthSeen(p) ? p.radiusEarth! : NaN };
  }
  if (t.kind === "far") {
    const n = w.universe.farNumbers(t); // its width is a guess, so it has none here
    return n === null ? none : { ...none, ly: length(w.universe.placeOf(t)), kelvin: n.measured ? n.kelvin : NaN };
  }
  if (t.kind === "body") return { ...none, ly: 0, radiusEarths: bodyNamed(t.name)!.radiusKm / KM_PER_LY / EARTH_RADIUS_LY };
  if (t.kind === "mark") return { ...none, ly: w.space.index.landmarks[t.index].ly };
  if (t.kind === "nebula") return { ...none, ly: w.universe.cloud(t.index)?.ly ?? NaN };
  if (t.kind === "void") return { ...none, ly: w.universe.voids[t.index]?.ly ?? NaN };
  if (t.kind === "galaxy") return { ...none, ly: w.universe.galaxyFacts(t)?.ly ?? NaN };
  if (t.kind === "deep" || t.kind === "site") return { ...none, ly: length(w.universe.placeOf(t)) };
  return none;
}
