// Study tier: SUPPORTING
//
// The words on the Explore card: for whatever is being looked at, what it is, a few true
// things worth telling somebody, and how much of the picture is real.
//
// Approach and trade-offs:
//   Every number is worked out from the same figures the science panel shows, by the short
//   formulas here, and never typed in. Comparisons are chosen by size, so nothing is "0.0
//   Suns wide". The last line always says what was measured and what was drawn, because a
//   convincing picture of something nobody has seen is the easiest way for this page to
//   mislead.
import { widthSeen, type Planet } from "../../lib/data";
import type { ImaginedStar, SceneId } from "../../lib/space/engine";
import { formatLy } from "../../lib/render";
import type { Portrait } from "../../lib/space/models/portraits";
import type { RefId } from "../../lib/guide/cite";
import type { GalaxyFacts } from "../../lib/space/galaxies";
import { lightTook, type FieldInfo } from "../../lib/space/field";
import type { FamousQuasar, HoleWeight } from "../../lib/space/quasarstories";
import type { Interior } from "../../lib/space/interiors";
import { NO_FACE, type Face } from "../../lib/space/models/faces";
import { holeRadiusLy } from "../../lib/space/models/recipe";
import type { Feeds, Sleeper } from "../../lib/space/models/measured";
import type { GasDisc } from "../../lib/space/models/gasdisc";
import { bulge, type Spun } from "../../lib/space/models/spun";
import { LY_PER_AU } from "../../lib/space/planets";
import { impression } from "../../lib/space/models/otherworlds";
import { KM_PER_LY, type Body, widthOf } from "../../lib/space/worlds";
import { kindOf, KIND_WORDS, sunsOf as sunsToTheEye, type StarNumbers } from "../../lib/space/starlook";

export type Card = { readonly title: string; readonly what: string; readonly lines: readonly string[]; readonly honest: string };

const about = (x: number, figures = 2): string => {
  const r = Number(x.toPrecision(figures));
  return r >= 1e6 ? formatLy(r) : r.toLocaleString("en-GB", { maximumSignificantDigits: figures });
};
const lightYears = (ly: number): string => `${formatLy(Number(ly.toPrecision(2)))} light years`;

/** When the light we see set out: "in about 1590", or how long ago, for the far past. */
export function lightLeft(ly: number, year: number): string {
  if (ly < 1.5) return "The light you see from it left about a year ago.";
  if (ly < 60) return `The light you see from it left about ${about(ly)} years ago.`;
  const left = Math.round((year - ly) / 10) * 10;
  if (left > 0) return `The light you see from it left in about the year ${left}.`;
  if (left > -3000) return `The light you see from it left in about ${-left} BC.`;
  return `The light you see from it left about ${about(ly)} years ago.`;
}

export function widthWords(radiusSuns: number): string {
  if (radiusSuns < 1e-3) return `It is only about ${about(radiusSuns * 1_391_400)} kilometres wide.`;
  if (radiusSuns < 0.05) return `It is about ${about(radiusSuns * 109.1)} times as wide as the Earth, and as heavy as a star.`;
  if (radiusSuns < 0.8) return `It is about ${Math.round(radiusSuns * 100)}% as wide as the Sun.`;
  if (radiusSuns < 1.25) return "It is about as wide as the Sun.";
  if (radiusSuns < 215) return `It is about ${about(radiusSuns)} times as wide as the Sun.`;
  // The Earth's orbit is 215 solar radii across its half, Mars's 328, Jupiter's 1,120.
  const past = radiusSuns > 1120 ? "Jupiter" : radiusSuns > 328 ? "Mars" : "the Earth";
  return `It is about ${about(radiusSuns)} times as wide as the Sun. In the Sun's place, it would reach past the orbit of ${past}.`;
}

export function lightWords(lightSuns: number): string {
  if (lightSuns > 1.4) return `It gives out about ${about(lightSuns)} times as much light as the Sun.`;
  if (lightSuns > 0.7) return "It gives out about as much light as the Sun.";
  return `The Sun gives out about ${about(1 / lightSuns)} times as much light.`;
}

/** The card of a star whose bulging shape somebody has measured. */
export function spunCard(card: Card, s: Spun): Card {
  const [pole, waist] = s.kelvin.map((k) => about(k - 273.15));
  return {
    ...card,
    lines: [`It spins so fast that it bulges: it is ${bulge(s)}% wider at its waist than from pole to pole. Its poles are about ${pole} °C hot. Its waist is cooler, about ${waist} °C, and darker.`, ...card.lines.filter((l) => !l.startsWith("Its surface"))],
    honest: `Its shape, the heat of its poles and its waist, and the way it leans were measured with telescopes that work as one (${s.by.replace(" et al.", " and others")}). How the heat falls between them is worked out, and we draw the dark waist about twice as strong as it is. The rays around it are drawn.`,
  };
}

/** The card of a hot star whose disc of gas somebody has measured. */
export function discCard(card: Card, d: GasDisc): Card {
  return {
    ...card,
    lines: [`It throws off gas, which circles it as a flat disc. The disc glows red, and it was about ${d.wide < 5 ? about(d.wide) : Math.round(d.wide)} times as wide as the star when astronomers measured it. Such discs can grow, shrink and vanish within years.`, ...card.lines],
    honest: `The width of the disc, its tilt and the way it lies on the sky were measured with telescopes that work as one (${d.by.replace(" et al.", " and others")}). How thick it is, its lanes and the pattern on the star are drawn, and we show its gas brighter than it is. ${card.honest.split(". ")[0]}.`,
  };
}
/** The card of a hot, bright star: light itself blows its gas away. */
export function windyCard(card: Card): Card {
  return { ...card, honest: `${card.honest} The gas that streams away from it is real, but far too thin to see. We show it brighter than it is, and its two arms are drawn by a rule.` };
}

export function starCard(name: string, n: StarNumbers, ly: number, planets: number, rough: boolean, year: number): Card {
  const kind = kindOf(n);
  const [first, ...rest] = KIND_WORDS[kind].split(/(?<=\.) /);
  return {
    title: name,
    what: first,
    lines: [
      ...rest,
      `It is ${rough ? "roughly" : "about"} ${lightYears(ly)} away. ${lightLeft(ly, year)}`,
      widthWords(n.radiusSuns),
      lightWords(n.lightSuns),
      `Its surface is about ${about(n.kelvin - 273.15)} °C.`,
      ...(planets > 0 ? [`We know of ${planets} planet${planets === 1 ? "" : "s"} going round it.`] : []),
    ],
    honest: "Its place, colour, size and brightness come from measurements. The pattern on its surface is drawn to fit those numbers. Telescopes have pictured the surface of only a few stars.",
  };
}

export function planetCard(p: Planet, warmth: number, orbitAu: number, starName: string, called: readonly string[] = [], starKelvin = 0): Card {
  const size = widthOf(p);
  const { words, seen, style } = impression(p, warmth, starKelvin);
  const year = p.periodD === null ? null : p.periodD < 2 ? `${about(p.periodD * 24)} hours` : p.periodD < 700 ? `${about(p.periodD)} days` : `${about(p.periodD / 365.25)} of our years`;
  return {
    title: p.name,
    what: `A planet of ${starName}: ${words}.${p.doubt ? " Not every astronomer is sure that it is there." : ""}`,
    lines: [
      ...called,
      ...(seen === null ? [] : [seen.words]),
      p.radiusEarth === null ? `Nobody has measured its width.${p.massEarth === null ? "" : ` A planet of its weight is usually about ${about(size)} times as wide as the Earth.`}` : `It is ${p.atMost ? "at most " : ""}about ${about(p.radiusEarth)} times as wide as the Earth.${widthSeen(p) || p.atMost ? "" : p.widthByRule ? " Nobody has measured that. It is the usual width for its weight." : " That is worked out from its glow."}`,
      ...(p.massEarth === null || p.weightByRule ? [] : [`It weighs ${p.atLeast ? "at least" : "about"} ${about(p.massEarth)} times as much as the Earth.`]),
      ...(year !== null ? [`Its year lasts about ${year}. It is about ${about(orbitAu)} times as far from its star as we are from the Sun.`] : []),
      // why: a planet seen by its own glow is young and still hot from its birth, so what its star's light alone would do says nothing.
      ...(p.warmSeen ? [`Its own glow shows that it is about ${about(warmth - 273.15)} °C.`] : p.method === "Imaging" ? [] : [`Without any air to warm it, it would be about ${about(warmth - 273.15)} °C.`]),
      ...(p.year !== null ? [`Found in ${Math.round(p.year)}.`] : []),
    ],
    honest: `Artist's impression. ${seen === null ? "Its size and orbit are measured or worked out. Its face is invented, because nobody has a picture of it," : "Its size and orbit are measured or worked out, and its face is made to fit what telescopes found. The rest of its face is invented, because nobody has a picture of it,"} and so are the tilt of its orbit and where it is on it today.${style.rings ? " Nobody has seen rings there." : ""}`,
  };
}

const GALAXY_KINDS = ["a galaxy", "a round (elliptical) galaxy", "a lens-shaped galaxy", "a spiral galaxy", "a barred spiral galaxy", "a galaxy with no clear shape", "a dwarf galaxy: round, very faint and with few stars"] as const;
const ARMS = ["One arm", "Two arms", "Three arms", "Four arms", "More than four arms"] as const;
/** What a galaxy's photograph shows, as the program judged it, in one sentence; null where it was sure of nothing worth saying. */
export function faceWords(f: Face): string | null {
  const bar = f.bar === undefined ? "" : (["no bar", "a weak bar", "a strong bar"] as const)[f.bar.answer - 1];
  const parts = [...(f.arms === undefined ? [] : [ARMS[f.arms.answer - 1]]), ...(bar === "" || (f.arms === undefined && f.bar!.answer === 1) ? [] : [bar])].join(" and ");
  const pulled = f.merging === undefined || f.merging.answer < 3 ? "" : f.merging.answer === 4 ? "it is merging with another galaxy" : "something has pulled it out of shape";
  const said = [parts, pulled].filter((x) => x !== "").join(", and ");
  return said === "" ? null : `${said[0].toUpperCase()}${said.slice(1)}. A computer program judged that from its photograph.`;
}
/** How far a galaxy is, and how long ago the light left it: the same number near us, and fewer years than light years far out. */
function wayBack(ly: number): string {
  const took = lightTook(ly);
  return ly < 3e8
    ? `It is about ${lightYears(ly)} away, so we see it as it was about ${about(took)} years ago.`
    : `It is about ${lightYears(ly)} away today. Its light set out about ${about(took)} years ago, when it was nearer: space has stretched since.`;
}
/** What the Earth was like when light set out that travelled `took` years, from the farthest back to the nearest, each with whom we have it from. */
export const EARTH_THEN: readonly (readonly [from: number, words: string, by: string, ref: RefId])[] = [
  [4.65e9, "When it set out, there was no Earth yet, and no Sun.", "The United States Geological Survey: the Earth is 4.54 billion years old", "earthAge"],
  [4.4e9, "When it set out, the Earth was new, or still being made.", "The United States Geological Survey: the Earth is 4.54 billion years old", "earthAge"],
  [3.75e9, "When it set out, the Earth was young. No sign of life that we have found is as old.", "The Smithsonian: the oldest signs of life lie in rocks about 3.7 billion years old", "earlyLife"],
  [8.5e8, "When it set out, there was life on Earth, but no animals yet.", "The Smithsonian: animals came about 800 million years ago", "earlyLife"],
  [5.8e8, "It set out in the age when the first animals came to be, down in the sea.", "The Smithsonian: between about 800 and 580 million years ago", "earlyLife"],
  [2.5e8, "When it set out, there were animals on Earth, and no dinosaurs yet.", "The Natural History Museum: dinosaurs lived from about 245 to 66 million years ago", "dinosaurs"],
  [6.6e7, "When it set out, dinosaurs lived on Earth.", "The Natural History Museum: dinosaurs lived from about 245 to 66 million years ago", "dinosaurs"],
  [7e6, "When it set out, the big dinosaurs were gone, and there were no people yet.", "The Natural History Museum: dinosaurs lived until 66 million years ago, and people like us for at least 300,000 years", "dinosaurs"],
  [1e6, "When it set out, there were no people like us yet.", "The Natural History Museum: people like us have lived for at least 300,000 years", "firstPeople"],
];
/** Light of this age set out while people like us lived. Between this and the last line above, nobody knows whether they did. */
const PEOPLE = { from: 1e4, to: 3e5 } as const;
export const PEOPLE_THEN = [PEOPLE.from, "When it set out, people like us already lived on Earth.", "The Natural History Museum: people like us have lived for at least 300,000 years", "firstPeople"] as const;
/** The same for something `ly` light years away. Null where there is nothing sure to tell. */
export function earthThen(ly: number): { readonly words: string; readonly by: string; readonly ref: RefId } | null {
  const took = lightTook(ly);
  const [, words, by, ref] = took >= PEOPLE.from && took < PEOPLE.to ? PEOPLE_THEN : EARTH_THEN.find(([from]) => took >= from) ?? [];
  return words === undefined ? null : { words, by: by!, ref: ref! };
}
const thenLine = (ly: number): readonly string[] => { const then = earthThen(ly); return then === null ? [] : [then.words]; };
/** The Sun's absolute magnitude in the same red light in which our files have that of the galaxies (SDSS r, AB; Willmer 2018). */
const SUN_MAG = 4.65;
/** "40 billion": as many Suns give the light of something of this absolute magnitude. */
export function sunsOf(mag: number): string {
  const suns = 10 ** (0.4 * (SUN_MAG - mag));
  return suns < 9.95e11 ? about(suns) : `${Number((suns / 1e12).toPrecision(2)).toLocaleString("en-GB")} trillion`;
}
/** Lists of galaxies by the short names in our files, as one would say them. */
const LISTS: Readonly<Record<string, string>> = { desi: "DESI", sdss: "SDSS", "2mrs": "2MASS", gama: "GAMA", "6df": "6dF", "2df": "2dF", quaia: "Gaia", hizoa: "HIZOA", milliquas: "Milliquas" };

export function galaxyCard(name: string, code: number, radiusLy: number | null, ly: number, face: Face = NO_FACE, own: Portrait | null = null): Card {
  const seen = faceWords(face);
  const kind = GALAXY_KINDS[code] ?? GALAXY_KINDS[0];
  return {
    title: name,
    what: `${kind[0].toUpperCase()}${kind.slice(1)}.`,
    lines: [
      wayBack(ly), ...thenLine(ly),
      radiusLy === null ? "Nobody has measured its size well." : `It is about ${lightYears(radiusLy * 2)} across. The Milky Way's bright disc is about 100,000.`,
      ...(seen === null ? [] : [seen]),
    ],
    honest: `${own !== null
      ? `Its place, size and tilt are measured. ${own.flat
        ? "From our side you see its own photograph. From all other sides you see a model, since nobody has looked at it from there."
        : "Its large shapes come from its own photograph, laid on its true plane, and the finer detail is invented."}${own.survey === null ? "" : ` We painted over the stars of our own galaxy that stand before it. Photograph: ${own.survey.credit}, ${own.survey.licence}.`}`
      : radiusLy === null
        ? "Only its place is measured. The rest is a guess: a common size, and a likely type."
        : code === 0
          ? "Its place, size and tilt are measured. Its type is a guess."
          : code === 6
            ? "Its place, size and type are measured. It is drawn much brighter than your eyes would see it."
          : face.kindBy === "program"
            ? "Its place, size and tilt are measured. A computer program judged its type from a photograph. What you see is a model built from all that."
          : "Its place, size, type and tilt are measured. What you see is a model built from those numbers."}${code === 1 || code === 6 || radiusLy === null || face.nearSide ? "" : " Which edge is nearer to us is not known, so we picked one."}${Object.values(FAR_HOMES).some((h) => h.name === `the ${name}`)
      ? " Its brightest stars are real: Gaia measured them one by one. All other stars and clouds in it are drawn, not observed."
      : " Its single stars are not in our data, so every star and cloud you meet inside it is drawn, not observed."} In wide views galaxies are drawn up to 24 times too big, so that you can see them.`,
  };
}

/** The galaxies whose single stars we have, and how many in 100 of those may be stars of our own galaxy in front (Gaia Collaboration, Jiménez-Arranz and others 2026). */
export const FAR_HOMES = {
  m31: { name: "the Andromeda Galaxy", ours: "up to 15" },
  m33: { name: "the Triangulum Galaxy", ours: "up to 18" },
  lmc: { name: "the Large Magellanic Cloud", ours: "about 2" },
  smc: { name: "the Small Magellanic Cloud", ours: "about 2" },
} as const;
export type FarStory = { readonly name: string; readonly what: string; readonly story: string; /** Its heat comes from its spectrum and not from its colour. */ readonly spectrum?: boolean };
export type FarStar = {
  readonly home: keyof typeof FAR_HOMES;
  readonly ly: number;
  /** Absolute magnitude to the eye, with the dust in front not taken out. Null for a star that nobody can see now. */
  readonly mag: number | null;
  readonly kelvin: number | null;
  /** Whose distance it has: its own, from its beat; one drawn by lot from such stars beside it; or that of its galaxy's disc. */
  readonly depth: "beat" | "lot" | "disc";
  readonly story: FarStory | null;
};
/** From this heat on, in kelvin, about three quarters of a glowing body's light and more is ultraviolet (Planck's law, below 400 nanometres). */
const HOT = 15_000;
/** A single star of another galaxy. Its distance is the part that is seldom measured, so the card always says whose it is. */
export function farStarCard(s: FarStar, year: number): Card {
  const { name, ours } = FAR_HOMES[s.home];
  const beats = s.depth === "beat";
  return {
    title: s.story?.name ?? `A star in ${name}`,
    what: s.story !== null ? `${s.story.what}.` : beats ? "A star that beats: it swells and shrinks, again and again." : "A single star in another galaxy.",
    lines: [
      ...(s.story === null ? [] : [s.story.story, `It is in ${name}.`]),
      beats ? `It is about ${lightYears(s.ly)} away. Its own beat tells us that.` : `Its galaxy is about ${lightYears(s.ly)} away. ${s.mag === null ? `So what we saw there happened about ${about(lightTook(s.ly))} years ago: its light took that long to reach us.` : lightLeft(s.ly, year)}`,
      ...thenLine(s.ly),
      ...(s.mag === null ? [] : [`We see it shine like about ${about(sunsToTheEye(s.mag))} Suns.${(s.kelvin ?? 0) > HOT ? " Most of its light is ultraviolet, which our eyes cannot see." : ""}`]),
      ...(s.kelvin === null ? [] : [`${s.story?.spectrum ? "By the lines in its spectrum" : "By its colour"}, its surface is about ${about(s.kelvin - 273.15)} °C.`]),
      ...(s.story === null ? ["Only the brightest stars of its galaxy are on our map. The Sun would be too faint to see from there."] : []),
    ],
    honest: `${s.mag === null ? "Its direction is measured." : "Its direction, light and colour are measured."} ${beats
      ? "Its distance is worked out from its beat."
      : `How deep in its galaxy it stands is not known, so we ${s.depth === "lot" ? "picked a depth like that of the beating stars beside it" : "put it in the galaxy's disc"}.`}${s.mag === null ? "" : " Dust in front can make a star look fainter and cooler than it is."}${s.story === null ? ` It is very likely in that galaxy: of 100 such stars, ${ours} may be stars of our own galaxy that stand in front.` : ""} ${s.mag === null ? "There is no light there that we could draw, so the map only marks the place." : "The pattern on its surface is drawn."}`,
  };
}

/** A quasar that people know by name: the card of its kind, with its own story on top. */
export function famousQuasarCard(q: FamousQuasar, card: Card, more = ""): Card {
  const plain = card.lines.filter((l) => !l.startsWith("It has no name"));
  const suns = q.hole === null ? [] : [`Its black hole weighs ${q.hole.to !== null ? `between ${formatLy(q.hole.suns)} and ${formatLy(q.hole.to)}` : `${q.hole.how === "measured" ? "about" : "perhaps"} ${formatLy(q.hole.suns)}`} times as much as the Sun.${q.hole.doubt === "" ? "" : ` ${q.hole.doubt}`}`];
  const jet = q.blazar ? ["It is a blazar: a quasar with a beam that points almost straight at us."] : [];
  return { title: q.name, what: `${q.what}.`, lines: [q.story, ...jet, ...suns, ...plain], honest: `${q.hole === null ? card.honest : card.honest.replace(", and the black hole has a usual weight", "").replace(" The galaxy around it", ` ${HOW_WEIGHED[q.hole.how]} The galaxy around it`)}${more === "" ? "" : ` ${more}`}` };
}

/** A star that no list has. The first thing the card says is that we made it up. */
export function inventedStarCard(s: ImaginedStar): Card {
  const home = / (Galaxy|Cloud)$/.test(s.homeName) ? `the ${s.homeName}` : s.homeName || "this galaxy";
  const sort = s.hue === "blue" ? "a hot, young, blue star" : s.hue === "white" ? (s.mag < 3 ? "a white star, brighter than the Sun" : "a star much like the Sun") : s.mag < 3 ? "an old, swollen, orange star" : "a small, cool, reddish star";
  const middle = Math.hypot(...s.at) * s.home.radiusLy;
  const where = s.home.recipe.arms === 0 || Math.hypot(...s.at) < s.home.recipe.bulgeWide * 1.5 ? "" : s.arm > 0.5 ? ", in one of its arms" : ", between its arms";
  return {
    title: "An imagined star", what: `It stands for the billions of stars in ${home} that nobody has listed.`,
    lines: [
      `It is about ${lightYears(middle)} from the middle of ${home}${where}.`,
      `We made it ${sort}, because such stars live in such places.`,
      "Telescopes see their light, but cannot tell most of them apart.",
    ],
    honest: "This star is invented. Dice chose its place, light and colour. The galaxy's shape, arms and young stars weight the dice, and so do the sorts of stars round the Sun.",
  };
}

/** A galaxy or quasar without a name. What nobody measured is drawn like that of a galaxy as bright and of the same colour, and the card says which parts those are. */
export function farGalaxyCard(name: string, g: GalaxyFacts, face: Face): Card {
  const lines = [
    wayBack(g.ly), ...thenLine(g.ly),
    ...(g.guessed.brightness ? [] : [`It shines like about ${sunsOf(g.mag)} Suns.`]),
    ...(g.who === null || LISTS[g.who.list] === undefined ? [] : [`It has no name. In the ${LISTS[g.who.list]} list it is number ${g.who.number}.`]),
  ];
  const place = `Its place is measured${g.rough ? ", its distance roughly" : ""}`;
  if (g.quasar) return {
    title: name, what: "The bright heart of a far galaxy, where a giant black hole is feeding.",
    lines: [...lines, "A quasar can outshine all the stars of the galaxy around it."],
    honest: `${place}. Its brightness is measured too. The galaxy around it is drawn as a common one, and the black hole has a usual weight.`,
  };
  const seen = faceWords(face);
  const parts = (guess: boolean): string => {
    const named = ([["size", g.guessed.size], ["tilt", g.guessed.tilt], ["type", g.guessed.kind]] as const).filter(([, x]) => x === guess).map(([n]) => n);
    return named.length < 2 ? named.join("") : `${named.slice(0, -1).join(", ")} and ${named[named.length - 1]}`;
  };
  const [known, guessed] = [parts(false), parts(true)];
  const kind = GALAXY_KINDS[g.guessed.kind ? 0 : g.kind] ?? GALAXY_KINDS[0];
  return {
    title: name, what: kind === GALAXY_KINDS[0] ? "Its type is not in the lists we use." : `${kind[0].toUpperCase()}${kind.slice(1)}.`,
    lines: [...lines, g.guessed.size ? "Its size is not in the lists we use." : `It is about ${lightYears(g.radiusLy * 2)} across. The Milky Way's bright disc is about 100,000.`, ...(seen === null ? [] : [seen])],
    honest: `${place}.${known === "" ? "" : ` Its ${known} ${known.includes(" and ") ? "are" : "is"} measured too.`}${guessed === "" ? "" : ` Its ${guessed} ${guessed.includes(" and ") ? "are guesses" : "is a guess"}, taken from another galaxy that is as bright and has the same colour.`} Every star and cloud you meet inside it is drawn, not observed. In wide views galaxies are drawn up to 24 times too big, so that you can see them.`,
  };
}

/** A family of stars, or a ball of them. */
export function clusterCard(name: string, old: boolean, ly: number, own: { half: number; age: number; suns: number; core?: number; flat?: number; blue?: number | null }): Card {
  const known = [own.half > 0 ? "width" : "", own.age > 0 ? "age" : "", own.suns > 0 ? "weight" : ""].filter((k) => k !== "");
  const [first, ...rest] = [...known].reverse();
  const measured = first === undefined ? "" : rest.length === 0 ? first : `${rest.reverse().join(", ")} and ${first}`;
  const years = 10 ** own.age, core = own.core ?? 0, flat = own.flat ?? 0, blue = own.blue ?? null;
  return {
    title: name,
    what: old ? "A ball of old stars, held together by its own weight." : "A family of stars, born together.",
    lines: [
      `About ${lightYears(ly)} away.`,
      ...(own.half > 0 ? [`Half of its stars lie within ${lightYears(own.half)} of its middle.`] : []),
      // The usual ball has a core a quarter as wide as the half of its stars.
      ...(core > 0 && own.half > 0 ? [core < 0.1 * own.half ? `It is packed: its crowded core reaches out only ${lightYears(core)}.` : core > 0.45 * own.half ? `It is loose: its core reaches out ${lightYears(core)}, with room between the stars.` : `Its crowded core reaches out ${lightYears(core)}.`] : []),
      ...(flat > 0.05 ? [`It is not quite round: on our sky it is ${Math.round(100 * flat)}% shorter one way than the other.`] : []),
      ...(own.suns > 0 ? [`Together its stars weigh about ${formatLy(Number(own.suns.toPrecision(1)))} times as much as the Sun.`] : []),
      ...(own.age > 0 ? [`Its stars were born about ${years >= 1e9 ? `${about(years / 1e9)} billion` : `${about(years / 1e6)} million`} years ago.`] : []),
      old ? "Its heavy stars burnt out long ago. The light ones are left, and the brightest of those have swollen into orange giants." + (blue === null ? "" : blue > 0.4 ? " The blue ones between them were giants before, and now burn helium in their hearts." : blue < -0.4 ? " Other clusters have blue stars between them. This one has hardly any." : " Some have been giants already. They burn helium now, and are blue or orange.") : "Its heavy stars shine the brightest, and burn out long before the light ones.",
    ],
    honest: `Its place is measured, and stars bright enough to see from Earth without a telescope are the real ones. The fainter stars in it are a model: as many heavy and light ones as such clusters usually have, ${core > 0 ? "spread by a law that Ivan King found in 1962, set to its own core and width" : "spread as such clusters usually are"}.${flat > 0.05 ? " How deep it is along our line of sight nobody knows. We draw it as deep as it is long." : ""}${blue !== null ? " How many of its old giants turned blue was counted, but not how blue they are." : ""}${measured === "" ? " Its size and age here are those of a usual one, not its own." : ` Its ${measured} ${known.length === 1 ? "is" : "are"} measured${known.length === (old ? 2 : 3) ? "" : ", and the rest is what is usual"}.`}${old && first !== undefined ? " For its age we use 12 billion years, which is usual for such balls." : ""}`,
  };
}

/** A black hole that Gaia found by the wobble of the star beside it. `near` is true once we stand in front of it. */
/** A black hole with a star beside it that it feeds on. `f` is what is known of that. */
function feederCard(s: Sleeper, f: Feeds, near: boolean): Card {
  const wide = 2 * holeRadiusLy(s.suns) * KM_PER_LY;
  const [heavy, by] = [`about ${about(s.suns)} times as much as the Sun`, (source: string) => source.split(/[:;,(]/)[0].replace(/^Distance collected by /, "").replace(/ et al\.? /, " and others ").replace(" & ", " and ").trim()];
  const round = s.days < 2 ? `${about(s.days * 24)} hours` : `${about(s.days)} days`;
  return {
    title: s.name,
    what: "A black hole that pulls gas from a star. The gas circles it in a disc before it falls in, and gets so hot that it shines in X-rays.",
    lines: near
      ? [`It is only ${about(wide)} km wide, and weighs ${heavy}.`, "The hump over the dark middle is the far side of the disc. The hole bends its light up and over, so you see what lies behind."]
      : [
          `It is about ${lightYears(s.ly)} away, and weighs ${heavy}.`,
          `Its star is ${about(s.star.radiusSuns)} times as wide as the Sun, and goes round the hole once in ${round}.`,
          f.wind ? "The star is hot and heavy and blows off a strong wind. The hole catches part of it." : "The star is so close that it is pulled into the shape of a drop. Gas spills over at its tip.",
        ],
    honest: near
      ? "How the light bends is worked out with Einstein's law for a hole that does not spin. The disc's clumps are drawn, and its colours are steps the eye can tell apart: the real gas here is far hotter."
      : `Measured or worked out from measurements: the weight, between ${about(s.between[0])} and ${about(s.between[1])} Suns (${by(f.weighed)}), the distance (${by(f.placed)}), the orbit and the star. Not known: which way the orbit is turned on the sky, and where the star is on it today. The disc and the falling gas are drawn as in a feast${f.wind ? "" : "; most such holes rest for years between feasts"}.`,
  };
}

export function sleeperCard(s: Sleeper, near: boolean): Card {
  if (s.feeds !== null) return feederCard(s, s.feeds, near);
  const round = s.days < 60 ? `${about(s.days)} days` : s.days < 730 ? `${about(s.days / 30.44)} months` : `${about(s.days / 365.25)} years`;
  const wide = 2 * holeRadiusLy(s.suns) * KM_PER_LY;
  return {
    title: s.name,
    what: "A black hole that is asleep: nothing falls into it, so it gives no light.",
    lines: near
      ? [`It is only ${about(wide)} km wide, and weighs about ${about(s.suns)} times as much as the Sun.`, "You see it only by what it does to the stars behind it: it bends their light into rings."]
      : [
          `It is about ${lightYears(s.ly)} away, and weighs about ${about(s.suns)} times as much as the Sun.`,
          `A star goes round it once in ${round}. The Gaia spacecraft saw that star wobble, and that gave the hole away.`,
          `On average the two are ${about(s.au)} times as far apart as the Earth and the Sun.`,
        ],
    honest: near
      ? "The bending is worked out with Einstein's law for a hole that does not spin. The stars behind it are drawn."
      : `Its place, weight and orbit are measured (Gaia DR4); the weight lies between ${about(s.between[0])} and ${about(s.between[1])} Suns. The star is where its orbit puts it on the day of the clock. Its size and colour are worked out from its light.${s.sure ? "" : " The orbit could also be the mirror image of this one, front to back."}`,
  };
}

/** A black hole in the middle of a galaxy. `source` says who weighed it; without one its weight is a guess from the galaxy's size. `hot` is the heat of its disc in kelvins (`discKelvin`), null where it has no thin disc. */
const HOW_WEIGHED = {
  measured: "Its weight is measured, from how fast the gas near it moves and how far out that gas is.",
  estimated: "Nobody has measured its weight. It is worked out from its light by a rule of thumb, and could be a few times more or less.",
} as const;
export function holeCard(where: string, suns: number, source: string | null, off = 0, hot: number | null = null, told: HoleWeight | null = null): Card {
  const known = source !== null || told?.how === "measured";
  const wide = 2 * holeRadiusLy(suns);
  const au = wide / LY_PER_AU;
  // Neptune's orbit is 60 times as wide as the distance from the Earth to the Sun, and the Sun is 1.39 million km across.
  const across = au > 60 ? `${about(au / 60)} times as wide as the orbit of Neptune` : au > 0.02 ? `${about((wide * KM_PER_LY) / 1.392e6)} times as wide as the Sun` : `${about(wide * KM_PER_LY)} km wide`;
  return {
    title: `The black hole in ${where}`,
    what: "Its pull is so strong that light cannot get out.",
    lines: [
      told !== null && told.to !== null
        ? `It weighs between ${formatLy(told.suns)} and ${formatLy(told.to)} times as much as the Sun. Nobody knows it better yet.`
        : `It weighs ${known ? "about" : "perhaps"} ${formatLy(Number(suns.toPrecision(2)))} times as much as the Sun.`,
      `Its edge is ${known ? "about" : "perhaps"} ${across}.`,
      "The dark middle looks 2.6 times as wide as the hole itself, because the hole bends the light that passes it.",
      hot === null
        ? "The glow is hot gas falling in. The side that comes towards you looks brighter."
        : `Gas circles it in a disc before it falls in, at perhaps ${about(hot - 273.15)} °C where it is hottest. That is far hotter than the Sun, so it glows ${hot > 25_000 ? "blue" : "white"}.`,
    ],
    honest: `${told !== null ? `${HOW_WEIGHED[told.how]}${told.doubt === "" ? "" : ` ${told.doubt}`}` : source === null ? "We have no measured weight for this one. We judge it from the size of its galaxy, and it could be ten times more or less." : `Its weight is measured (${source})${off === 0 ? "" : off > 0.5 ? `, and could be ${about(1 + off)} times more or less` : `, to about ${about(off * 100)}%`}.`} The path of the light round it is worked out with Einstein's law for a hole that does not spin. The gas and the stars behind it are drawn.${hot === null ? "" : " The colour of the disc follows from its heat, and that from the weight of the hole and how fast it eats. Nobody has measured how fast, so we take a usual amount."}`,
  };
}

/** Worlds whose map is grey: their colours come from one photograph. */
const TINTED = new Set(["Mercury", "Europa", "Ganymede", "Callisto", "Enceladus", "Pluto", "Triton", "Charon"]);
export function bodyCard(b: Body, au: number, wideInEarths: number): Card {
  const minutes = au * 8.3168;
  const light = minutes < 90 ? `about ${Math.round(minutes)} minutes` : `about ${(minutes / 60).toLocaleString("en-GB", { maximumSignificantDigits: 2 })} hours`;
  const made = b.name === "Earth"
    ? "Ground, city lights and clouds are satellite photographs. The clouds are those of 20 March 2026, not today's. City lights are drawn much brighter than you would see them. The air is worked out from how it scatters light."
    : b.wears.map === undefined
      ? "Drawn to look as it does to the eye: its cloud tops show almost nothing."
      : b.name === "Saturn"
        ? "The colour of each band and of each ring is taken from photographs by the Cassini spacecraft."
        : TINTED.has(b.name)
          ? "Its face is made from spacecraft photographs, joined into one map. The map is grey; its colours are taken from one natural-colour photograph, so they are right for the whole and a guess for each spot."
          : "Made from spacecraft photographs, joined into one map.";
  return {
    title: b.name,
    what: b.line,
    lines: [
      ...(b.name === "Earth" ? [] : [wideInEarths > 1 ? `It is ${about(wideInEarths)} times as wide as the Earth.` : `It is ${Math.round(wideInEarths * 100)}% as wide as the Earth.`]),
      `Sunlight takes ${light} to get here.`,
    ],
    honest: `${made} Its place and the side in daylight are right for the time shown, checked against NASA's own positions.`,
  };
}

const HOW: Record<Interior["how"], string> = { quakes: "Listened to", gravity: "Weighed", ringing: "Listened to", theory: "Worked out" };
/** What is inside: the layers from the middle outwards, how we know, and who found out. */
export function insideCard(name: string, i: Interior, radiusKm: number): Card & { readonly layers: readonly { readonly name: string; readonly what: string; readonly span: string }[] } {
  const whole = i.layers[i.layers.length - 1].to;
  let from = 0;
  const layers = i.layers.map((l) => {
    const [a, b] = [(from / whole) * radiusKm, (l.to / whole) * radiusKm];
    from = l.to;
    const km = (x: number): string => Number(x.toPrecision(3)).toLocaleString("en-GB");
    return { name: l.name, what: l.what, span: a === 0 ? `${km(b)} km from the middle to its top` : `${km(b - a)} km thick` };
  });
  return { title: `Inside ${name === "Sun" ? "the Sun" : name === "Moon" ? "the Moon" : name}`, what: `${HOW[i.how]}, never seen.`, lines: [], honest: `${i.words} The colours are ours: brighter means hotter. Source: ${i.source}.`, layers };
}

/** A galaxy of the deep field, or a star that stood in the way. */
export function fieldCard(name: string, f: { ly: number; info: FieldInfo; star: boolean; read: boolean } | null): Card {
  if (f === null) return { title: name, what: "", lines: [], honest: "" };
  if (f.star) return { title: name, what: "It only happens to stand in the way.", lines: [], honest: "Nobody has measured how far away it is. We put it 30,000 light years out, which is a guess." };
  const took = lightTook(f.ly);
  return {
    title: name,
    what: "One of over 8,000 galaxies in a single photograph.",
    lines: [
      `Its light set out ${formatLy(Number(took.toPrecision(2)))} years ago. The universe is 13.8 billion years old, so we see it as it was ${took > 6.9e9 ? "in the first half of all time" : "in the second half of all time"}.`,
      `Space has stretched since then. It is now about ${lightYears(f.ly)} away.`,
    ],
    honest: f.read ? "Its distance is measured from the lines in its light. It is drawn 1,900 times too wide, like all of this field." : "Its distance is judged from its colours, which is usually right to a few percent, and sometimes badly wrong. It is drawn 1,900 times too wide, like all of this field.",
  };
}

/** The scale steps: what each shows, and how much of it is real. */
export const SCENE_WORDS: Record<SceneId, { what: string; honest: string }> = {
  solar: { what: "The Sun and its planets, each in its true place.", honest: "Places are worked out for the time shown, any day from 1900 to 2050, and checked against NASA's own positions." },
  neighbours: { what: "The stars around us, each at its measured distance.", honest: "Colours are the stars' own. The band of light behind is the Milky Way as the Gaia spacecraft mapped it." },
  sky: { what: "Two million stars, each at its measured distance. Every star you can see with your own eyes is here, if its distance is known.", honest: "They thin out with distance only because faint, far stars are not in our list. Space does not. In a crowded view the faintest stars are left out, as your eye would lose them." },
  galaxy: { what: "Our galaxy: hundreds of billions of stars, and we are inside it.", honest: "This is a model. On our side the arms follow what radio telescopes have traced, and the dark dust within 9,800 light years of us is measured. Its finest threads, and all that is farther off, are a guess in the same style. Nobody has seen our galaxy from outside." },
  group: { what: "Two big galaxies, ours and Andromeda, with a crowd of small ones around them.", honest: "Places and sizes are measured, and so is how far each one leans. Which edge is nearer to us is known for only a few. From this far, our own galaxy and its neighbours are drawn a little over 2 times wider than they are, and those far behind up to 6 times. Come closer than a million light years, and each has its true width. More than 250 galaxies that look wide in our sky wear their own photographs. The others borrow that of a real galaxy of the same type." },
  web: { what: "One and a half million galaxies, in walls and threads.", honest: "The nearest are drawn up to 24 times too big, so that you can see them. The straight edges are where the surveys we use stop, and not the edge of anything real. In the far south fewer galaxies have been measured, so it looks emptier than it is. Long streaks that point at us are not real: galaxies in a crowd move fast, and that blurs their distances." },
  deep: { what: "One small, dark spot of sky, a tenth as wide as the full Moon, as the Hubble telescope saw it. Scroll or pinch to fly into it.", honest: "This is one photograph, the Hubble Ultra Deep Field, with its depth given back. Every galaxy is cut out of it and hung at its own distance. About one distance in fifty is measured from the galaxy's spectrum. The others are judged from its colours, and a few of them will be badly wrong. Sideways everything is stretched 1,900 times, or the whole field would be a thread too thin to see." },
  all: { what: "All that light has had time to reach us from.", honest: "The outer shell is a real map of the oldest light, made by the Planck spacecraft, with its tiny differences in warmth made visible. The pale cloud in the middle is quasars, the bright hearts of far galaxies. It is cut in two because dust in our own galaxy hides those behind it." },
};

export const SUN_CARD: Card = {
  title: "The Sun",
  what: "Our star.",
  lines: ["It holds almost everything in the Solar System: more than 99.8% of the weight.", "About a million Earths would fit inside it.", "Its light takes a little over eight minutes to reach us."],
  honest: "Its size, colour and tilt are measured. The spots are real ones, from a map of its magnetic field that NASA's SDO spacecraft made between 23 October and 19 November 2026. The boiling skin is drawn. To the eye, the Sun is white; air turns it yellow and red when it is low.",
};
