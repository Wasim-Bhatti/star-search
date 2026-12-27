// Study tier: SUPPORTING
//
// Places to fly to inside any galaxy, also one in which no single star was ever seen: in an arm, between two arms, near the
// middle, at the edge.
//
// Approach and trade-offs:
//   A place needs something to stand beside, so each is an invented star (invented.ts) that fits it, and its card says that it
//   is invented. What such a place is like comes from the galaxy's own measured shape: how many arms, how tightly wound, how
//   wide the middle. So a round galaxy offers no arm. We throw the dice for where to look until a star fits, always
//   in the same order, so a place is the same one on each visit. A galaxy where no star fits within the tries leaves that place out.
import type { Vec3 } from "../frame";
import { dice, sizesAt, starIn, type Cube, type Home, type Invented } from "./invented";

export type Spot = { readonly what: string; readonly size: number; readonly cube: Cube };
type Wish = { readonly what: string; /** How far out, in radii. */ readonly from: number; readonly to: number; readonly fits: (s: Invented) => boolean };

function wishes({ recipe: r }: Home): Wish[] {
  const middle: Wish = { what: "Among the crowded stars near its middle", from: 0.03, to: 0.07, fits: () => true };
  if (r.form === "round") return [middle, { what: "Half-way out", from: 0.45, to: 0.55, fits: () => true }, { what: "At its thin edge", from: 0.8, to: 1, fits: () => true }];
  const edge: Wish = { what: "At the edge of its disc", from: 0.85, to: 1, fits: () => true };
  if (r.arms < 0.5) return [middle, ...(r.gas > 0.3 ? [{ what: "A young blue star", from: 0.2, to: 0.6, fits: (s: Invented) => s.hue === "blue" }] : []), edge];
  return [
    { what: "A young blue star in one of its arms", from: 0.35, to: 0.6, fits: (s) => s.arm > 0.8 && s.hue === "blue" },
    { what: "In the dark gap between two arms", from: 0.35, to: 0.6, fits: (s) => s.arm < 0.1 },
    middle, edge,
  ];
}

const TRIES = 6000;
export function spotsIn(shape: Omit<Home, "apart">): readonly Spot[] {
  const g: Home = { ...shape, apart: null }; // where real stars are drawn too, only stars much wider apart than these give way to them
  return wishes(g).flatMap((w, n): Spot[] => {
    const mid = (w.from + w.to) / 2;
    // why the fifth size: its stars are among the brighter ones, and there are still enough of them that one is soon found.
    const { k } = sizesAt(g, [mid, 0, 0]).slice(0, 5).at(-1) ?? { k: null };
    if (k === null) return [];
    const cell = 2 ** k / g.radiusLy;
    for (let t = 0; t < TRIES; t++) {
      const roll = dice(t, n, Math.floor(g.seed * 1e6), 4242).map((v) => v / 2 ** 32);
      const [turn, far] = [2 * Math.PI * roll[0], w.from + (w.to - w.from) * roll[1]];
      const at: Vec3 = [far * Math.cos(turn), far * Math.sin(turn), (roll[2] - 0.5) * 0.02];
      const cube: Cube = [Math.floor(at[0] / cell), Math.floor(at[1] / cell), Math.floor(at[2] / cell)];
      const star = starIn(g, k, cube);
      if (star !== null && w.fits(star)) return [{ what: w.what, size: k, cube }];
    }
    return [];
  });
}
