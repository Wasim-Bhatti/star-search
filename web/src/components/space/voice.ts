// Study tier: SUPPORTING
//
// What a place sounds like, as four numbers. Space is silent, and the page says so: this is a
// picture made for the ear, and like the picture for the eye it follows what was measured.
//
// Approach and trade-offs:
//   Three rules that one can hear without being told: farther from home is lower, a hot blue thing is
//   brighter than a cool red one, and each bell is a neighbour, so a crowded place rings and an empty
//   one falls still. A tune for each thing would be prettier and would mean nothing. Pitch falls by
//   whole steps of a five-note scale, so that no journey can land on a sour note.
import type { Rgb } from "./aura";
import { along } from "./depth";

export type Voice = {
  /** The lowest note, in hertz. */ readonly root: number; /** 0 soft to 1 bright. */ readonly bright: number;
  /** Bells a second. */ readonly bells: number; /** How long an echo stays, 0 to 1. */ readonly echo: number;
};
const FIVE = [0, 2, 4, 7, 9];
/** `ratio`: how crowded it is here against the usual, null where nobody knows. */
export function voiceOf(fromSunLy: number, [r, , b]: Rgb, ratio: number | null): Voice {
  const far = along(fromSunLy) / 7;
  const step = Math.round((1 - far) * 10);
  return {
    root: 55 * 2 ** ((12 * Math.floor(step / 5) + FIVE[step % 5]) / 12),
    bright: Math.min(1, Math.max(0, 0.5 + (b - r) / 200)),
    bells: ratio === null ? 0.25 : Math.min(3, 0.4 * ratio ** 0.6),
    echo: 0.25 + 0.6 * far,
  };
}
