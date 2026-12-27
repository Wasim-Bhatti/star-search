// Study tier: SUPPORTING
//
// Where the numbers come from, as references somebody can put in a paper: the papers and
// catalogues behind the map, which of them stands behind which number, and how to write them down.
//
// Approach and trade-offs:
//   The data files name a source in a few words ("Hipparcos (van Leeuwen 2007)"). Here each such
//   name leads to the full reference once, so a card, the science panel and a copied list can
//   never cite the same paper differently. A name nobody has matched gives no reference at all,
//   and a test fails if the shipped files hold one: a missing citation should be noticed by us
//   and not by a reader. The references are in public/data/guide/papers.json. Titles, first authors, years and page numbers of everything with a DOI
//   were read from Crossref's or arXiv's own records on 25 December 2026, not typed from memory.
//   What has no DOI is named as its keeper asks (VizieR, AAVSO, ESA, JPL; see docs/data).
import type papers from "../../../public/data/guide/papers.json";
import { DataError, type Source } from "../data";

export type Ref = {
  readonly authors: string;
  readonly year: number;
  readonly title: string;
  /** "Astronomy & Astrophysics 674, A1", or who publishes it. */
  readonly where: string;
  readonly doi?: string;
  readonly url?: string;
};
export type RefId = keyof typeof papers.papers;
/** Every paper by its short name. They are data and not code, so they come in a file of their own: `loadRefs` fills this once, before the guide shows. */
export const REFS = {} as { readonly [id in RefId]: Ref };
export async function loadRefs(source: Source): Promise<void> {
  const json = await source.json("papers.json", 4e5);
  const list = (json as { format?: unknown; papers?: unknown } | null)?.format === "star-search-papers" ? (json as { papers: unknown }).papers : null;
  if (typeof list !== "object" || list === null) throw new DataError("papers.json", "format", "not a list of papers");
  Object.assign(REFS, list);
}

/** Which references stand behind a source as the data files name it. The first rule that fits holds. */
const NAMED: readonly (readonly [RegExp, readonly RefId[]])[] = [
  [/^10 parsec census|census/, ["census"]],
  [/^Fifth Catalogue/, ["cns5"]],
  [/^Gaia DR3 GSP-Phot/, ["gaia3", "gspphot"]],
  [/^Gaia DR3 FLAME/, ["gaia3", "apsis"]],
  [/^Gaia DR3|^G$|Gaia G/, ["gaia3"]],
  [/Gaia DR4/, ["gaia4"]],
  [/^Hipparcos/, ["hipparcos"]],
  [/\(JMDC\b/, ["jmdc"]],
  [/\(JSDC\b/, ["jsdc"]],
  [/^TIC\b/, ["tic"]],
  [/Ballesteros/, ["blackbody"]],
  [/PASTEL/, ["starPapers"]],
  [/^Derived from width and temperature/, ["starPapers"]], // our own sum, on the heat they published
  [/^Woodruff/, ["mira"]], // single stars, as starheat.py names their papers
  [/^Ohnaka et al. 2019/, ["rDoradus"]],
  [/^Simon-Diaz/, ["trapezium"]],
  [/^Hummel/, ["alnitak"]],
  [/^North/, ["gammaVelorum"]],
  [/^Tkachenko/, ["spica"]],
  [/^Ohnaka et al. 2013/, ["antares"]],
  [/^de Almeida/, ["pCygni"]],
  [/^von Braun/, ["gliese876"]],
  [/^Levenhagen/, ["achernar"]],
  [/^Bond et al. 2017/, ["siriusB"]], // white dwarfs, as doubles.py names their papers
  [/^Bond et al. 2015/, ["procyonB"]],
  [/^NASA/, ["exoplanets"]],
  [/^Berger and others 2020/, ["keplerSizes"]], // planets of far stars, as systems.json names its sources
  [/^Bonomo/, ["giants"]],
  [/^Rowe/, ["keplerMany"]],
  [/^Morton/, ["keplerSure"]],
  [/^Tully and others 2019/, ["localVoid"]], // the voids, as voids.json names its sources
  [/^Kirshner/, ["bootes"]],
  [/^Kopylov/, ["giantVoid"]],
  [/^Pustilnik/, ["nearVoids"]],
  [/^Douglass/, ["farVoids"]],
  [/^Shen et al/, ["hiiDistances"]], // the nebulae, as nebulae.json names its sources
  [/^Its hottest star in Shen/, ["hiiDistances", "hotStars", "dwarfs"]],
  [/^Anderson et al. 2014/, ["hiiSizes"]],
  [/^Sharpless/, ["sharpless"]],
  [/^Rodgers/, ["rcw"]],
  [/^Zucker/, ["cloudDust"]],
  [/^Mendez-Delgado/, ["hiiGaia"]],
  [/^Frew et al/, ["frew"]],
  [/^Vickers/, ["vickers"]],
  [/^Corradi/, ["twinJet"]],
  [/^Ueta/, ["egg"]],
  [/^Choi/, ["calabash"]],
  [/^Smith 2006/, ["homunculus"]],
  [/^Marchenko/, ["wr124"]],
  [/^Goeppl/, ["carinaClusters"]],
  [/^Vargas Alvarez/, ["westerlund2"]],
  [/^Measured by us on the photograph/, ["skyPictures"]],
  [/^Ranasinghe/, ["remnantDistances"]],
  [/^Green 2025|in the name Green 2025 lists/, ["remnants"]],
  [/^Lin et al/, ["crab"]],
  [/^Fesen et al. 2006/, ["casA"]],
  [/^Fesen et al. 2018/, ["veil"]],
  [/Chornay & Walton/, ["shells"]],
  [/^Baron et al/, ["algol", "algolHeat"]],
  [/^Monnier et al. 2007/, ["spunAltair"]], // the stars that bulge, as models/spun.ts names its sources
  [/^Monnier et al. 2012/, ["spunVega"]],
  [/^Zhao et al. 2009/, ["spunCepheus"]],
  [/^Che et al. 2011/, ["spunRegulus"]],
  [/^Domiciano de Souza et al. 2014/, ["spunAchernar"]],
  [/^Domiciano de Souza et al. 2018/, ["sargas"]],
  [/^Touhami et al/, ["beDiscs"]], // discs of gas round hot stars, as models/gasdisc.ts names its sources
  [/^Meilland et al/, ["dschubba"]],
  [/^Rocha et al/, ["feeders"]], // the black holes that feed, as feeding.json names its sources
  [/^Miller-Jones/, ["cygnus"]],
  [/Nagarajan/, ["holesPlaced"]],
  [/^Orosz et al. 2007/, ["m33x7orbit"]],
  [/^Ramachandran/, ["m33x7"]],
  [/^The distance of its galaxy/, ["flows"]],
  [/^Orosz et al. 2009/, ["lmcx1"]],
  [/^Orosz et al. 2014/, ["lmcx3"]],
  [/^Mata Sanchez/, ["maxi"]],
  [/^From its type in Corral-Santana/, ["corral", "dwarfs"]],
  [/Eggleton/, ["feeders", "lobes"]],
  [/Mamajek/, ["dwarfs"]],
  [/Bright Star/, ["bright"]],
  [/\(VSX\)/, ["vsx"]],
  [/^Star Search$/, ["tess"]], // our own measurement, on light that TESS collected
  [/^Hunt/, ["clusters"]],
  [/^Dias/, ["clusterAges"]],
  [/^Cantat/, ["clusterAgesToo"]],
  [/^Itrich/, ["trumpler14"]],
  [/^Brogaard/, ["ngc6791"]],
  [/^Cruz Reyes/, ["globularShapes", "globularShapesNew", "globularShapesOld"]],
  [/^Baumgardt/, ["globulars"]],
  [/^Cosmicflows/, ["flows"]],
  [/^Drlica-Wagner/, ["satellites", "localGroup"]], // the small galaxies near us come from both lists
  [/^HECATE/, ["hecate", "phangsDistances"]],
  [/^GRAVITY/, ["heart"]],
  [/^Naidu/, ["farthest"]],
  [/^Gillessen/, ["heartStars"]],
];
export const refsFor = (label: string): readonly RefId[] => NAMED.find(([rule]) => rule.test(label))?.[1] ?? [];

/** How a star's heat, width or light is known, by the label of its source: from the star's own light in a
 * paper or by joined telescopes, by a sum from such numbers, or by what others of its type are like. */
export const howKnown = (label: string | null): "measured" | "worked out" | "guessed" =>
  label === null || label === "" || label === "unknown" || /^estimate/.test(label) ? "guessed" : /^Published papers|^Measured|et al\. \d{4}$|& \w+ \d{4}$/.test(label) ? "measured" : "worked out";

/** One line of the card's list of sources. */
export type Cited = { readonly what: string; readonly value: string; readonly from: string; readonly refs: readonly RefId[] };
/** Each reference once, in the order the lines need them. */
export const listOf = (lines: readonly Cited[]): RefId[] => [...new Set(lines.flatMap((l) => l.refs))];

/** The paper behind a link that a data file gives. Null where we have none, so a page can still show the link's own name. */
export const paperAt = (url: string): RefId | null => (Object.keys(REFS) as RefId[]).find((id) => REFS[id].url === url) ?? null;
export const linkOf = (r: Ref): string => (r.doi !== undefined ? `https://doi.org/${r.doi}` : (r.url ?? ""));
export const written = (r: Ref): string => `${r.authors} (${r.year}). ${r.title}. ${r.where}. ${linkOf(r)}`;

const BRACES: Readonly<Record<string, string>> = { "&": "\\&", "%": "\\%", _: "\\_", "#": "\\#", $: "\\$" };
const tex = (s: string): string => s.replace(/[&%_#$]/g, (c) => BRACES[c]);
/** A BibTeX entry. The key is the family name and the year, as most people write them. */
export function bibtex(id: RefId): string {
  const r: Ref = REFS[id];
  const people = r.authors.replace(/, et al\.$/, " and others");
  const key = `${r.authors.split(/[ ,]/)[0].normalize("NFD").replace(/[^A-Za-z]/g, "")}${r.year}${id}`;
  const m = /^(.*?) (\d+), (\S+)$/.exec(r.where);
  const fields = [
    ["author", m === null || /Collaboration|NASA/.test(people) ? `{${people.replace(" and others", ", et al.")}}` : people.replace(/, & /g, " and ")],
    ["title", `{${r.title}}`],
    ["year", String(r.year)],
    ...(m === null ? [["howpublished", r.where]] : [["journal", m[1]], ["volume", m[2]], ["pages", m[3]]]),
    ...(r.doi !== undefined ? [["doi", r.doi]] : [["url", r.url ?? ""]]),
  ];
  return `@${m === null ? "misc" : "article"}{${key},\n${fields.map(([k, v]) => `  ${k} = {${k === "doi" || k === "url" ? v : tex(v)}}`).join(",\n")}\n}`;
}

/** Everything a paper needs about one view: the numbers, where each comes from, and how to come back here. */
export function asText(title: string, lines: readonly Cited[], address: string, day: string): string {
  const refs = listOf(lines);
  const nr = (id: RefId): string => `[${refs.indexOf(id) + 1}]`;
  return [
    `${title}, as shown by Star Search on ${day}`, address, "",
    ...lines.map((l) => `${l.what}: ${l.value}. Source: ${l.from}${l.refs.length > 0 ? ` ${l.refs.map(nr).join("")}` : ""}`), "",
    ...refs.map((id) => `${nr(id)} ${written(REFS[id])}`),
  ].join("\n");
}
