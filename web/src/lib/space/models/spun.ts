// Study tier: SUPPORTING
//
// Stars that spin so fast that they bulge at the waist. Their shape was seen with telescopes far apart that act as one.
//
// Approach and trade-offs:
//   A spinning star is wide at its waist, and there its gas is held less tightly, so it is cooler and darker than at the
//   poles (von Zeipel 1924). For these stars somebody has measured both, and which way the pole points on the sky and
//   towards us. We use those numbers as published and name the paper. No other star gets a shape, however fast it is said
//   to turn: how strongly it is flattened follows from the speed only with a weight and a tilt that are not known.
//   Between pole and waist the heat goes by the square of how far the ground there leans towards the pole. With the law
//   the papers fit, worked out for Altair and Vega, that is right to 2% of the difference, and to 5% for Achernar.
//   How much darker the waist looks follows from the two temperatures (Planck's law) for yellow-green light.
//   The ends of the pole cannot be told apart, so the one that leans towards us is called north.
import { wayOf } from "../camera";
import type { Vec3 } from "../frame";
import type { SpunLook } from "../gl/bodies";
import { lightColour } from "../starlook";

/** Width at the waist and from pole to pole in the Sun's radii, heat in kelvin, `lean` 0 when the pole points at us, `turn` its way on the sky from north through east. */
export type Spun = { readonly waist: number; readonly pole: number; readonly kelvin: readonly [pole: number, waist: number]; readonly lean: number; readonly turn: number; readonly by: string };

/** By the name that astronomers have agreed on. */
export const SPUN: Readonly<Record<string, Spun>> = {
  Caph: { waist: 3.79, pole: 3.06, kelvin: [7208, 6167], lean: 19.9, turn: -7.09, by: "Che et al. 2011" },
  Achernar: { waist: 9.16, pole: 6.78, kelvin: [17124, 12673], lean: 60.6, turn: 216.9, by: "Domiciano de Souza et al. 2014" },
  Regulus: { waist: 4.21, pole: 3.22, kelvin: [14520, 11010], lean: 86.3, turn: 258, by: "Che et al. 2011" },
  Rasalhague: { waist: 2.871, pole: 2.39, kelvin: [9300, 7460], lean: 87.7, turn: -53.88, by: "Zhao et al. 2009" },
  Sargas: { waist: 30.3, pole: 25.81, kelvin: [6740, 5836], lean: 60.2, turn: 181.8, by: "Domiciano de Souza et al. 2018" },
  Vega: { waist: 2.726, pole: 2.418, kelvin: [10070, 8910], lean: 6.2, turn: -58, by: "Monnier et al. 2012" },
  Altair: { waist: 2.029, pole: 1.634, kelvin: [8450, 6860], lean: 57.2, turn: -61.8, by: "Monnier et al. 2007" },
  Alderamin: { waist: 2.74, pole: 2.162, kelvin: [8588, 6574], lean: 55.7, turn: -178.84, by: "Zhao et al. 2009" },
};

/** Which way its pole points. `home` is the way from us to the star, `north` that to the sky's north pole. */
export const poleOf = (s: Spun, home: Vec3, north: Vec3): Vec3 => wayOf(home, north, s.turn, s.lean);

/** How bright a piece of ground at `kelvin` looks to the eye, next to one at `than`. */
export function dimmer(kelvin: number, than: number): number {
  const heat = (t: number) => Math.exp(14_388_000 / (550 * t)) - 1; // Planck's law at 550 nanometres
  return heat(than) / heat(kelvin);
}
/** What the drawing needs. The poles stay as bright as other stars are drawn, or a bit less: brighter ones would be white on a screen, and hide how dark the waist is. The step between them is drawn STRONGER than it is, since the dark rim of any star hides half of it; the card says so. */
export const STRONGER = 1.8;
export function spunLook(s: Spun): SpunLook {
  return { flat: s.pole / s.waist, pole: lightColour(s.kelvin[0]), waist: lightColour(s.kelvin[1]), bright: [0.85, 0.85 * dimmer(s.kelvin[1], s.kelvin[0]) ** STRONGER] };
}
/** By how many per cent it is wider at the waist than from pole to pole. */
export const bulge = (s: Spun): number => Math.round(100 * (s.waist / s.pole - 1));
