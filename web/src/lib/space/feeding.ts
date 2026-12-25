// Study tier: SUPPORTING
//
// A black hole and the star it feeds on, as one picture: from the measured numbers to what gl/pair.ts draws.
//
// Approach and trade-offs:
//   The measured numbers fix nearly everything: how far apart the two are, how heavy each is, how wide
//   and hot the star is. The pulls of the two then give the star its shape. What is left is the disc.
//   How wide it is we take from a rule: beyond about eight tenths of the hole's own share of space the
//   star's pull tears a disc apart, so gas that spills over fills it up to there. Gas from a wind falls
//   in with less swing and makes a smaller disc; how small is a guess (three tenths).
//   This file and the renderer load when somebody first comes to such a hole.
import { cross, unit } from "./camera";
import type { Vec3 } from "./frame";
import type { Bodies, Shot } from "./gl/bodies";
import { Pairs, type PairShape } from "./gl/pair";
import { starBeside, type Sleeper } from "./models/measured";
import { lobe } from "./models/pair";
import { holeRadiusLy } from "./models/recipe";
import { LY_PER_AU } from "./planets";
import { chance, SUN_RADIUS_LY } from "./worlds";

/** The shape of the two, in units of the distance between them. */
export function mealOf(s: Sleeper): PairShape {
  const apart = s.au * LY_PER_AU;
  const weights = s.weight / s.suns;
  const wind = s.feeds!.wind;
  const rim = lobe(1 / weights) * (wind ? 0.3 : 0.8);
  // 9,000 K: about how warm the disc's light makes the side of a cool star that faces it. On a hot star it adds nothing.
  return {
    wide: [rim, Math.min((s.star.radiusSuns * SUN_RADIUS_LY) / apart, lobe(weights))], kelvin: [9000, s.star.kelvin], weights, touching: false, flows: !wind,
    meal: { rim, hole: holeRadiusLy(s.suns) / apart, wind: wind ? 1 : 0, seed: chance(s.name, 1) },
  };
}

let drawer: Pairs | null = null;
/** `from` leads from the eye to the hole. */
export function drawMeal(s: Shot, bodies: Bodies, from: Vec3, hole: Sleeper, days: number): void {
  const to = unit(starBeside(hole, days));
  const pole = unit(cross(hole.axes[0], hole.axes[1]));
  drawer = drawer?.of(bodies) ?? new Pairs(bodies);
  drawer.draw(s, { from, radiusLy: hole.au * LY_PER_AU, axes: [to, cross(pole, to), pole] }, mealOf(hole));
}
