// Study tier: SUPPORTING
//
// Hot stars that throw off gas, which circles them as a disc (Be stars). The discs of nine have been seen with telescopes
// far apart that act as one.
//
// Approach and trade-offs:
//   Two papers give, for each star, how wide the red light of hydrogen in its disc is, how round the disc looks, and which
//   way it lies on the sky. A flat disc looks as round as the cosine of its tilt, so that gives the way its pole points.
//   Real discs grow a little thicker outwards, so a nearly edge-on one is tilted a bit less or more than we draw.
//   `wide` is in widths of the star: the paper of 2013 lists widths on the sky, and the star's own width follows from its
//   last column. Such discs grow, shrink and vanish within years, so ours is the disc of the years they looked.
//   Pleione is left out although it has a disc: its width could not be measured (1.9 star widths, give or take 2.3).
//   Which end of the pole leans towards us is not known. We take the one that `wayOf` gives.
import { wayOf } from "../camera";
import type { Vec3 } from "../frame";

/** `wide`: the disc's width in widths of its star. `round`: its short side over its long side on the sky. `along`: the way of its long side, from north through east, in degrees. */
export type GasDisc = { readonly wide: number; readonly round: number; readonly along: number; readonly by: string };

const [SURVEY, SCORPION] = ["Touhami et al. 2013", "Meilland et al. 2011"];

/** By the star's name on our map. */
export const DISCS: Readonly<Record<string, GasDisc>> = {
  "Gamma Cas": { wide: 8.1, round: 0.58, along: 31, by: SURVEY },
  "Phi Per": { wide: 12.3, round: 0.27, along: 119, by: SURVEY },
  "Psi Per": { wide: 10.6, round: 0.251, along: 136.8, by: SURVEY },
  "48 Per": { wide: 6.4, round: 0.77, along: 115, by: SURVEY },
  Alcyone: { wide: 3.2, round: 0.75, along: 45, by: SURVEY },
  Tianguan: { wide: 10.2, round: 0.148, along: 125.4, by: SURVEY },
  Gomeisa: { wide: 4, round: 0.76, along: 140, by: SURVEY },
  "Chi Oph": { wide: 17.2, round: 0.947, along: 20, by: SURVEY },
  Dschubba: { wide: 4.5, round: Math.cos(Math.PI / 6), along: -12, by: SCORPION },
};

/** Which way its pole points. `home` is the way from us to the star, `north` that to the sky's north pole. */
export const discPole = (d: GasDisc, home: Vec3, north: Vec3): Vec3 => wayOf(home, north, d.along + 90, (Math.acos(d.round) * 180) / Math.PI);
