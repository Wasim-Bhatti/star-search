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
import { fetchSource, type Planet } from "../../lib/data";
import { DEEP_BASE, loadDeepSky } from "../../lib/deep";
import { broughtBy, type DeepLayer } from "../../lib/deep/deep";
import { formatLy } from "../../lib/render";
import { earthThen, FAR_HOMES, sunsOf } from "../space/facts";
import { lightTook } from "../../lib/space/field";
import type { FarFacts } from "../../lib/space/farstars";
import type { FamousQuasar } from "../../lib/space/quasarstories";
import type { GalaxyFacts } from "../../lib/space/galaxies";
import type { Target } from "../../lib/space/engine";
import { length } from "../../lib/space/frame";
import { QUESTIONS, type Face, type Question } from "../../lib/space/models/faces";
import { discHeat } from "../../lib/space/models/recipe";
import { SEEN } from "../../lib/space/models/otherworlds";
import { bodyNamed } from "../../lib/space/worlds";
import { paperAt, REFS, refsFor, type Cited, type RefId } from "../../lib/guide/cite";
import type { Entry } from "../../lib/guide/articles";
import { GALAXIES } from "../../lib/guide/kinds";
import type { Who } from "../../lib/space/galaxytiles";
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
    const spun = u.spunOf(t);
    if (spun !== null) return [line("Its shape, and the heat of its poles and its waist", `${spun.waist} Suns wide at the waist, ${spun.pole} from pole to pole; ${spun.kelvin[0]} and ${spun.kelvin[1]} kelvin`, spun.by, ...refsFor(spun.by)), ...lines];
    const disc = u.discOf(t);
    if (disc !== null) return [line("Its disc of gas", `${disc.wide} times as wide as the star; its short side ${Math.round(disc.round * 100)}% of its long side on the sky`, disc.by, ...refsFor(disc.by)), ...lines];
    if (pair === null) return lines;
    const by = pair.known?.by ?? "The International Variable Star Index (VSX)";
    return [line("That there are two", pair.days === null ? pair.sure ? "sure" : "doubtful" : `${pair.sure ? "" : "doubtful, "}once round in ${about(pair.days, 3)} days`, by, ...refsFor(by)), ...lines.map((l) => (l.what === "Width" ? { ...l, from: `${l.from}. Worked out as if they were one star` } : l))];
  }
  if (t.kind === "planet") {
    const p = u.planetsOf(t.row)[t.index];
    const from = "NASA Exoplanet Archive, table of composite parameters";
    const star = starLines(w, t.row, await loadPanelData(w.stars, w.source)).filter((l) => l.what === "How far away");
    return [...planetLines(p, from, from, from), ...star.map((l) => ({ ...l, what: "How far away its star is" }))];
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
  if (sleeper !== null) return ([
    ["How far away", lightYears(sleeper.ly)],
    ["Weight", `${about(sleeper.suns)} Suns, between ${about(sleeper.between[0])} and ${about(sleeper.between[1])}`],
    ["Once round", `${about(sleeper.days, 4)} days`],
  ] as const).map(([what, value]) => line(what, value, "Gaia DR4, orbits of black holes and their stars", "gaia4"));
  if (t.kind === "field") return [
    line("The picture", "every galaxy cut out of one photograph", "Hubble Ultra Deep Field", "hudf"),
    line("How far away", lightYears(u.fieldFacts(t.index)?.ly ?? NaN), "Rafelski and others 2015, from its spectrum or its colours", "field"),
  ];
  if (t.kind === "nebula") {
    const c = u.cloud(t.index);
    if (c === null) return [];
    const wide = c.long === null ? "" : `${about(c.long, 3)}${c.short !== null && c.short !== c.long ? ` by ${about(c.short, 3)}` : ""} arcminutes on the sky`;
    const lines = [["ly", "How far away", `${lightYears(c.ly)}, give or take ${Math.max(1, Math.round(c.off * 100))}%`], ["long", "Width", wide], ["age", "Age", `about ${about(c.age ?? NaN)} years`], ["kelvin", "Its hottest star", `about ${about(c.kelvin ?? NaN, 3)} K`], ["shell", "Kind of shell", c.shell === "F" ? "filled by the wind of a dead star" : c.shell === "C" ? "a shell with a dead star's wind in it" : "a hollow shell"]] as const;
    const photo = u.cloudPhoto(t.index);
    return [
      ...lines.flatMap(([field, what, value]) => (c.from.has(field) ? [line(what, value, c.from.get(field)!, ...refsFor(c.from.get(field)!))] : [])),
      ...(photo === null ? [] : [line("Its photograph", photo.survey, `${photo.credit}. ${photo.licence}. Stars painted over by us. Its depth is ours too${photo.round === undefined ? "" : `, worked out by peeling the picture like an onion, as if the cloud were round about ${photo.round === "line" ? "its long line" : "its middle"}`}`)]),
    ];
  }
  const abroad = u.farStarFacts(t);
  if (abroad !== null) return abroadLines(abroad);
  if (t.kind === "far") {
    if (t.in !== undefined) return [];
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
      line("How far away", lightYears(host.ly), host.gaia === null ? "NASA Exoplanet Archive" : `Gaia DR3 ${host.gaia}, from its parallax`, host.gaia === null ? "exoplanets" : "gaia3"),
      ...cite(host.from[0], ["Width", host.radius, "times the Sun's"], ["Weight", host.mass, "times the Sun's"], ["Surface", host.unseen ? null : host.heat, "K"]),
    ];
    const p = host.planets[t.index];
    // The list says which paper gave the width, and for some the weight or the year. For the rest it names the papers together.
    const [first, ...others] = p.from.filter((f) => !f.startsWith("Name"));
    const all = p.radiusEarth === null ? p.from : others;
    const rest = all.length < 2 ? (all[0] ?? first) : `One of these: ${all.join("; ")}`;
    const weighed = first?.startsWith("Bonomo") ? first : rest;
    return [
      ...planetLines(p, first, weighed, p.from.find((f) => f.startsWith(ORBIT))?.slice(ORBIT.length) ?? weighed),
      ...cite(first?.startsWith("Berger") ? first : weighed, ["From its star", p.au, "times the Earth's distance from the Sun"]),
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
  if (t.kind === "site") {
    const look = u.siteAt(t)?.real.look;
    if (look == null) return [];
    const lines = [["long", "Width", `${about(look.long ?? NaN, 3)}${look.short !== null && look.short !== look.long ? ` by ${about(look.short, 3)}` : ""} arcminutes on the sky`], ["half", "Holds half its light", `a circle ${about(2 * (look.half ?? NaN))} light years wide`], ["age", "Age", `about ${about(look.age ?? NaN)} years`], ["suns", "Weight", `about ${about(look.suns ?? NaN)} Suns`]] as const;
    return lines.flatMap(([field, what, value]) => (look.from.has(field) ? [line(what, value, look.from.get(field)!, ...refsFor(look.from.get(field)!))] : []));
  }
  if (t.kind === "galaxy") {
    const g = u.galaxyFacts(t);
    return g === null || g.who === null ? [] : [...quasarLines(u.quasarOf(t), u.measuredBy(t)), surveyLine(g.ly, g.who), ...lightLine(g), ...thenLine(g.ly), ...(g.quasar ? [] : shapeLines(g.guessed.size ? null : g.radiusLy, g.guessed.kind ? 0 : g.kind, u.faceOf(t)))];
  }
  if (t.kind === "scene" || t.kind === "own" || t.kind === "listed" || t.kind === "invented") return []; // nobody measured an invented star
  const by = u.portraitOf(t)?.survey;
  return [...quasarLines(u.quasarOf(t), u.measuredBy(t)), ...deepLines(t, w, await galaxies()), ...(by == null ? [] : [line("Its photograph", by.name, `${by.credit}. ${by.licence}. Stars of our own galaxy painted over by us`)])];
}
const STRETCHED = "from how far its light has been stretched. We turned that into a distance with Planck's numbers for the universe";
/** A star of another galaxy. Its story rests on a paper of its own, and its distance most often on that of its galaxy. */
export function abroadLines(f: FarFacts): Cited[] {
  const papers = papersAt(...(f.story?.sources ?? []));
  const told = byName(papers);
  const gaia = f.gaia === null ? "Gaia DR4" : `Gaia DR4 ${f.gaia}`;
  return [
    ...(f.story === null ? [] : [line("Its story", f.story.what, told, ...papers)]),
    f.depth === "beat"
      ? line("How far away", `${lightYears(f.ly)}${f.off === null ? "" : `, give or take ${Math.max(1, f.off)}%`}`, `Worked out by us from its beat, in ${gaia}: the slower the beat, the brighter the star`, "farStars")
      : line("How far away", `${lightYears(f.ly)}, like its galaxy`, `Cosmicflows-4 for the galaxy. ${f.depth === "lot" ? "We picked a depth in it like that of the beating stars beside it" : "We put the star in the galaxy's disc"}`, "flows"),
    // why: Gaia's lists leave out some of the most famous stars, Hubble's V1 among them, so for those the paper itself is named.
    f.story === null ? line("Its galaxy", `very likely ${FAR_HOMES[f.home].name}`, "Gaia DR4's lists of the stars of near galaxies", "farStars") : line("Its galaxy", FAR_HOMES[f.home].name, told, ...papers),
    ...(f.g === null ? [] : [line("Brightness", `magnitude ${f.g.toFixed(1)} in Gaia's broad band`, gaia, "farStars")]),
    ...(f.kelvin === null ? [] : [f.story?.spectrum === true
      ? line("Surface", `about ${about(f.kelvin, 2)} K`, `From the lines in its spectrum: ${told}`, ...papers)
      : line("Surface", `about ${about(f.kelvin, 2)} K`, `Worked out by us from its colour in ${gaia}. Dust can make it look cooler than it is`, "farStars")]),
    ...thenLine(f.ly),
  ];
}
const papersAt = (...urls: readonly string[]): RefId[] => [...new Set(urls.flatMap((url) => paperAt(url) ?? []))];
const byName = (papers: readonly RefId[]): string => papers.map((id) => `${REFS[id].authors.replace(/, et al\.$/, " and others")} ${REFS[id].year}`).join("; ");
/** What people tell about a famous quasar, and what its black hole weighs. */
export function quasarLines(q: FamousQuasar | null, by: readonly RefId[] = []): Cited[] {
  if (q === null) return [];
  const told = papersAt(...q.sources);
  const h = q.hole;
  const weighed = h === null ? [] : papersAt(h.source, h.doubtSource);
  return [
    line("Its story", q.what, byName(told), ...told),
    ...(by.length === 0 ? [] : [line("What makes it look so", "measured, but for what the card calls ours", byName(by), ...by)]),
    ...(h === null ? [] : [line("The black hole in its middle", h.to === null ? `${h.how === "measured" ? "about" : "perhaps"} ${about(h.suns)} Suns` : `between ${about(h.suns)} and ${about(h.to)} Suns`, `${h.how === "measured" ? "Measured from the gas that moves near it" : "Worked out from its light, by a rule of thumb"}: ${byName(weighed)}`, ...weighed)]),
  ];
}
/** The surveys that measured the far galaxies, by their short names in our files. */
const SURVEYS: Readonly<Record<string, readonly [string, ...RefId[]]>> = {
  desi: ["The Dark Energy Spectroscopic Instrument (DESI), Data Release 1", "desi"], sdss: ["The Sloan Digital Sky Survey, Data Release 18", "sdss"], "2mrs": ["The 2MASS Redshift Survey", "twomrs"],
  gama: ["The GAMA survey", "gama"], "6df": ["The 6dF Galaxy Survey", "sixdf"], "2df": ["The 2dF Galaxy Redshift Survey", "twodf"],
  milliquas: ["The Million Quasars catalogue", "milliquas"], quaia: ["Quaia, from Gaia and unWISE", "quaia"], hizoa: ["HIZOA, a search by radio behind the Milky Way", "hizoa"],
};
function surveyLine(ly: number, who: Who): Cited {
  const [name, ...refs] = SURVEYS[who.by] ?? ["A survey of galaxies"];
  const off = who.off === null ? ". It may be a quarter off, or more" : who.off >= 0.03 ? `. It may be ${Math.round(100 * who.off)}% off` : "";
  return line("How far away", lightYears(ly), `${name}, ${STRETCHED}${off}`, ...refs);
}
/** How bright it is, and how that becomes a number of Suns. */
const lightLine = (g: GalaxyFacts): Cited[] => (g.guessed.brightness ? [] : [line("True brightness", `about ${sunsOf(g.mag)} Suns: absolute magnitude ${g.mag.toFixed(1).replace("-", "−")} in red light`, "Worked out by us from its brightness in our sky and its distance. The Sun's own from Willmer 2018", "sunLight")]);
const thenLine = (ly: number): Cited[] => { const then = earthThen(ly); return then === null ? [] : [line("The Earth at that time", `its light took about ${about(lightTook(ly))} years`, then.by, then.ref)]; };
/** The layer of galaxies, which says which of them came from another list. */
let asked: Promise<DeepLayer | undefined> | null = null;
const galaxies = (): Promise<DeepLayer | undefined> => (asked ??= loadDeepSky(fetchSource(DEEP_BASE)).then((d) => d.index.layers.get("galaxies")).catch((e: unknown) => { asked = null; throw e; }));

/** Clusters, galaxies and the landmarks among them. */
function deepLines(t: Target & { kind: "deep" | "mark" }, w: World, layer: DeepLayer | undefined): Cited[] {
  const u = w.universe;
  const { ly } = numbersOf(t, w);
  const mark = t.kind === "mark" ? w.space.index.landmarks[t.index] : null;
  const cluster = deepRow(t, w);
  const hole = u.hole(t);
  const holeLine = hole === null ? [] : [line("The black hole in its middle", `${hole.source === null ? "perhaps" : "about"} ${about(hole.suns)} Suns`, hole.source ?? "Our own guess from the size of the galaxy, which could be ten times out", ...heartRefs(w, t, hole.source))];
  const hot = hole === null ? null : discHeat(hole);
  if (hot !== null) holeLine.push(line("The hottest ring of its disc", `perhaps ${about(hot - 273.15)} °C`, "Worked out by us from the weight, by the law of a thin disc (Shakura & Sunyaev 1973), for a hole that eats 5% of the most it could, as is usual for quasars (Kelly and others 2010)", "thinDisc", "quasarMeals"));
  if (cluster !== null && cluster.layer !== "galaxies") {
    const ball = cluster.layer === "globulars";
    const n = u.clusterNumbers(cluster.layer, cluster.index);
    const [by, ref] = ball ? ["Baumgardt & Hilker 2018, and their database of 2023", "globularMasses" as const] : ["Hunt & Reffert 2024", "clusterMasses" as const];
    return [
      line("How far away", lightYears(ly), ball ? "Baumgardt & Vasiliev 2021" : "Hunt & Reffert 2023, from Gaia DR3", ball ? "globulars" : "clusters"),
      ...(n.half > 0 ? [line("Half its stars lie within", lightYears(n.half), by, ref)] : []),
      ...(n.suns > 0 ? [line("Weight", `about ${about(n.suns)} Suns`, by, ref)] : []),
      ...(n.age > 0 ? [line("Age", `about ${about(10 ** n.age)} years`, n.ageBy, ...(n.ageBy === by ? [ref] : refsFor(n.ageBy)))] : []),
      ...(n.core > 0 ? [line("Its core reaches out to", lightYears(n.core), by, ref), line("How its stars are spread", "crowded in the core, and ending where the Milky Way pulls them away", "King 1962. The edge is worked out by us from the two widths", "kingLaw")] : []),
      ...(n.flat > 0 ? [line("Shape on our sky", `${Math.round(100 * n.flat)}% shorter one way than the other`, "Cruz Reyes & Anderson 2024; White & Shawl 1987", ...refsFor("Cruz Reyes"))] : []),
      ...(n.blue !== null ? [line("Stars that burn helium", n.blue > 0.4 ? "most are blue" : n.blue < -0.4 ? "most are orange" : "some are blue and some orange", `Counted: blue minus red over all is ${n.blue} (Harris 1996, edition of 2003, or Torelli and others 2019)`, "clusterBlue"), line("How many we draw of them", "about 1.5 for each brighter giant", "Salaris and others 2004, who find 0.7 to 2.7. Their heat after For & Sneden 2010; how blue the blue ones are is our guess", "heliumCount", "heliumHeat")] : []),
    ];
  }
  const list = mark?.source ?? broughtBy(layer, t.index) ?? "Cosmicflows-4";
  const far = line("How far away", lightYears(ly), list, ...refsFor(list));
  if (t.kind === "mark") return [far, ...(u.galaxyRow(t.index) === null ? [] : thenLine(ly)), ...holeLine];
  const [radius, type] = [u.galaxyRadius(t.index), u.galaxyType(t.index)];
  if (type === 6) return [
    far,
    ...(radius === null ? [] : [line("Width", lightYears(2 * radius), `${list}. Twice the radius that holds half its light`, ...refsFor(list))]),
    line("Type", "dwarf, round and faint", list, ...refsFor(list)),
  ];
  return [
    far, ...thenLine(ly),
    ...shapeLines(radius, type, u.faceOf(t)),
    ...holeLine,
  ];
}
/** Width, type and what the photograph shows of a galaxy, each with who said so. */
function shapeLines(radius: number | null, type: number, face: Face): Cited[] {
  const program = "Judged from its photograph by the program Zoobot";
  const said = (q: Question, what: string): Cited[] => {
    const a = face[q];
    return a === undefined ? [] : [line(what, QUESTIONS[q][a.answer - 1], a.sure === undefined ? `${program}, which expects more than half of people to agree` : `${program}, which expects ${a.sure} of 100 people to agree`, "zoobot")];
  };
  const atlas = ["The Siena Galaxy Atlas", "siena"] as const;
  const by: readonly [string, RefId] = face.kindBy === "program" ? [program, "zoobot"] as const : face.kindBy === "atlas" ? atlas : ["HyperLEDA, or the RC3 catalogue (de Vaucouleurs and others 1991) where that has none", "leda"] as const;
  const [list, ref] = face.widthBy === "atlas" ? atlas : ["HyperLEDA", "leda"] as const;
  return [
    ...(radius === null ? [] : [line("Width of its bright disc", lightYears(2 * radius), `${list}'s width on the sky, at the distance our map has for it`, ref)]),
    ...(type === 0 ? [] : [line("Type", GALAXIES[type] ?? "", by[0], by[1])]),
    ...said("arms", "Arms"), ...said("bar", "Bar"), ...said("merging", "Pulled out of shape"),
  ];
}
/** A planet's numbers, and what each rests on: the width, the weight, the year. */
function planetLines(p: Planet, width: string, weight: string, year: string): Cited[] {
  const seen = SEEN[p.name];
  const byRule = ". Not measured: a rule of the archive gives it";
  const row = (what: string, x: number | null, unit: string, from: string, more = ""): Cited[] => (x === null ? [] : [line(what, `${about(x, 3)} ${unit}`, from + more, ...refsFor(from))]);
  return [
    ...row("Width", p.radiusEarth, "times the Earth's", width, p.widthByRule ? byRule : p.atMost ? ". The most it can be" : ""),
    ...row("Weight", p.massEarth, "times the Earth's", weight, p.weightByRule ? byRule : p.atLeast ? ". The least it can weigh: its star's wobble tells no more" : ""),
    ...row("Its year", p.periodD, "days", year),
    ...row(p.warmSeen ? "Warmth of its glow" : "Warmth without air", p.kelvin, "K", p.warmSeen ? weight : "Its star's light"),
    ...(seen === undefined ? [] : [line("What telescopes saw of its face", "drawn to fit", seen.by.map((id) => `${REFS[id].authors} ${REFS[id].year}`).join("; "), ...seen.by)]),
    line("Found by", `${p.method}${p.year === null ? "" : `, ${p.year}`}`, `NASA Exoplanet Archive${p.doubt ? ". A published paper questions this planet" : ""}`, "exoplanets"),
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
  const first = entry?.foundIn === undefined ? null : paperAt(entry.foundIn);
  const mag = entry?.mag ?? (t.kind === "mark" || t.kind === "deep" ? SHINES[w.universe.nameOf(t)] ?? null : null);
  return [
    ...(mag === null ? [] : [line("How bright it looks", `magnitude ${mag.toFixed(1)}, all its light together`, "OpenNGC", "ngc")]),
    ...(entry === null || (entry.by ?? entry.year) === null ? [] : [first === null
      ? line("Who found it", [entry.by, entry.year].filter((x) => x !== null).join(", "), entry.article?.item ? `Wikidata, item ${entry.article.item}` : "Wikidata")
      : line("Who first wrote about it", `${entry.by}, about ${entry.year}`, `${REFS[first].authors} ${REFS[first].year}`, first)]),
  ];
}
