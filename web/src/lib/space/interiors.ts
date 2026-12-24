// Study tier: SUPPORTING
//
// What is inside the worlds and the stars: the layers seen when one is cut open.
//
// Approach and trade-offs:
//   Nobody has seen any of this, so each entry says how we know. Three worlds have been listened
//   to: earthquakes, moonquakes and marsquakes bend and bounce at the borders between layers, and
//   their timing gives the depth to a few kilometres. For most others we only have the pull of
//   the world on a passing spacecraft, which says how much of its mass sits near the middle; the
//   layers are then the likeliest arrangement and not a measurement. The Sun rings like a bell,
//   and the notes give its layers to a part in a thousand. Other stars follow from the laws of
//   gas and gravity.
//   Radii are kilometres from the middle. Colours are ours: metal is yellow, rock is red, water
//   and ice are blue, and brighter means hotter. Layers too thin to see are drawn thicker, and
//   then say so.
//   Sources, with the numbers used, are listed in docs/data/INTERIORS.md; a test keeps the two
//   lists the same.
import type { Vec3 } from "./frame";
import type { Layer } from "./gl/bodies";
import type { StarKind } from "./starlook";

export type Stratum = {
  readonly name: string;
  /** Kilometres from the middle to its top. For a star, a share of its radius. */
  readonly to: number;
  /** A few plain words: what it is made of and how it behaves. */
  readonly what: string;
  /** Where to draw its top, as a share of the radius, when the true place would be too thin to see. */
  readonly drawn?: number;
  readonly paint: Paint;
};
export type Interior = {
  readonly how: "quakes" | "gravity" | "ringing" | "theory";
  readonly words: string;
  readonly source: string;
  /** Do the layers melt into each other? */
  readonly soft: number;
  readonly layers: readonly Stratum[];
};

/** Colour as light, own glow, and how much it flows. */
const PAINTS = {
  solidIron: { colour: [1.0, 0.80, 0.42], glow: 0.62, flow: 0 },
  liquidIron: { colour: [1.0, 0.42, 0.09], glow: 0.42, flow: 1 },
  hotRock: { colour: [0.66, 0.13, 0.045], glow: 0.26, flow: 0.45 },
  warmRock: { colour: [0.40, 0.10, 0.05], glow: 0.16, flow: 0.25 },
  coldRock: { colour: [0.24, 0.15, 0.11], glow: 0.1, flow: 0 },
  crust: { colour: [0.42, 0.33, 0.25], glow: 0.12, flow: 0 },
  mixed: { colour: [0.30, 0.26, 0.24], glow: 0.12, flow: 0 },
  deepIce: { colour: [0.22, 0.40, 0.56], glow: 0.12, flow: 0.15 },
  water: { colour: [0.03, 0.16, 0.42], glow: 0.2, flow: 0.8 },
  ice: { colour: [0.62, 0.76, 0.84], glow: 0.12, flow: 0 },
  hotIce: { colour: [0.10, 0.34, 0.60], glow: 0.28, flow: 0.7 },
  metalGas: { colour: [0.52, 0.30, 0.16], glow: 0.28, flow: 0.8 },
  gas: { colour: [0.66, 0.50, 0.33], glow: 0.18, flow: 0.7 },
  paleGas: { colour: [0.40, 0.60, 0.68], glow: 0.2, flow: 0.6 },
  furnace: { colour: [1.0, 0.95, 0.86], glow: 1.7, flow: 0.25 },
  shell: { colour: [1.0, 0.72, 0.42], glow: 1.5, flow: 0.3 },
  still: { colour: [1.0, 0.66, 0.22], glow: 0.62, flow: 0.05 },
  boiling: { colour: [1.0, 0.36, 0.07], glow: 0.38, flow: 1 },
  ash: { colour: [0.86, 0.90, 1.0], glow: 1.1, flow: 0 },
} as const satisfies Record<string, { colour: Vec3; glow: number; flow: number }>;
export type Paint = keyof typeof PAINTS;

const L = (name: string, to: number, paint: Paint, what: string, drawn?: number): Stratum => ({ name, to, paint, what, ...(drawn === undefined ? {} : { drawn }) });

const QUAKES = "Known from quakes: their waves bend and bounce where one layer meets the next.";
const PULL = "Worked out from the pull it has on passing spacecraft. The layers are the likeliest arrangement, not a measurement.";

export const INTERIORS: Readonly<Record<string, Interior>> = {
  Earth: { how: "quakes", words: QUAKES, source: "Dziewonski and Anderson 1981", soft: 0, layers: [
    L("Inner core", 1221.5, "solidIron", "solid iron, about as hot as the Sun's surface"),
    L("Outer core", 3480, "liquidIron", "liquid iron. Its flow makes the magnetic field"),
    L("Lower mantle", 5701, "hotRock", "hot rock that creeps a few centimetres a year"),
    L("Upper mantle", 6346.6, "warmRock", "softer rock. The continents ride on it"),
    L("Crust", 6371, "crust", "the ground we live on, drawn 4 times too thick", 0.985),
  ] },
  Moon: { how: "quakes", words: QUAKES, source: "Weber and others 2011; Wieczorek and others 2013", soft: 0, layers: [
    L("Inner core", 240, "solidIron", "solid iron"),
    L("Outer core", 330, "liquidIron", "liquid iron"),
    L("Soft layer", 480, "hotRock", "rock, partly melted"),
    L("Mantle", 1698, "warmRock", "solid rock"),
    L("Crust", 1737.4, "crust", "pale, light rock, about 40 km thick"),
  ] },
  Mars: { how: "quakes", words: `${QUAKES} The solid inner core was reported in 2025 and is still being checked.`, source: "Bi and others 2025; Khan and others 2023; Knapmeyer-Endrun and others 2021", soft: 0, layers: [
    L("Inner core", 613, "solidIron", "solid iron with lighter elements"),
    L("Outer core", 1675, "liquidIron", "liquid iron. It no longer makes a magnetic field"),
    L("Molten layer", 1825, "hotRock", "melted rock lying on the core"),
    L("Mantle", 3340, "warmRock", "solid rock"),
    L("Crust", 3389.5, "crust", "about 50 km thick"),
  ] },
  Mercury: { how: "gravity", words: PULL, source: "Genova and others 2019; Hauck and others 2013", soft: 0, layers: [
    L("Inner core", 1000, "solidIron", "solid iron. Its size is uncertain"),
    L("Outer core", 2020, "liquidIron", "liquid iron. The core fills most of the planet"),
    L("Mantle", 2404, "warmRock", "only about 400 km of rock"),
    L("Crust", 2439.4, "crust", "about 35 km thick"),
  ] },
  Venus: { how: "theory", words: "Hardly known. The heat killed every lander within about two hours, too soon to learn from quakes. This is what a world of its size and weight should be like.", source: "Margot and others 2021", soft: 0.3, layers: [
    L("Core", 3500, "liquidIron", "iron. It could be 500 km bigger or smaller"),
    L("Mantle", 6020, "hotRock", "hot rock"),
    L("Crust", 6051.8, "crust", "drawn thicker than it is", 0.985),
  ] },
  Jupiter: { how: "gravity", words: `${PULL} One layer melts into the next.`, source: "Wahl and others 2017; Militzer and others 2022", soft: 1, layers: [
    L("Heavy middle", 14000, "hotRock", "the most rock and ice, mixed with hydrogen"),
    L("Fuzzy core", 44000, "metalGas", "hydrogen with some rock and ice stirred in"),
    L("Metal hydrogen", 59400, "liquidIron", "hydrogen pressed until it conducts like a metal"),
    L("Hydrogen and helium", 69911, "gas", "gas, slowly thickening into liquid. There is no ground"),
  ] },
  Saturn: { how: "gravity", words: "Worked out from its pull on Cassini, and from ripples in its rings, which move as the planet trembles.", source: "Mankovich and Fuller 2021", soft: 1, layers: [
    L("Fuzzy core", 34900, "metalGas", "rock and ice mixed with hydrogen. It fills over half the planet's width"),
    L("Metal hydrogen", 38000, "liquidIron", "hydrogen pressed until it conducts like a metal"),
    L("Hydrogen and helium", 58232, "gas", "gas, slowly thickening into liquid. There is no ground"),
  ] },
  Uranus: { how: "theory", words: "Little known: only one spacecraft has ever passed, in 1986. Other arrangements fit as well.", source: "Helled and others 2020", soft: 0.8, layers: [
    L("Core", 5000, "hotRock", "rock and iron, probably"),
    L("Hot, dense ices", 17800, "hotIce", "water and ammonia, hotter than lava"),
    L("Hydrogen and helium", 25362, "paleGas", "gas with a little methane, which gives the colour"),
  ] },
  Neptune: { how: "theory", words: "Little known: only one spacecraft has ever passed, in 1989. Other arrangements fit as well.", source: "Helled and others 2020", soft: 0.8, layers: [
    L("Core", 5400, "hotRock", "rock and iron, probably"),
    L("Hot, dense ices", 19000, "hotIce", "water and ammonia, hotter than lava"),
    L("Hydrogen and helium", 24622, "paleGas", "gas with a little methane, which gives the colour"),
  ] },
  Pluto: { how: "theory", words: "Worked out from its size and weight, and from how its heart-shaped plain sits.", source: "Nimmo and others 2016", soft: 0, layers: [
    L("Core", 850, "coldRock", "rock"),
    L("Sea", 950, "water", "perhaps liquid water, about 100 km deep"),
    L("Ice shell", 1188.3, "ice", "water ice as hard as stone"),
  ] },
  Charon: { how: "theory", words: "Worked out from its size and weight.", source: "Nimmo and others 2017", soft: 0, layers: [
    L("Core", 420, "coldRock", "rock, probably"),
    L("Ice", 606, "ice", "water ice. A sea inside may have frozen and cracked it"),
  ] },
  Io: { how: "gravity", words: PULL, source: "Anderson and others 2001; Park and others 2024", soft: 0, layers: [
    L("Core", 900, "liquidIron", "iron and sulphur"),
    L("Mantle", 1790, "hotRock", "rock, partly melted by Jupiter's pull"),
    L("Crust", 1821.5, "crust", "cold lava and sulphur"),
  ] },
  Europa: { how: "gravity", words: PULL, source: "Anderson and others 1998; Nimmo and others 2026", soft: 0, layers: [
    L("Core", 500, "liquidIron", "perhaps iron"),
    L("Rock", 1430, "warmRock", "rock, the floor of the sea"),
    L("Sea", 1540, "water", "salty water, about twice what all Earth's seas hold"),
    L("Ice shell", 1560.8, "ice", "perhaps 20 km thick"),
  ] },
  Ganymede: { how: "gravity", words: PULL, source: "Anderson and others 1996; Nimmo and others 2026", soft: 0, layers: [
    L("Core", 700, "liquidIron", "liquid iron. It makes a magnetic field, the only moon that does"),
    L("Rock", 1750, "warmRock", "rock"),
    L("Dense ice", 2350, "deepIce", "ice pressed until it sinks in water"),
    L("Sea", 2480, "water", "salty water between two layers of ice"),
    L("Ice shell", 2631.2, "ice", "perhaps 150 km thick"),
  ] },
  Callisto: { how: "gravity", words: PULL, source: "Anderson and others 2001; Nimmo and others 2026", soft: 0, layers: [
    L("Rock and ice", 2100, "mixed", "never fully melted, so never sorted into layers"),
    L("Sea", 2260, "water", "perhaps a salty sea"),
    L("Ice shell", 2410.3, "ice", "perhaps 150 km thick"),
  ] },
  Enceladus: { how: "gravity", words: "Worked out from its pull on Cassini and from the way its ice shell wobbles, which shows that the shell floats.", source: "Čadek and others 2016", soft: 0, layers: [
    L("Core", 183, "coldRock", "loose rock that warm water flows through"),
    L("Sea", 232, "water", "the water that sprays out at the south pole"),
    L("Ice shell", 252.1, "ice", "about 20 km thick, and under 5 km at the south pole"),
  ] },
  Titan: { how: "gravity", words: "Argued about. For years its bending was read as a hidden sea. A new study of the same data in 2025 found thick, slushy ice instead.", source: "Petricca and others 2025", soft: 0.2, layers: [
    L("Core", 2080, "coldRock", "rock with water bound into it"),
    L("Slushy ice", 2400, "deepIce", "ice near its melting point, with pockets of water"),
    L("Ice shell", 2574.8, "ice", "over 150 km thick"),
  ] },
  Triton: { how: "theory", words: "Worked out from its size and weight.", source: "Hammond and others 2018", soft: 0, layers: [
    L("Core", 600, "liquidIron", "metal, probably"),
    L("Rock", 1000, "warmRock", "rock"),
    L("Sea", 1200, "water", "perhaps liquid water"),
    L("Ice shell", 1352.6, "ice", "water ice, with a skin of frozen nitrogen"),
  ] },
  Sun: { how: "ringing", words: "The Sun rings like a bell. Its notes tell how deep the boiling goes, to one part in a thousand.", source: "Basu and Antia 1997; Christensen-Dalsgaard and others 1996", soft: 0.25, layers: [
    L("Core", 0.25, "furnace", "hydrogen turns into helium here, at 15 million degrees"),
    L("Still zone", 0.713, "still", "light needs thousands of years to find its way out"),
    L("Boiling zone", 1, "boiling", "hot gas rises, cools and sinks"),
  ] },
};

const THEORY = "Nobody can see inside. This is what the laws of gas and gravity say about a star like it.";
const SOURCE = "Kippenhahn, Weigert and Weiss 2012";

/** The inside of a star, from its kind and its mass in Suns. */
export function starInterior(kind: StarKind, mass: number): Interior {
  const layers = ((): readonly Stratum[] => {
    if (kind === "white dwarf") return [
      L("Core", 0.985, "ash", "carbon and oxygen, squeezed so hard that a spoonful weighs tonnes"),
      L("Skin", 1, "still", "a thin layer of helium and hydrogen, drawn thicker than it is", 1),
    ];
    if (kind === "supergiant") return [
      L("Core", 0.05, "furnace", "helium turns into carbon, or carbon into heavier things. Drawn far too big", 0.09),
      L("Burning shell", 0.06, "shell", "hydrogen still burns round the core. Drawn far too big", 0.13),
      L("Boiling zone", 1, "boiling", "thin gas in giant bubbles"),
    ];
    if (kind === "giant" || kind === "subgiant") return [
      L("Helium core", 0.02, "ash", "the ash of its first life. Drawn far too big", 0.07),
      L("Burning shell", 0.03, "shell", "hydrogen burns in a thin layer round it. Drawn far too thick", 0.105),
      L("Boiling zone", 1, "boiling", "the swollen outside, thinner than our air"),
    ];
    if (mass < 0.35) return [
      L("Core", 0.25, "shell", "hydrogen turns into helium, slowly"),
      L("Boiling zone", 1, "boiling", "it boils right to the middle, so it can use all its fuel"),
    ];
    if (mass > 1.3) return [
      L("Boiling core", 0.18, "furnace", "burns its fuel fast"),
      L("Still zone", 1, "still", "light carries the heat out. Nothing boils here"),
    ];
    return [
      L("Core", 0.25, "furnace", "hydrogen turns into helium"),
      L("Still zone", mass < 0.8 ? 0.68 : 0.72, "still", "light carries the heat out"),
      L("Boiling zone", 1, "boiling", "hot gas rises, cools and sinks"),
    ];
  })();
  return { how: "theory", words: THEORY, source: SOURCE, soft: 0.25, layers };
}

/** Where a layer ends when it is drawn, as a share of the radius. */
export const drawnTop = (i: Interior, index: number): number => {
  const l = i.layers[index];
  const whole = i.layers[i.layers.length - 1].to;
  // The last layer reaches the surface; `drawn` on it moves the top of the one below.
  if (index === i.layers.length - 1) return 1;
  const above = i.layers[index + 1];
  if (index === i.layers.length - 2 && above.drawn !== undefined && above.drawn < 1) return above.drawn;
  return l.drawn ?? l.to / whole;
};

export const paintLayers = (i: Interior): Layer[] => i.layers.map((l, k) => ({ to: drawnTop(i, k), ...PAINTS[l.paint] }));
