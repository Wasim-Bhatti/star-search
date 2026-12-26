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
//   and not by a reader. Titles, first authors, years and page numbers of everything with a DOI
//   were read from Crossref's or arXiv's own records on 25 December 2026, not typed from memory.
//   What has no DOI is named as its keeper asks (VizieR, AAVSO, ESA, JPL; see docs/data).
export type Ref = {
  readonly authors: string;
  readonly year: number;
  readonly title: string;
  /** "Astronomy & Astrophysics 674, A1", or who publishes it. */
  readonly where: string;
  readonly doi?: string;
  readonly url?: string;
};
export const REFS = {
  gaia3: { authors: "Gaia Collaboration, Vallenari, A., et al.", year: 2023, title: "Gaia Data Release 3: Summary of the content and survey properties", where: "Astronomy & Astrophysics 674, A1", doi: "10.1051/0004-6361/202243940" },
  gspphot: { authors: "Andrae, R., et al.", year: 2023, title: "Gaia Data Release 3: Analysis of the Gaia BP/RP spectra using the General Stellar Parameterizer from Photometry", where: "Astronomy & Astrophysics 674, A27", doi: "10.1051/0004-6361/202243462" },
  apsis: { authors: "Fouesneau, M., et al.", year: 2023, title: "Gaia Data Release 3: Apsis. II. Stellar parameters", where: "Astronomy & Astrophysics 674, A28", doi: "10.1051/0004-6361/202243919" },
  gaia4: { authors: "Gaia Collaboration", year: 2026, title: "Gaia Data Release 4", where: "ESA, table gaiadr4.bh_two_body_orbit", url: "https://www.cosmos.esa.int/web/gaia/dr4" },
  hipparcos: { authors: "van Leeuwen, F.", year: 2007, title: "Validation of the new Hipparcos reduction", where: "Astronomy & Astrophysics 474, 653", doi: "10.1051/0004-6361:20078357" },
  cns5: { authors: "Golovin, A., et al.", year: 2023, title: "The Fifth Catalogue of Nearby Stars (CNS5)", where: "Astronomy & Astrophysics 670, A19", doi: "10.1051/0004-6361/202244250" },
  census: { authors: "Reylé, C., et al.", year: 2021, title: "The 10 parsec sample in the Gaia era", where: "Astronomy & Astrophysics 650, A201", doi: "10.1051/0004-6361/202140985" },
  tic: { authors: "Stassun, K. G., et al.", year: 2019, title: "The Revised TESS Input Catalog and Candidate Target List", where: "The Astronomical Journal 158, 138", doi: "10.3847/1538-3881/ab3467" },
  dwarfs: { authors: "Pecaut, M. J., & Mamajek, E. E.", year: 2013, title: "Intrinsic colors, temperatures, and bolometric corrections of pre-main-sequence stars", where: "The Astrophysical Journal Supplement Series 208, 9", doi: "10.1088/0067-0049/208/1/9" },
  blackbody: { authors: "Ballesteros, F. J.", year: 2012, title: "New insights into black bodies", where: "EPL (Europhysics Letters) 97, 34008", doi: "10.1209/0295-5075/97/34008" },
  jmdc: { authors: "Duvert, G.", year: 2016, title: "JMDC: JMMC Measured Stellar Diameters Catalogue", where: "VizieR catalogue II/345", url: "https://cdsarc.cds.unistra.fr/viz-bin/cat/II/345" },
  jsdc: { authors: "Bourgés, L., et al.", year: 2017, title: "JMMC Stellar Diameters Catalogue, JSDC version 2", where: "VizieR catalogue II/346", url: "https://cdsarc.cds.unistra.fr/viz-bin/cat/II/346" },
  bright: { authors: "Hoffleit, D., & Warren, W. H., Jr.", year: 1991, title: "The Bright Star Catalogue, 5th revised edition", where: "VizieR catalogue V/50", url: "https://cdsarc.cds.unistra.fr/viz-bin/cat/V/50" },
  vsx: { authors: "Watson, C. L., Henden, A. A., & Price, A.", year: 2006, title: "The International Variable Star Index (VSX)", where: "Society for Astronomical Sciences Annual Symposium 25, 47", url: "https://www.aavso.org/vsx/" },
  tess: { authors: "Ricker, G. R., et al.", year: 2014, title: "Transiting Exoplanet Survey Satellite", where: "Journal of Astronomical Telescopes, Instruments, and Systems 1, 014003", doi: "10.1117/1.JATIS.1.1.014003" },
  exoplanets: { authors: "Akeson, R. L., et al.", year: 2013, title: "The NASA Exoplanet Archive: Data and Tools for Exoplanet Research", where: "Publications of the Astronomical Society of the Pacific 125, 989", doi: "10.1086/672273" },
  flows: { authors: "Tully, R. B., et al.", year: 2023, title: "Cosmicflows-4", where: "The Astrophysical Journal 944, 94", doi: "10.3847/1538-4357/ac94d8" },
  satellites: { authors: "Drlica-Wagner, A., et al.", year: 2020, title: "Milky Way Satellite Census. I. The Observational Selection Function for Milky Way Satellites in DES Y3 and Pan-STARRS DR1", where: "The Astrophysical Journal 893, 47", doi: "10.3847/1538-4357/ab7eb9" },
  localGroup: { authors: "McConnachie, A. W.", year: 2012, title: "The Observed Properties of Dwarf Galaxies in and around the Local Group", where: "The Astronomical Journal 144, 4", doi: "10.1088/0004-6256/144/1/4" },
  hiiDistances: { authors: "Shen, X. J., et al.", year: 2025, title: "Parallax-based distances to Galactic H II regions: Nearby spiral structure", where: "Astronomy & Astrophysics 696, A67", doi: "10.1051/0004-6361/202452712" },
  hiiSizes: { authors: "Anderson, L. D., et al.", year: 2014, title: "The WISE Catalog of Galactic H II Regions", where: "The Astrophysical Journal Supplement Series 212, 1", doi: "10.1088/0067-0049/212/1/1" },
  sharpless: { authors: "Sharpless, S.", year: 1959, title: "A Catalogue of H II Regions", where: "The Astrophysical Journal Supplement Series 4, 257", doi: "10.1086/190049" },
  rcw: { authors: "Rodgers, A. W., Campbell, C. T., & Whiteoak, J. B.", year: 1960, title: "A catalogue of Hα-emission regions in the southern Milky Way", where: "Monthly Notices of the Royal Astronomical Society 121, 103", url: "https://ui.adsabs.harvard.edu/abs/1960MNRAS.121..103R/abstract" },
  cloudDust: { authors: "Zucker, C., et al.", year: 2020, title: "A compendium of distances to molecular clouds in the Star Formation Handbook", where: "Astronomy & Astrophysics 633, A51", doi: "10.1051/0004-6361/201936145" },
  hiiGaia: { authors: "Méndez-Delgado, J. E., et al.", year: 2022, title: "Gradients of chemical abundances in the Milky Way from H II regions: distances derived from Gaia EDR3 parallaxes and temperature inhomogeneities", where: "Monthly Notices of the Royal Astronomical Society 510, 4436", doi: "10.1093/mnras/stab3782" },
  hotStars: { authors: "Martins, F., Schaerer, D., & Hillier, D. J.", year: 2005, title: "A new calibration of stellar parameters of Galactic O stars", where: "Astronomy & Astrophysics 436, 1049", doi: "10.1051/0004-6361:20042386" },
  remnantDistances: { authors: "Ranasinghe, S., & Leahy, D.", year: 2022, title: "Distances, Radial Distribution and Total Number of Galactic Supernova Remnants", where: "The Astrophysical Journal 940, 63", url: "https://arxiv.org/abs/2209.04570" },
  remnants: { authors: "Green, D. A.", year: 2025, title: "An updated catalogue of 310 Galactic supernova remnants and their statistical properties", where: "Journal of Astrophysics and Astronomy 46, 14", doi: "10.1007/s12036-024-10038-4" },
  crab: { authors: "Lin, R., et al.", year: 2023, title: "The Radio Parallax of the Crab Pulsar: A First VLBI Measurement Calibrated with Giant Pulses", where: "The Astrophysical Journal 952, 161", doi: "10.3847/1538-4357/acdc98" },
  casA: { authors: "Fesen, R. A., et al.", year: 2006, title: "The expansion asymmetry and age of the Cassiopeia A supernova remnant", where: "The Astrophysical Journal 645, 283", url: "https://arxiv.org/abs/astro-ph/0603371" },
  veil: { authors: "Fesen, R. A., et al.", year: 2018, title: "The Cygnus Loop's distance, properties, and environment driven morphology", where: "Monthly Notices of the Royal Astronomical Society 481, 1786", url: "https://arxiv.org/abs/1809.01713" },
  shells: { authors: "Chornay, N., & Walton, N. A.", year: 2021, title: "One star, two star, red star, blue star: an updated planetary nebula central star distance catalogue from Gaia EDR3", where: "Astronomy & Astrophysics 656, A110", doi: "10.1051/0004-6361/202142008" },
  algol: { authors: "Baron, F., et al.", year: 2012, title: "Imaging the Algol triple system in the H band with the CHARA interferometer", where: "The Astrophysical Journal 752, 20", doi: "10.1088/0004-637X/752/1/20" },
  algolHeat: { authors: "Kolbas, V., et al.", year: 2015, title: "Spectroscopically resolving the Algol triple system", where: "Monthly Notices of the Royal Astronomical Society 451, 4150", doi: "10.1093/mnras/stv1261" },
  feeders: { authors: "Rocha, L. S., et al.", year: 2026, title: "The Galactic Black Hole Mass Distribution", where: "The Astrophysical Journal Supplement Series 287, 20", doi: "10.3847/1538-4365/aea6ab" },
  cygnus: { authors: "Miller-Jones, J. C. A., et al.", year: 2021, title: "Cygnus X-1 contains a 21–solar mass black hole—Implications for massive star winds", where: "Science 371, 1046", doi: "10.1126/science.abb3363" },
  holesPlaced: { authors: "Nagarajan, P., & El-Badry, K.", year: 2024, title: "Mixed origins: strong natal kicks for some black holes and none for others", where: "arXiv:2411.16847", url: "https://arxiv.org/abs/2411.16847" },
  lmcx1: { authors: "Orosz, J. A., et al.", year: 2009, title: "A New Dynamical Model for the Black Hole Binary LMC X-1", where: "The Astrophysical Journal 697, 573", doi: "10.1088/0004-637X/697/1/573" },
  lmcx3: { authors: "Orosz, J. A., et al.", year: 2014, title: "The Mass of the Black Hole in LMC X-3", where: "The Astrophysical Journal 794, 154", doi: "10.1088/0004-637X/794/2/154" },
  maxi: { authors: "Mata Sánchez, D., et al.", year: 2021, title: "Dynamical confirmation of a stellar mass black hole in the transient X-ray dipping binary MAXI J1305-704", where: "Monthly Notices of the Royal Astronomical Society 506, 581", doi: "10.1093/mnras/stab1714" },
  corral: { authors: "Corral-Santana, J. M., et al.", year: 2016, title: "BlackCAT: A catalogue of stellar-mass black holes in X-ray transients", where: "Astronomy & Astrophysics 587, A61", doi: "10.1051/0004-6361/201527130" },
  lobes: { authors: "Eggleton, P. P.", year: 1983, title: "Approximations to the radii of Roche lobes", where: "The Astrophysical Journal 268, 368", doi: "10.1086/160960" },
  redshifts: { authors: "Huchra, J. P., et al.", year: 2012, title: "The 2MASS Redshift Survey: Description and Data Release", where: "The Astrophysical Journal Supplement Series 199, 26", doi: "10.1088/0067-0049/199/2/26" },
  leda: { authors: "Paturel, G., et al.", year: 2003, title: "HYPERLEDA", where: "Astronomy & Astrophysics 412, 45", doi: "10.1051/0004-6361:20031411" },
  clusters: { authors: "Hunt, E. L., & Reffert, S.", year: 2023, title: "Improving the open cluster census: II. An all-sky cluster catalogue with Gaia DR3", where: "Astronomy & Astrophysics 673, A114", doi: "10.1051/0004-6361/202346285" },
  clusterMasses: { authors: "Hunt, E. L., & Reffert, S.", year: 2024, title: "Improving the open cluster census: III", where: "Astronomy & Astrophysics 686, A42", doi: "10.1051/0004-6361/202348662" },
  globulars: { authors: "Baumgardt, H., & Vasiliev, E.", year: 2021, title: "Accurate distances to Galactic globular clusters through a combination of Gaia EDR3, HST and literature data", where: "Monthly Notices of the Royal Astronomical Society 505, 5957", doi: "10.1093/mnras/stab1474" },
  globularMasses: { authors: "Baumgardt, H., & Hilker, M.", year: 2018, title: "A catalogue of masses, structural parameters, and velocity dispersion profiles of 112 Milky Way globular clusters", where: "Monthly Notices of the Royal Astronomical Society 478, 1520", doi: "10.1093/mnras/sty1057" },
  heart: { authors: "GRAVITY Collaboration, Abuter, R., et al.", year: 2022, title: "Mass distribution in the Galactic Center based on interferometric astrometry of multiple stellar orbits", where: "Astronomy & Astrophysics 657, L12", doi: "10.1051/0004-6361/202142465" },
  holes: { authors: "van den Bosch, R. C. E.", year: 2016, title: "Unification of the fundamental plane and Super Massive Black Hole Masses", where: "The Astrophysical Journal 831, 134", doi: "10.3847/0004-637X/831/2/134" },
  farthest: { authors: "Naidu, R. P., et al.", year: 2025, title: "A Cosmic Miracle: A Remarkably Luminous Galaxy at z = 14.44 Confirmed with JWST", where: "arXiv 2505.11263", url: "https://arxiv.org/abs/2505.11263" },
  poles: { authors: "Archinal, B. A., et al.", year: 2018, title: "Report of the IAU Working Group on Cartographic Coordinates and Rotational Elements: 2015", where: "Celestial Mechanics and Dynamical Astronomy 130, 22", doi: "10.1007/s10569-017-9805-5" },
  orbits: { authors: "NASA Jet Propulsion Laboratory", year: 2026, title: "Horizons System: positions of the planets and moons", where: "Solar System Dynamics group", url: "https://ssd.jpl.nasa.gov/horizons/" },
  field: { authors: "Rafelski, M., et al.", year: 2015, title: "UVUDF: Ultraviolet Through Near-infrared Catalog and Photometric Redshifts of Galaxies in the Hubble Ultra Deep Field", where: "The Astronomical Journal 150, 31", doi: "10.1088/0004-6256/150/1/31" },
  hudf: { authors: "Beckwith, S. V. W., et al.", year: 2006, title: "The Hubble Ultra Deep Field", where: "The Astronomical Journal 132, 1729", doi: "10.1086/507302" },
  ngc: { authors: "Verga, M.", year: 2026, title: "OpenNGC: a licence-friendly NGC/IC objects database (CC BY-SA 4.0)", where: "github.com/mattiaverga/OpenNGC", url: "https://github.com/mattiaverga/OpenNGC" },
  borders: { authors: "Roman, N. G.", year: 1987, title: "Identification of a constellation from a position", where: "Publications of the Astronomical Society of the Pacific 99, 695", doi: "10.1086/132034" },
  localVoid: { authors: "Tully, R. B., et al.", year: 2019, title: "Cosmicflows-3: Cosmography of the Local Void", where: "The Astrophysical Journal 880, 24", doi: "10.3847/1538-4357/ab2597" },
  bootes: { authors: "Kirshner, R. P., et al.", year: 1987, title: "A survey of the Bootes void", where: "The Astrophysical Journal 314, 493", doi: "10.1086/165080" },
  giantVoid: { authors: "Kopylov, A. I., & Kopylova, F. G.", year: 2002, title: "Search for streaming motion of galaxy clusters around the Giant Void", where: "Astronomy & Astrophysics 382, 389", doi: "10.1051/0004-6361:20011500" },
  nearVoids: { authors: "Pustilnik, S. A., et al.", year: 2019, title: "Void galaxies in the nearby Universe – I. Sample description", where: "Monthly Notices of the Royal Astronomical Society 482, 4329", doi: "10.1093/mnras/sty2947" },
  farVoids: { authors: "Douglass, K. A., et al.", year: 2023, title: "Updated Void Catalogs of the SDSS DR7 Main Sample", where: "The Astrophysical Journal Supplement Series 265, 7", doi: "10.3847/1538-4365/acabcf" },
  keplerSizes: { authors: "Berger, T. A., et al.", year: 2020, title: "The Gaia–Kepler Stellar Properties Catalog. II. Planet Radius Demographics as a Function of Stellar Mass and Age", where: "The Astronomical Journal 160, 108", doi: "10.3847/1538-3881/aba18a" },
  giants: { authors: "Bonomo, A. S., et al.", year: 2017, title: "The GAPS Programme with HARPS-N at TNG. XIV. Investigating giant planet migration history via improved eccentricity and mass determination for 231 transiting planets", where: "Astronomy & Astrophysics 602, A107", doi: "10.1051/0004-6361/201629882" },
  keplerMany: { authors: "Rowe, J. F., et al.", year: 2014, title: "Validation of Kepler's Multiple Planet Candidates. III. Light Curve Analysis and Announcement of Hundreds of New Multi-planet Systems", where: "The Astrophysical Journal 784, 45", doi: "10.1088/0004-637X/784/1/45" },
  keplerSure: { authors: "Morton, T. D., et al.", year: 2016, title: "False Positive Probabilities for all Kepler Objects of Interest: 1284 Newly Validated Planets and 428 Likely False Positives", where: "The Astrophysical Journal 822, 86", doi: "10.3847/0004-637X/822/2/86" },
} as const satisfies Record<string, Ref>;
export type RefId = keyof typeof REFS;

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
  [/^Ranasinghe/, ["remnantDistances"]],
  [/^Green 2025|in the name Green 2025 lists/, ["remnants"]],
  [/^Lin et al/, ["crab"]],
  [/^Fesen et al. 2006/, ["casA"]],
  [/^Fesen et al. 2018/, ["veil"]],
  [/Chornay & Walton/, ["shells"]],
  [/^Baron et al/, ["algol", "algolHeat"]],
  [/^Rocha et al/, ["feeders"]], // the black holes that feed, as feeding.json names its sources
  [/^Miller-Jones/, ["cygnus"]],
  [/Nagarajan/, ["holesPlaced"]],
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
  [/^Baumgardt/, ["globulars"]],
  [/^Cosmicflows/, ["flows"]],
  [/^Drlica-Wagner/, ["satellites", "localGroup"]], // the small galaxies near us come from both lists
  [/^GRAVITY/, ["heart"]],
  [/^Naidu/, ["farthest"]],
];
export const refsFor = (label: string): readonly RefId[] => NAMED.find(([rule]) => rule.test(label))?.[1] ?? [];

/** One line of the card's list of sources. */
export type Cited = { readonly what: string; readonly value: string; readonly from: string; readonly refs: readonly RefId[] };
/** Each reference once, in the order the lines need them. */
export const listOf = (lines: readonly Cited[]): RefId[] => [...new Set(lines.flatMap((l) => l.refs))];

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
