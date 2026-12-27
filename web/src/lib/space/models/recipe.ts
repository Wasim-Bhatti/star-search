// Study tier: SUPPORTING
//
// From what a catalogue says about a thing to the numbers its model is built from.
//
// Approach and trade-offs:
//   There is one model for all galaxies, one for all star clusters and one for all black holes,
//   each with a few handles. A catalogue sets the handles it knows (size, tilt, type); the usual
//   value for that type sets the rest, and what nobody could know (where an arm starts) comes from a
//   number tied to the thing, so it looks the same on every visit. The rules are averages over
//   many galaxies and any one may differ:
//     bulge: its share of the light, and its width of about a fifth of the disc's scale length, are the
//       medians of Graham & Worley 2008, MNRAS 388, 1708, table 4 (near-infrared light);
//     winding: how far the arms open is the mean for each type in Yu & Ho 2019, arXiv:1812.06010, table 1.
//       Single galaxies scatter by some 7 degrees round it;
//     gas: young stars, dust and pink clouds grow along the same row, by eye and not by a fit;
//     black hole: 0.49% of the bulge's weight (Kormendy & Ho 2013, as in Kormendy 2019, arXiv:1909.10821),
//       good to ten times either way when, as here, the weight itself is judged from the size.
//       None is guessed below a billion Suns of stars: the evidence that most galaxies have one
//       reaches down to there (Greene, Strader & Ho 2020, ARA&A 58, 257).
//     dwarfs: a small round galaxy has no bright heart. One Plummer ball fits it, half of whose light lies
//       within its half width; our radius for them is twice that (mapdata/neighbours.py). A ragged one has
//       no bright heart either: its middle is one wide faint ball.
//     its own face: where its photograph was judged (faces.ts), the number of arms, their winding, the bar and the
//       size of the middle are those. The surer the answer about the winding, the more it counts against the type. What "tight" or "small" means in numbers is ours, by eye, within the
//       spread of the two papers above.
//   Measured masses are used where there is one. `holeMeasured` says which, and the card repeats it.
import { KM_PER_LY } from "../worlds";
import { NO_FACE, type Face } from "./faces";

export type GalaxyRecipe = {
  /** round: a ball of old stars. disc: with or without arms. ragged: no clear shape. */
  readonly form: "round" | "disc" | "ragged";
  /** Share of the light in the middle, and its half width in radii of the disc. */
  readonly bulge: number;
  readonly bulgeWide: number;
  /** How much light each ball inside the last one adds: 0 where the middle is no brighter than a single ball. */
  readonly core: number;
  /** How bright a piece of it is beside the same piece of a big galaxy. */
  readonly pale: number;
  /** Height over width of the ball. */
  readonly flat: number;
  readonly arms: number;
  /** Degrees the arms open by; 0 without arms. */
  readonly pitch: number;
  /** Half length of the bar in radii, 0 without. */
  readonly bar: number;
  readonly dust: number;
  readonly gas: number;
  /** What all its light is multiplied by, red, green and blue, so that as a whole it has the colour that photographs of its type have. */
  readonly tint: readonly [number, number, number];
  /** 0: two clean arms. 1: many broken ones. */
  readonly broken: number;
  /** How far something has pulled it out of shape, 0 to 1. */
  readonly bent: number;
  /** The black hole in the middle, in Suns, or 0 for none we could defend. */
  readonly holeSuns: number;
  readonly holeMeasured: boolean;
  /** How hard the hole is feeding, 0 to 1. */
  readonly fed: number;
};

/** Black holes somebody has weighed: Suns, how hard they feed, and who weighed them. */
export const WEIGHED: Readonly<Record<string, { suns: number; fed: number; source: string }>> = {
  "Centre of the Milky Way": { suns: 4.3e6, fed: 0.05, source: "GRAVITY Collaboration 2022, A&A 657, L12" },
  "Andromeda Galaxy": { suns: 1.4e8, fed: 0.03, source: "Bender and others 2005, ApJ 631, 280" },
  "Messier 87": { suns: 6.5e9, fed: 0.2, source: "Event Horizon Telescope Collaboration 2019, ApJL 875, L6" },
  "Sombrero Galaxy": { suns: 6.6e8, fed: 0.05, source: "Jardel and others 2011, ApJ 739, 21" },
  // Looked for and not found: if there is one, it is lighter than 1,500 Suns.
  "Triangulum Galaxy": { suns: 0, fed: 0, source: "Gebhardt and others 2001, AJ 122, 2469" },
  "Centaurus A": { suns: 5.5e7, fed: 0.5, source: "Neumayer 2010, PASA 27, 449" },
};

/** Share of the light in the bulge, and degrees the arms open by, for Sa, Sab, Sb, Sbc, Sc, Scd, Sd. */
const BULGE = [0.31, 0.22, 0.2, 0.13, 0.08, 0.06, 0.08] as const;
const OPEN = [9, 12.6, 18.2, 19.4, 20.9, 26.2, 25.5] as const;

/** What the answers about its photograph mean here (faces.ts): share of the light in the middle, degrees the arms open by, and how far it is out of shape. */
const MIDDLE = [0.02, 0.08, 0.2, 0.34, 0.5] as const;
const WOUND = [10, 18, 28] as const;
const BENT = [0, 0.25, 0.6, 1] as const;

const between = (x: number, a: number, b: number, from: number, to: number): number => from + (to - from) * Math.max(0, Math.min(1, (x - a) / (b - a)));

/** Gives an even random number for each question, the same every time. */
export type Dice = (n: number) => number;

/** A type for a galaxy whose type nobody has listed, as kind and stage: about two thirds of the big ones near us are spirals.
 *  `slim` is how squashed it looks, 0 edge-on and 1 round: one that looks thin cannot be a ball. */
export function guessType(dice: Dice, slim: number): readonly [number, number] {
  const d = dice(1);
  const kind = d < 0.45 ? 3 : d < 0.68 ? 4 : d < 0.88 || slim < 0.5 ? 2 : 1;
  return [kind, kind === 3 || kind === 4 ? 2 + Math.floor(dice(2) * 5) : 0];
}

/** `kind` and `stage` as in shapes.bin; `face` what its own photograph shows. */
export function galaxyRecipe(k: number, stage: number, radiusLy: number, name: string | null, dice: Dice, face: Face = NO_FACE): GalaxyRecipe {
  const s = stage > 0 ? Math.min(stage, 7) : 4;
  const dwarf = k === 1 && stage === 1;
  const form = k === 1 ? "round" : k === 5 ? "ragged" : "disc";
  const flatOnes = k === 2 || k === 3 || k === 4; // the questions about arms and bars make sense for these alone
  const spiral = k === 3 || k === 4;
  const bar = flatOnes ? (face.bar?.answer ?? (k === 4 ? 3 : 1)) : 1;
  const bulge = k === 1 ? 1 : flatOnes && face.bulge ? MIDDLE[face.bulge.answer - 1] : k === 2 ? 0.22 : k === 5 ? 0.04 : BULGE[s - 1];
  const weighed = name === null ? undefined : WEIGHED[name];
  // A big disc of 50,000 light years' radius holds about 60 billion Suns of stars, and weight grows as about the square of size.
  const weight = 6e10 * (radiusLy / 50_000) ** 2 * (k === 1 ? 2.2 : 1);
  return {
    form, bulge,
    bulgeWide: dwarf || k === 5 ? 0.5 : k === 1 ? 0.3 : between(bulge, 0.05, 0.31, 0.07, 0.11),
    core: dwarf || k === 5 ? 0 : 0.165,
    pale: dwarf ? 0.05 : 1, // three magnitudes: the Fornax and Sagittarius dwarfs have 23 to 25 in a square second of arc, big discs 21 to 22 (McConnachie 2012, AJ 144, 4)
    flat: k === 1 ? 0.68 + 0.3 * dice(3) : k === 2 ? 0.6 : 0.72,
    arms: !spiral ? 0 : face.arms ? face.arms.answer : (k === 4 || dice(4) < 0.6 ? 2 : dice(4) < 0.75 ? 3 : 4),
    pitch: spiral ? (face.wound ? between(face.wound.sure ?? 60, 40, 80, OPEN[s - 1], WOUND[face.wound.answer - 1]) : OPEN[s - 1]) * (0.75 + 0.5 * dice(5)) : 0,
    // A list may call it barred where the picture shows none for sure: then a weak one stands.
    bar: bar === 3 ? 0.2 + 0.14 * dice(6) : bar === 2 || k === 4 ? 0.1 + 0.08 * dice(6) : 0,
    dust: k === 1 ? 0 : k === 2 ? 0.12 : k === 5 ? 0.35 : between(s, 1, 4, 0.7, 1),
    gas: k === 1 || k === 2 ? 0 : k === 5 ? 1 : between(s, 1, 6, 0.35, 1),
    // Measured on 26 December 2026: the mean colour of the model beside that of the disc that wears the photographs of the same type (galaxies.webp), for two galaxies of each.
    tint: k === 1 ? [1, 1, 1] : k === 2 ? [0.90, 1, 0.95] : k === 5 ? [0.85, 1, 1.15] : [between(s, 1, 7, 0.86, 0.80), 1, between(s, 1, 7, 1.15, 1.36)],
    broken: spiral ? (face.arms?.answer === 5 ? 0.85 : Math.min(1, between(s, 1, 7, 0.15, 0.75) + 0.25 * (dice(7) - 0.5))) : 1,
    bent: BENT[(face.merging?.answer ?? 1) - 1],
    holeSuns: weighed?.suns ?? (dwarf || bulge < 0.05 || weight < 1e9 ? 0 : Number((weight * bulge * 0.0049).toPrecision(1))),
    holeMeasured: weighed !== undefined,
    // Most big holes starve: only about one galaxy in ten has a bright middle.
    fed: weighed?.fed ?? (dice(8) < 0.9 ? 0.05 : 0.6),
  };
}

/** How far out the bending of light round a black hole is followed, in radii of the hole. */
export const HOLE_REACH = 42;
/** Where the brightest middle of a wide disc ends in the picture, seen from so far off, all in radii of the hole. Near the hole it is where the disc is truly hottest; from farther off the eye would be blinded, so it grows with the view. */
export const dazzle = (far: number): number => Math.max(7.8, far * 0.13);
/** How much of the bent light round a hole shows when it is so many pixels wide on the screen: none under 3, all from 30. */
export const bentShare = (pixels: number): number => {
  const t = Math.max(0, Math.min(1, (pixels - 3) / 27));
  return t * t * (3 - 2 * t);
};
/** The radius of a black hole's edge (Schwarzschild), in light years: 2.95 km for each Sun. */
export const holeRadiusLy = (suns: number): number => (2.95325 * suns) / KM_PER_LY;
/** From how much on (`fed`) a hole has a thin disc that glows by its heat. */
export const DISC_FED = 0.3;
/**
 * The heat of the hottest ring of a big hole's disc, in kelvins, by the law of a thin disc (Shakura & Sunyaev 1973) round a hole that
 * does not spin. A heavier hole has a cooler disc: it eats more, but the gas is spread over far more room. How fast each one eats is not
 * known. We take 5% of the most it could, the usual share for quasars (Kelly and others 2010, ApJ 719, 1315); 10 times more would make it 1.8 times hotter.
 */
export const discKelvin = (suns: number): number => 7.27e4 * (1e8 / suns) ** 0.25;
/** The same for a hole in the middle of a galaxy; null for one without a thin disc. The disc of one beside a star is told of apart. */
export const discHeat = (h: { readonly suns: number; readonly fed: number; readonly wide?: boolean }): number | null => (h.fed > DISC_FED && h.wide !== true ? discKelvin(h.suns) : null);
