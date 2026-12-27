// Study tier: SUPPORTING
//
// From what is loaded and what is looked at to words: which card belongs to a target, where the eye
// is, and what stands out about a thing on our own map. The sentences themselves are in `facts.ts`.
//
// Approach and trade-offs:
//   Kept apart from the components so that the card, the journeys and the line at the bottom ask
//   the same questions in one place, and so that none of it is loaded before the first picture.
import { namesLine } from "../../lib/space/planetnames";
import { DIST_ROUGH, type Catalogue, type Planets, type Source } from "../../lib/data";
import { formatLy } from "../../lib/render";
import { standsOut } from "../../lib/space/stories";
import { SCENES3, type Report, type Target, type Universe } from "../../lib/space/engine";
import { length } from "../../lib/space/frame";
import { discHeat } from "../../lib/space/models/recipe";
import { kindOf, massGuess } from "../../lib/space/starlook";
import type { Space } from "../../lib/space/universe";
import { bodyNamed, bodyPlace, EARTH_RADIUS_LY, KM_PER_LY, orbitLy } from "../../lib/space/worlds";
import { orbitOf, warmthOf } from "../../lib/space/systems";
import { LY_PER_AU } from "../../lib/space/planets";
import { cloudCard, siteCard } from "./cloudcard";
import { bodyCard, FAR_HOMES, famousQuasarCard, farStarCard, fieldCard, galaxyCard, insideCard, inventedStarCard, planetCard, farGalaxyCard, SCENE_WORDS, spunCard, discCard, windyCard, starCard, SUN_CARD, type Card, clusterCard, holeCard, sleeperCard } from "./facts";
import type { Stop } from "./journeys";

export type Ready = { readonly universe: Universe; readonly stars: Catalogue; readonly space: Space; readonly planets: Planets | null; readonly source: Source };
export type Names = { readonly proper: readonly string[]; readonly name: readonly string[] };
export type DeepNames = { readonly [k: string]: readonly string[] };

/** What is most unusual about a thing among its kind on our own map. */
export function countedFor(t: Target, r: Ready): string | null {
  if (t.kind === "star") {
    const { stars } = r;
    return standsOut([
      { values: stars.column("mag").map((m) => -m), more: "brighter in our sky", less: "fainter in our sky" },
      { values: stars.column("lum_lsun"), more: "giving out more light", less: "giving out less light" },
      { values: stars.column("radius_rsun"), more: "wider", less: "narrower" },
      { values: stars.derived.distLy, more: "farther away", less: "nearer to us" },
    ], t.row, "stars");
  }
  if (t.kind !== "deep" || t.layer !== "galaxies" || !r.universe.has("galaxies")) return null;
  const { wide, far } = r.universe.galaxyScales();
  return standsOut([{ values: wide, more: "wider", less: "narrower" }, { values: far, more: "farther away", less: "nearer to us" }], t.index, "galaxies");
}

/** One line on where the eye is: "You are 4.2 light years from the Sun." */
export function where(r: Report): string {
  if (r.stage === "in" && r.fromSunLy < 1e8) return "You are at home, looking through the telescope.";
  if (r.stage === "aim") return "Looking ever closer at one small, dark spot of sky.";
  if (r.flying && r.speed > 10) return `Flying at ${formatLy(r.speed)} times the speed of light. Nothing real can do this.`;
  const ly = r.fromSunLy;
  if (r.standing && r.target.kind === "sun") return "You are where the Sun is, with the Sun left out.";
  const au = ly / LY_PER_AU;
  const words = ly < 1e-3 ? (au < 0.02 ? `${Math.round((ly * KM_PER_LY) / 1000) * 1000}` : "") : "";
  if (words !== "") return `You are ${Number(words).toLocaleString("en-GB")} km from the Sun.`;
  if (Math.abs(au - 1) < 0.05) return "You are as far from the Sun as the Earth is.";
  if (ly < 0.02) return `You are ${au.toLocaleString("en-GB", { maximumSignificantDigits: 2 })} times as far from the Sun as the Earth is.`;
  return `You are ${formatLy(ly)} light years from the Sun.`;
}

export const isCluster = (t: Target, u: Universe): boolean => (t.kind === "deep" && (t.layer === "clusters" || t.layer === "globulars")) || (t.kind === "mark" && u.clusterRow(t.index) !== null);

export function resolve(stop: Stop, ready: Ready): Target | null {
  const to = stop.to;
  if ("kind" in to) return to;
  if ("mark" in to) {
    const index = ready.space.index.landmarks.findIndex((m) => m.name === to.mark);
    return index < 0 ? null : { kind: "mark", index };
  }
  const row = ready.stars.column("hip").indexOf(to.hip);
  return row < 0 ? null : { kind: "star", row };
}

export function cardFor(t: Target, r: Ready, names: Names | null, deepNames: DeepNames | null, near: boolean): Card {
  const u = r.universe;
  const sleeper = u.sleeper(t);
  if (sleeper !== null) return sleeperCard(sleeper, near);
  const hole = near ? u.hole(t) : null;
  if (hole !== null) return holeCard(hole.where, hole.suns, hole.source, hole.off, discHeat(hole), hole.told);
  const year = new Date().getFullYear();
  if (t.kind === "scene") return { title: SCENES3[t.id].name, what: SCENE_WORDS[t.id].what, lines: [], honest: SCENE_WORDS[t.id].honest };
  if (t.kind === "sun")
    return SUN_CARD;
  if (t.kind === "body") {
    const b = bodyNamed(t.name)!;
    return bodyCard(b, length(bodyPlace(b, u.days)) / LY_PER_AU, (b.radiusKm / KM_PER_LY) / EARTH_RADIUS_LY);
  }
  if (t.kind === "mark") {
    const m = r.space.index.landmarks[t.index];
    const row = u.clusterRow(t.index);
    if (row !== null) return clusterCard(m.name, row.layer === "globulars", m.ly, u.clusterNumbers(row.layer, row.index));
    const galaxy = /Cluster$/.test(m.name) ? null : u.galaxyRow(t.index);
    if (galaxy !== null) return { ...galaxyCard(m.name, u.galaxyType(galaxy), u.galaxyRadius(galaxy), m.ly, u.faceOf(t), u.portraitOf(t)), what: `${m.what[0].toUpperCase()}${m.what.slice(1)}.` };
    return { title: m.name, what: `${m.what[0].toUpperCase()}${m.what.slice(1)}.`, lines: [`About ${formatLy(Number(m.ly.toPrecision(2)))} light years away.`], honest: `Distance from ${m.source}.${u.alsoMeasured(t)}` };
  }
  if (t.kind === "deep") {
    const name = u.nameOf(t) || deepNames?.[t.layer]?.[t.index] || "A galaxy";
    if (!u.has(t.layer)) return { title: name, what: "Looking up where it is…", lines: [], honest: "" };
    const ly = length(u.placeOf(t));
    if (t.layer === "galaxies") {
      const [card, famous] = [galaxyCard(name, u.galaxyType(t.index), u.galaxyRadius(t.index), ly, u.faceOf(t), u.portraitOf(t)), u.quasarOf(t)];
      return famous === null ? card : famousQuasarCard(famous, card, u.alsoMeasured(t));
    }
    return clusterCard(name, t.layer === "globulars", ly, u.clusterNumbers(t.layer, t.index));
  }
  if (t.kind === "listed") return { title: u.nameOf(t), what: u.lookUp(t) === null ? Object.hasOwn(FAR_HOMES, t.list) ? "This star is not on our map. In other galaxies we have only the brightest stars." : "This number is not on our map. We have galaxies whose distance somebody has measured, and not yet all of those." : "Looking up where it is…", lines: [], honest: "" };
  if (t.kind === "galaxy") {
    const g = u.galaxyFacts(t);
    if (g === null) return { title: u.nameOf(t), what: "Looking up where it is…", lines: [], honest: "" };
    const [card, famous] = [farGalaxyCard(u.nameOf(t), g, u.faceOf(t)), u.quasarOf(t)];
    return famous === null ? card : famousQuasarCard(famous, card, u.alsoMeasured(t));
  }
  if (t.kind === "invented") {
    const s = u.inventedStar(t);
    return s === null ? { title: u.nameOf(t), what: "Looking up where it is…", lines: [], honest: "" } : inventedStarCard(s);
  }
  if (t.kind === "far" && t.in !== undefined) {
    const f = u.farStarFacts(t);
    return f === null ? { title: u.nameOf(t), what: "Looking up what it is…", lines: [], honest: "" } : farStarCard(f, year);
  }
  if (t.kind === "far") {
    const n = u.farNumbers(t);
    if (n === null) return { title: "A star that Gaia measured", what: "Looking up where it is…", lines: [], honest: "" };
    const heat = n.kelvin > 9000 ? "A hot, blue-white star" : n.kelvin > 6500 ? "A white star, hotter than the Sun" : n.kelvin > 5000 ? "A yellow star, much like the Sun" : "An orange star, cooler than the Sun";
    return {
      title: "One of Gaia's stars", what: n.measured ? `${heat}.` : "A star whose colour is not in our list.",
      lines: [`About ${formatLy(Number(length(u.placeOf(t)).toPrecision(2)))} light years from the Sun.`, ...(/\d/.test(u.nameOf(t)) ? [`Astronomers write it as ${u.nameOf(t)}.`] : [])],
      honest: "The Gaia spacecraft measured where it is, how bright and what colour. Its size is a guess from those two, and its surface is drawn as such stars look.",
    };
  }
  if (t.kind === "nebula") return cloudCard(u.cloud(t.index), u.cloudPhoto(t.index));
  if (t.kind === "site") return siteCard(u.siteAt(t));
  if (t.kind === "own") return { title: u.nameOf(t), what: `About ${formatLy(Number(length(u.placeOf(t)).toPrecision(3)))} light years from the Sun.`, lines: [], honest: "This comes from the table you opened. We have not checked it." };
  if (t.kind === "field") return fieldCard(u.nameOf(t), u.fieldFacts(t.index));
  if (t.kind === "host" || t.kind === "world") {
    const system = u.systemOf(t);
    if (system === null) return { title: "A star with planets", what: "Looking up where it is…", lines: [], honest: "" };
    if (t.kind === "world") return planetCard(system.planets[t.index], warmthOf(system, t.index), orbitOf(system, t.index).orbit / LY_PER_AU, system.id, namesLine(system.planets[t.index].name, u.planetNames), system.numbers.kelvin);
    const official = u.planetNames.hosts.get(system.id);
    const { lyOff, unseen } = u.hosts[t.index];
    const bare = starCard(system.id, system.numbers, length(system.at), system.planets.length, lyOff !== null, year);
    const card = official === undefined ? bare : { ...bare, lines: [`Its official name is ${official}.`, ...bare.lines] };
    if (!unseen) return card;
    // Nobody knows how hot these are, so the card does not say.
    return { ...card, lines: card.lines.filter((l) => !l.startsWith("Its surface")), honest: kindOf(system.numbers) === "pulsar" ? "Its pulses and its weight were measured. Its width is the usual one for a pulsar, and its colour is a guess." : "Nobody has seen this star, only weighed it. Its light, colour and size are the usual ones for its weight." };
  }
  if (t.kind === "void") {
    const v = u.voids[t.index];
    if (v === undefined) return { title: "A void", what: "Looking up where it is…", lines: [], honest: "" };
    return {
      title: v.name, what: `${v.crowd !== null && v.crowd > 0.5 ? "A thinly filled" : "An almost empty"} room between the galaxies, so wide that light needs about ${formatLy(Number((2 * v.radiusLy).toPrecision(2)))} years to cross it.`,
      lines: [...(v.kind === "survey" ? ["It has no name of its own, only a number in a list."] : []), ...(v.crowd === null ? [] : [`Where the space around it has 100 galaxies, a piece of it as big has about ${Math.max(1, Math.round(100 * v.crowd))}.`]), ...(v.note === "" ? [] : [v.note])],
      honest: "Real voids are crooked and have no edge. The dashed line is a ball with the same room inside, and the blue is ours: space there is black.",
    };
  }
  const star = names === null ? "This star" : names.proper[t.row] || names.name[t.row];
  const n = u.starNumbers(t.row);
  if (t.kind === "planet") {
    const p = u.planetsOf(t.row)[t.index];
    return planetCard(p, u.warmth(t.row, t.index), orbitLy(p.periodD ?? 30, massGuess(n)) / LY_PER_AU, star, namesLine(p.name, u.planetNames), n.kelvin);
  }
  const card = starCard(star, n, r.stars.derived.distLy[t.row], u.planetsOf(t.row).length, r.stars.derived.distClass[t.row] === DIST_ROUGH, year);
  const spun = u.spunOf(t);
  if (spun !== null) return spunCard(card, spun);
  const disc = u.discOf(t);
  return disc !== null ? discCard(card, disc) : n.kelvin > 11_000 && n.lightSuns > 1e4 ? windyCard(card) : card;
}

export function insideOf(r: Ready, t: Target, title: string): ReturnType<typeof insideCard> | null {
  const i = r.universe.interior(t);
  if (i === null) return null;
  const km = t.kind === "body" ? bodyNamed(t.name)!.radiusKm : 695_700 * (t.kind === "star" ? r.universe.starNumbers(t.row).radiusSuns : 1);
  return insideCard(t.kind === "sun" ? "Sun" : title, i, km);
}
