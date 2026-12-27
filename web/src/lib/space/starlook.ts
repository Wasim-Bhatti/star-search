// Study tier: SUPPORTING
//
// From a star's numbers to how its surface is drawn.
//
// Approach and trade-offs:
//   Each rule below is a real one with its strength bent so that the eye can see it, and each
//   says which. The mass is not measured for most stars, so where it is needed (for gravity) it
//   is estimated from the light a star gives out, which works for stars that burn hydrogen like
//   the Sun and is rough for giants. The unknown parts (where a spot sits) come from a random
//   number tied to the star, so a star looks the same each time you visit.
import { STAR_RAMP, writeStarColour } from "../data/derive";
import type { StarLook } from "./gl/bodies";
import type { Vec3 } from "./frame";

export type StarNumbers = { readonly kelvin: number; readonly radiusSuns: number; readonly lightSuns: number };

/** True brightness in Suns, in the yellow-green light that magnitudes here are measured in. */
export const sunsOf = (M: number): number => 10 ** (-0.4 * (M - 4.83));
/** All the light of a star in Suns, from its absolute magnitude: hot and cool stars give much of theirs where eyes see nothing. A fit to the usual correction, within about a fifth from 3,300 to 30,000 kelvin (Reed 1998, JRASC 92, 36). */
export const allLight = (mag: number, kelvin: number): number => 10 ** (-0.4 * (mag + unseen(kelvin) - 4.74));
const unseen = (kelvin: number): number => {
  const x = Math.log10(Math.max(3300, Math.min(50_000, kelvin))) - 4;
  return -8.499 * x ** 4 + 13.421 * x ** 3 - 8.131 * x ** 2 - 3.901 * x - 0.438;
};
/** How many Suns it gives in light that eyes see. */
export const visibleSuns = (s: Pick<StarNumbers, "lightSuns" | "kelvin">): number => sunsOf(4.74 - 2.5 * Math.log10(s.lightSuns) - unseen(s.kelvin));
/**
 * What a star does to an eye that is `au` times as far from it as the Earth is from the Sun: how strong its glare looks (`light`,
 * for gl/glare.ts), and by how many magnitudes the eye closes, so that faint stars sink into the dark. Both follow the visible light
 * that arrives, the glare by the law of all our stars (USUAL in gl/points.ts). How strong they are in all is ours: a screen is no sun.
 */
export function dazzle(s: StarNumbers, au: number): { readonly light: number; readonly dim: number } {
  const visible = visibleSuns(s) / au ** 2; // 1 for the Sun seen from the Earth
  // The full Moon gives a 400,000th of the Sun's light, and already hides most stars.
  return { light: Math.min(11, 8 * visible ** 0.42), dim: 3 * between(Math.log10(visible), -6.5, 0) };
}
export type StarKind = "pulsar" | "white dwarf" | "red dwarf" | "orange dwarf" | "Sun-like star" | "white star" | "blue star" | "subgiant" | "giant" | "supergiant";

/** Mass in Suns, estimated from light: L grows as about M to the 3.5 for hydrogen-burning stars. */
export function massGuess(s: StarNumbers): number {
  const kind = kindOf(s);
  if (kind === "pulsar") return 1.4;
  if (kind === "white dwarf") return 0.6;
  if (kind === "giant" || kind === "subgiant") return Math.min(4, Math.max(1.1, 1.1 * s.lightSuns ** 0.12));
  if (kind === "supergiant") return Math.max(8, 1.6 * s.lightSuns ** 0.21);
  return s.lightSuns < 0.03 ? Math.max(0.08, (s.lightSuns / 0.23) ** (1 / 2.3)) : s.lightSuns ** (1 / 3.7);
}

export function kindOf(s: StarNumbers): StarKind {
  const { kelvin: T, radiusSuns: R, lightSuns: L } = s;
  if (R < 1e-3) return "pulsar";
  if (R < 0.08 && T > 3800) return "white dwarf";
  if (L > 12_000 && R > 15) return "supergiant";
  // The widest a hydrogen-burning star of this temperature gets, before we call it swollen.
  const usual = T < 5000 ? 1.05 : T < 6500 ? 1.75 : T < 10_000 ? 3.4 : 9;
  if (R > usual * 2.6) return "giant";
  if (R > usual * 1.2 && T < 7500) return "subgiant";
  return T < 3900 ? "red dwarf" : T < 5250 ? "orange dwarf" : T < 6800 ? "Sun-like star" : T < 10_500 ? "white star" : "blue star";
}

const ramp = new Uint8Array(4);
/** The star's colour as light (not screen numbers), with its brightest part at 1. */
export function lightColour(kelvin: number): Vec3 {
  writeStarColour(ramp, 0, kelvin > 0 ? kelvin : STAR_RAMP[5][0]);
  return [(ramp[0] / 255) ** 2.2, (ramp[1] / 255) ** 2.2, (ramp[2] / 255) ** 2.2];
}

const between = (x: number, lo: number, hi: number): number => Math.max(0, Math.min(1, (x - lo) / (hi - lo)));

export function starLook(s: StarNumbers, seed: number): StarLook {
  const kind = kindOf(s);
  const gravity = massGuess(s) / s.radiusSuns ** 2; // in units of the Sun's
  // Real rule: a cell is about as wide as the gas is tall, T / gravity. The Sun's are 1/700 of its
  // radius, too small to see from any distance that shows the whole Sun. Bent: the power 0.6
  // brings that down to about 50 across, and a red supergiant's to a handful.
  const across = (700 * s.radiusSuns * gravity * 5772) / s.kelvin;
  // For stars like the Sun, where the cells are a thousandth of the width, they are left at their
  // true size and only appear when you come close.
  const cells = across > 500 ? Math.min(900, across) : Math.max(2.2, Math.min(46, across ** 0.6 * 0.9));
  // Real rule: gas boils at the surface of stars cooler than about 7,500 K; hotter ones are still.
  const boil = kind === "pulsar" || kind === "white dwarf" ? 0.03 : (1 - between(s.kelvin, 6400, 8200)) * (kind === "giant" || kind === "supergiant" ? 1.15 : 0.75) + 0.02;
  // Real rule: small, cool stars are the most spotted; giants and hot stars show few.
  const spots = kind === "red dwarf" ? 0.85 : kind === "orange dwarf" ? 0.6 : kind === "Sun-like star" ? 0.1 : kind === "subgiant" ? 0.2 : kind === "giant" ? 0.12 : 0;
  return {
    colour: lightColour(s.kelvin),
    cells,
    boil,
    spots: spots * (0.7 + 0.6 * ((seed * 0.618) % 1)),
    // Real rule: the edge is darker, by about 60% of the light for the Sun, more for cooler stars.
    dark: 0.72 - 0.42 * between(s.kelvin, 3500, 12_000),
    seed,
    corona: kind === "pulsar" || kind === "white dwarf" ? 0.35 : kind === "supergiant" ? 1.5 : kind === "blue star" ? 1.35 : 1,
    ragged: boil * (spots > 0 ? 1 : 0.4),
    // Real rule: above some 11,000 K a thin layer boils a little under the skin of a bright star, and its patches come through.
    hot: between(s.kelvin, 9000, 13_000) * (0.45 + 0.55 * between(Math.log10(s.lightSuns), 2.5, 5)) * (s.radiusSuns > 0.5 ? 1 : 0),
    // Real rule: light itself drives gas off a hot star, and the more so the brighter it is. Drawn far brighter than it is.
    wind: between(s.kelvin, 8500, 15_000) * between(Math.log10(s.lightSuns), 3.6, 5.6),
    // Bent on purpose: a blue star gives 100 times the light of a red one for its size, and drawn
    // truly one of them would always be a blank white or black disc.
    light: 0.42 + 0.75 * between(Math.log10(s.kelvin), 3.5, 4.3),
  };
}

export const KIND_WORDS: Record<StarKind, string> = {
  pulsar: "Pulsar: the crushed core of a heavy star that exploded. It is as wide as a city, heavier than the Sun, and spins like a top.",
  "white dwarf": "White dwarf: the hot, bare core that a dead star leaves behind. About as big as the Earth.",
  "red dwarf": "Red dwarf: small, cool and careful with its fuel. Most stars are like this, and none can be seen with the eye alone.",
  "orange dwarf": "Orange dwarf: a little smaller, cooler and longer-lived than the Sun.",
  "Sun-like star": "A star much like the Sun.",
  "white star": "A white star, hotter and brighter than the Sun.",
  "blue star": "A blue star: hot, bright and short-lived.",
  subgiant: "A star that has begun to swell as it runs out of fuel in its core.",
  giant: "A giant: an old star, swollen after using up the fuel in its core.",
  supergiant: "A supergiant: a heavy star near the end of its life. Many of these explode.",
};

/**
 * How much of our galaxy's glow stays for an eye that looks at one thing among the old stars round its middle, `inner` light years
 * from there. Their light comes from all sides, and some thirty clusters stood in it as in fog. The eye closes as one comes near.
 */
export const amidOld = (inner: number, reach: number): number => {
  const ease = (x: number, a: number, b: number): number => between(Math.log(Math.max(x, 1)), Math.log(a), Math.log(b));
  return 1 - 0.87 * (1 - ease(inner, 8000, 16_000)) * (1 - ease(reach, 400, 5000));
};
