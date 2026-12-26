// Study tier: SUPPORTING
//
// Every number on a card, with where it comes from: the lines of the "Sources" tab.
//
// Approach and trade-offs:
//   For stars the lines are those of the science panel, word for word, so the two cannot say
//   different things. For everything else they are put together here from the same places the card
//   and the engine read. What is worked out by us says from what, and what is a guess says so:
//   a list of sources that leaves out the guesses would be worse than none.
import { describeStar, figureInput, loadPanelData, type PanelData } from "../panel";
import { fetchSource } from "../../lib/data";
import { DEEP_BASE, loadDeepSky } from "../../lib/deep";
import type { DeepLayer } from "../../lib/deep/deep";
import { formatLy } from "../../lib/render";
import type { Target } from "../../lib/space/engine";
import { length } from "../../lib/space/frame";
import { bodyNamed } from "../../lib/space/worlds";
import { refsFor, type Cited, type RefId } from "../../lib/guide/cite";
import type { Entry } from "../../lib/guide/articles";
import { PAIR_COLUMNS, pairOf } from "../../lib/guide/pairs";
import { deepRow, numbersOf, SHINES, type World } from "../../lib/guide/subject";

const ORBIT = "Name and orbit: ";
const line = (what: string, value: string, from: string, ...refs: readonly RefId[]): Cited => ({ what, value, from, refs });
const about = (x: number, figures = 2): string => (x >= 1e6 ? formatLy(Number(x.toPrecision(figures))) : Number(x.toPrecision(figures)).toLocaleString("en-GB"));
const lightYears = (ly: number): string => `about ${about(ly, 3)} light years`;

/** The lines for one star, from the panel's own table. */
export function starLines(w: World, row: number, data: PanelData): Cited[] {
  return describeStar(figureInput(w.stars, row, data.text, data.features)).rows
    .filter((r) => r.status !== "unknown")
    .map((r) => line(r.label, r.value, r.sourceFull ?? r.source, ...refsFor(r.sourceFull ?? r.source)));
}

/** Everything the card says in numbers about `t`, and who measured it. `entry` is its entry in the guide, when that has come. */
export async function citedFor(t: Target, w: World, entry: Entry | null): Promise<Cited[]> {
  return [...(await ownLines(t, w)), ...guideLines(t, w, entry)];
}

async function ownLines(t: Target, w: World): Promise<Cited[]> {
  const u = w.universe;
  if (t.kind === "star") {
    const [data] = await Promise.all([loadPanelData(w.stars, w.source), w.stars.loadColumns(PAIR_COLUMNS)]);
    const pair = pairOf(w.stars, t.row);
    const lines = starLines(w, t.row, data);
    if (pair === null) return lines;
    const by = pair.known?.by ?? "The International Variable Star Index (VSX)";
    return [line("That there are two", pair.days === null ? pair.sure ? "sure" : "doubtful" : `${pair.sure ? "" : "doubtful, "}once round in ${about(pair.days, 3)} days`, by, ...refsFor(by)), ...lines.map((l) => (l.what === "Width" ? { ...l, from: `${l.from}. Worked out as if they were one star` } : l))];
  }
  if (t.kind === "planet") {
    const p = u.planetsOf(t.row)[t.index];
    const from = "NASA Exoplanet Archive, table of composite parameters";
    const star = starLines(w, t.row, await loadPanelData(w.stars, w.source)).filter((l) => l.what === "How far away");
    return [
      ...(p.radiusEarth === null ? [] : [line("Width", `${about(p.radiusEarth)} times the Earth's`, p.widthByRule ? `${from}. Not measured: the archive works it out from the weight` : from, "exoplanets")]),
      ...(p.massEarth === null ? [] : [line("Weight", `${about(p.massEarth)} times the Earth's`, p.weightByRule ? `${from}. Not measured: the archive works it out from the width` : p.atLeast ? `${from}. The least it can weigh: its star's wobble tells no more` : from, "exoplanets")]),
      ...(p.periodD === null ? [] : [line("Its year", `${about(p.periodD, 3)} days`, from, "exoplanets")]),
      ...(p.kelvin === null ? [] : [line("Warmth without air", `${about(p.kelvin, 3)} K`, from, "exoplanets")]),
      line("Found by", `${p.method}${p.year === null ? "" : `, ${Math.round(p.year)}`}`, from, "exoplanets"),
      ...star.map((l) => ({ ...l, what: "How far away its star is" })),
    ];
  }
  if (t.kind === "body" || t.kind === "sun") {
    const b = t.kind === "body" ? bodyNamed(t.name)! : null;
    return [
      ...(b === null ? [] : [
        line("Where it is", "worked out for the time shown", b.orbit === undefined ? "E. M. Standish's formulas for the planets' orbits (JPL), checked against Horizons" : "Our own fit to positions from JPL's Horizons", "orbits"),
        line("Mean radius", `${b.radiusKm.toLocaleString("en-GB")} km`, "IAU Working Group on Cartographic Coordinates and Rotational Elements", "poles"),
      ]),
      line("Tilt and turning", "worked out for the time shown", "IAU Working Group on Cartographic Coordinates and Rotational Elements", "poles"),
    ];
  }
  const sleeper = u.sleeper(t);
  if (sleeper !== null && sleeper.feeds !== null) {
    const f = sleeper.feeds;
    return [
      line("How far away", `${lightYears(sleeper.ly)}, give or take ${Math.max(1, Math.round(sleeper.off * 100))}%`, f.placed, ...refsFor(f.placed)),
      line("Weight", `${about(sleeper.suns)} Suns, between ${about(sleeper.between[0])} and ${about(sleeper.between[1])}`, f.weighed, ...refsFor(f.weighed)),
      line("Once round", `${about(sleeper.days, 3)} days`, f.timed, ...refsFor(f.timed)),
      line("Heat of the star", `${about(sleeper.star.kelvin, 3)} K`, f.heat, ...refsFor(f.heat)),
      line("Width of the star", `${about(sleeper.star.radiusSuns)} times the Sun's`, f.width, ...refsFor(f.width)),
    ];
  }
  if (sleeper !== null) return [
    line("How far away", lightYears(sleeper.ly), "Gaia DR4, orbits of black holes and their stars", "gaia4"),
    line("Weight", `${about(sleeper.suns)} Suns, between ${about(sleeper.between[0])} and ${about(sleeper.between[1])}`, "Gaia DR4, orbits of black holes and their stars", "gaia4"),
    line("Once round", `${about(sleeper.days, 4)} days`, "Gaia DR4, orbits of black holes and their stars", "gaia4"),
  ];
  if (t.kind === "field") return [
    line("The picture", "every galaxy cut out of one photograph", "Hubble Ultra Deep Field", "hudf"),
    line("How far away", lightYears(u.fieldFacts(t.index)?.ly ?? NaN), "Rafelski and others 2015, from its spectrum or its colours", "field"),
  ];
  if (t.kind === "nebula") {
    const c = u.cloud(t.index);
    if (c === null) return [];
    const wide = c.long === null ? "" : `${about(c.long, 3)}${c.short !== null && c.short !== c.long ? ` by ${about(c.short, 3)}` : ""} arcminutes on the sky`;
    const lines = [["ly", "How far away", `${lightYears(c.ly)}, give or take ${Math.max(1, Math.round(c.off * 100))}%`], ["long", "Width", wide], ["age", "Age", `about ${about(c.age ?? NaN)} years`], ["kelvin", "Its hottest star", `about ${about(c.kelvin ?? NaN, 3)} K`], ["shell", "Kind of shell", c.shell === "F" ? "filled by the wind of a dead star" : c.shell === "C" ? "a shell with a dead star's wind in it" : "a hollow shell"]] as const;
    return lines.flatMap(([field, what, value]) => (c.from.has(field) ? [line(what, value, c.from.get(field)!, ...refsFor(c.from.get(field)!))] : []));
  }
  if (t.kind === "far") {
    const [n, more] = [u.farNumbers(t), await u.farAbout(t)];
    if (n === null || more === null) return [];
    return [
      line("How far away", `${lightYears(length(u.placeOf(t)))}, give or take ${Math.max(1, Math.round(more.off * 100))}%${more.doubtful ? ". Gaia's own checks doubt this one" : ""}`, `Gaia DR3 ${more.id}, from its parallax`, "gaia3"),
      line("Brightness", `magnitude ${more.mag.toFixed(1)} in Gaia's broad band`, `Gaia DR3 ${more.id}`, "gaia3"),
      ...(n.measured ? [line("Surface", `about ${about(n.kelvin, 2)} K`, "worked out by us from its colour in Gaia DR3", "gaia3")] : []),
    ];
  }
  if (t.kind === "host" || t.kind === "world") {
    const host = u.hosts[t.kind === "host" ? t.index : t.host];
    if (host === undefined) return [];
    // The first paper is the one of the size. Others say in front what they gave: "Name and orbit: …".
    const cite = (from: string | undefined, ...rows: readonly (readonly [string, number | null, string])[]): Cited[] =>
      from === undefined ? [] : rows.flatMap(([what, value, unit]) => (value === null ? [] : [line(what, `${about(value, 3)} ${unit}`, from, ...refsFor(from))]));
    if (t.kind === "host") return [
      line("How far away", lightYears(host.ly), host.gaia === null ? "Gaia DR3, from its parallax" : `Gaia DR3 ${host.gaia}, from its parallax`, "gaia3"),
      ...cite(host.from[0], ["Width", host.radius, "times the Sun's"], ["Weight", host.mass, "times the Sun's"], ["Surface", host.heat, "K"]),
    ];
    const p = host.planets[t.index];
    // The list says which paper gave the width, and for some the weight or the year. For the rest it names the papers together.
    const [first, ...others] = p.from.filter((f) => !f.startsWith("Name"));
    const oneOf = (all: readonly string[]): string => (all.length < 2 ? (all[0] ?? first) : `One of these: ${all.join("; ")}`);
    const rest = oneOf(p.radiusEarth === null ? p.from : others);
    const [sized, weighed] = [first?.startsWith("Berger"), first?.startsWith("Bonomo")];
    const orbit = p.from.find((f) => f.startsWith(ORBIT))?.slice(ORBIT.length);
    return [
      ...cite(first, ["Width", p.radiusEarth, "times the Earth's"]),
      ...cite(weighed ? first : p.atLeast ? `${rest}. The least it can weigh: its star's wobble tells no more` : rest, ["Weight", p.massEarth, "times the Earth's"]),
      ...cite(orbit ?? (weighed ? first : rest), ["Its year", p.periodD, "days"]),
      ...cite(sized || weighed ? first : rest, ["From its star", p.au, "times the Earth's distance from the Sun"]),
      line("Found by", `${p.method}${p.year === null ? "" : `, ${p.year}`}`, `NASA Exoplanet Archive${p.doubt ? ". It notes that a published paper questions this planet" : ""}`, "exoplanets"),
    ];
  }
  if (t.kind === "void") {
    const v = u.voids[t.index];
    return v === undefined ? [] : [
      line("How far away", `${lightYears(v.ly)}, to its middle`, v.source, ...refsFor(v.source)),
      line("Width", lightYears(2 * v.radiusLy), v.source, ...refsFor(v.source)),
      ...(v.crowd === null ? [] : [line("Galaxies in it", `${Math.round(v.crowd * 100)}% of the usual number for its size`, "Our own count on this map, inside it and in a shell round it")]),
    ];
  }
  if (t.kind === "pgc") {
    const g = u.outerFacts(t.pgc);
    return g === null ? [] : [
      line("Width of its bright disc", lightYears(2 * g.radiusLy), "HyperLEDA's width on the sky, at the distance our map has for it", "leda"),
      ...(g.kind === 0 ? [] : [line("Type and tilt", ["", "round", "lens-shaped", "spiral", "barred spiral", "no clear shape"][g.kind] ?? "", "HyperLEDA", "leda")]),
    ];
  }
  if (t.kind === "scene" || t.kind === "own") return [];
  return deepLines(t, w, await newcomers());
}
/** Galaxies from this row on come from another list, and that list measured their width in another way. */
let asked: Promise<DeepLayer["added"]> | null = null;
const newcomers = (): Promise<DeepLayer["added"]> => (asked ??= loadDeepSky(fetchSource(DEEP_BASE)).then((d) => d.index.layers.get("galaxies")?.added).catch((e: unknown) => { asked = null; throw e; }));

/** Clusters, galaxies and the landmarks among them. */
function deepLines(t: Target & { kind: "deep" | "mark" }, w: World, added: DeepLayer["added"]): Cited[] {
  const u = w.universe;
  const { ly } = numbersOf(t, w);
  const mark = t.kind === "mark" ? w.space.index.landmarks[t.index] : null;
  const cluster = deepRow(t, w);
  const hole = u.hole(t);
  const holeLine = hole === null ? [] : [line("The black hole in its middle", `${hole.source === null ? "perhaps" : "about"} ${about(hole.suns)} Suns`, hole.source ?? "Our own guess from the size of the galaxy, which could be ten times out", ...heartRefs(w, t, hole.source))];
  if (cluster !== null && cluster.layer !== "galaxies") {
    const ball = cluster.layer === "globulars";
    const n = u.clusterNumbers(cluster.layer, cluster.index);
    const [by, ref] = ball ? ["Baumgardt & Hilker 2018", "globularMasses" as const] : ["Hunt & Reffert 2024", "clusterMasses" as const];
    return [
      line("How far away", lightYears(ly), ball ? "Baumgardt & Vasiliev 2021" : "Hunt & Reffert 2023, from Gaia DR3", ball ? "globulars" : "clusters"),
      ...(n.half > 0 ? [line("Half its stars lie within", lightYears(n.half), by, ref)] : []),
      ...(n.suns > 0 ? [line("Weight", `about ${about(n.suns)} Suns`, by, ref)] : []),
      ...(n.age > 0 ? [line("Age", `about ${about(10 ** n.age)} years`, by, ref)] : []),
    ];
  }
  const list = mark?.source ?? (added !== undefined && t.index >= added.from ? added.source : "Cosmicflows-4");
  const far = line("How far away", lightYears(ly), list, ...refsFor(list));
  if (t.kind === "mark") return [far, ...holeLine];
  const [radius, type] = [u.galaxyRadius(t.index), u.galaxyType(t.index)];
  if (type === 6) return [
    far,
    ...(radius === null ? [] : [line("Width", lightYears(2 * radius), `${list}. Twice the radius that holds half its light`, ...refsFor(list))]),
    line("Type", "dwarf, round and faint", list, ...refsFor(list)),
  ];
  return [
    far,
    ...(radius === null ? [] : [line("Width of its bright disc", lightYears(2 * radius), "HyperLEDA's width on the sky, at the distance above", "leda")]),
    ...(type === 0 ? [] : [line("Type and tilt", ["", "round", "lens-shaped", "spiral", "barred spiral", "no clear shape"][type] ?? "", "HyperLEDA, or the RC3 catalogue (de Vaucouleurs and others 1991) where that has none", "leda")]),
    ...holeLine,
  ];
}
/** The collection a weight was read in, or the paper itself where we know it. */
function heartRefs(w: World, t: Target, source: string | null): RefId[] {
  if (source === null) return [];
  if (/^GRAVITY/.test(source)) return ["heart"];
  return t.kind === "deep" && w.space.measured.galaxies.has(t.index) ? ["holes"] : [];
}

/** What the guide itself adds: brightness, who found it. */
function guideLines(t: Target, w: World, entry: Entry | null): Cited[] {
  const mag = entry?.mag ?? (t.kind === "mark" || t.kind === "deep" ? SHINES[w.universe.nameOf(t)] ?? null : null);
  return [
    ...(mag === null ? [] : [line("How bright it looks", `magnitude ${mag.toFixed(1)}, all its light together`, "OpenNGC", "ngc")]),
    ...(entry !== null && (entry.by ?? entry.year) !== null ? [line("Who found it", [entry.by, entry.year].filter((x) => x !== null).join(", "), entry.article?.item ? `Wikidata, item ${entry.article.item}` : "Wikidata")] : []),
  ];
}
