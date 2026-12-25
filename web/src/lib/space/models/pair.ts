// Study tier: CORE
//
// Learning map: what two stars look like, worked out from the light of one dot.
//   Row 91 of docs/learning/LEARNING_MAP.md; walkthrough: docs/learning/walkthroughs/2026-12-25-pair.md
//
// What to understand:
//   1. A telescope sees an eclipsing pair as one dot that dims twice a turn. How deep a dip is tells
//      how much of a star is covered and how bright its surface is. How long it lasts tells how wide
//      the stars are next to their distance. So the dot's light holds the shape of the pair.
//   2. Going from a pair to its light is easy: two discs and how far they overlap (`pairLight`).
//      Going back has no formula, so we guess a pair, work out its light, compare it with the
//      measured light and improve the guess (`fitPair`). That is called forward modelling.
//   3. Different pairs can give the same light. What the catalogue says of the kind of pair ("one star
//      fills its lobe") picks between them. A good fit is therefore a possible pair, not the only one.
//
// Why it is written this way:
//   Lengths are in units of the orbit's size, because light alone never tells kilometres. Five numbers
//   are searched by stepping each up and down and halving the steps when nothing helps (pattern search).
//   It needs no slopes, and the overlap of discs has kinks where slopes fail.
//
// Alternatives considered:
//   Codes such as PHOEBE slice the stars into thousands of tiles with their own heat: right to a part
//   in a thousand, and far too slow for a page. Newton's method: fewer steps, but it needs slopes.
//
// Check yourself:
//   Both dips are equally deep and the orbit is a circle. What do the stars share? (The brightness of
//   their surfaces, so their temperature: each time the same area is covered. Not their size.)
//
// Cost: one light curve is 150 overlaps, each a fixed sum. A fit tries a few thousand curves, about
// a tenth of a second, and keeps only the best pair so far.
import { eccentricAnomaly } from "../planets";

/** `hot` is the star hidden in the deeper dip. Radii are shares of the orbit's size. */
export type Pair = {
  readonly hot: number; readonly cool: number; /** Cosine of the tilt: 0 when we look along the orbit's plane. */ readonly tilt: number;
  /** The cool star's light from each piece of its surface, next to the hot one's. */ readonly glow: number;
  /** The orbit's squash across our line of sight; its sign says to which side. */ readonly squash: number; /** The cool star's weight over the hot one's. */ readonly weights: number;
};
export type PairKind = "apart" | "one fills its lobe" | "touching";

/** The area two discs share when their middles are `d` apart. */
export function sharedArea(a: number, b: number, d: number): number {
  if (d >= a + b) return 0;
  if (d <= Math.abs(a - b)) return Math.PI * Math.min(a, b) ** 2;
  const [p, q] = [(d * d + a * a - b * b) / (2 * d), (d * d + b * b - a * a) / (2 * d)];
  // Two slices of pie, less the kite that both slices count.
  return a * a * Math.acos(p / a) + b * b * Math.acos(q / b) - d * Math.sqrt(Math.max(0, a * a - p * p));
}

/** Where the cool star is from the hot one, `phase` turns after the deeper dip: across our view, and towards us. */
export function pairPlace(squash: number, phase: number): readonly [across: number, towards: number] {
  const start = Math.acos(squash); // the angle at which the cool star passes in front
  const E = eccentricAnomaly(start - squash * Math.sin(start) + 2 * Math.PI * phase, squash);
  return [Math.cos(E) - squash, Math.sqrt(1 - squash * squash) * Math.sin(E)];
}

/** How wide a star can get before its partner pulls its gas away (Eggleton 1983). `weights`: its own over the partner's. */
export function lobe(weights: number): number {
  const c = Math.cbrt(weights);
  return (0.49 * c * c) / (0.6 * c * c + Math.log(1 + c));
}

/** The light of the pair, 1 for both stars whole and round. */
export function pairLight(p: Pair, phase: number): number {
  const [x, z] = pairPlace(p.squash, phase);
  const hidden = sharedArea(p.hot, p.cool, Math.hypot(x, z * p.tilt));
  const [hot, cool] = [Math.PI * p.hot ** 2, Math.PI * p.cool ** 2 * p.glow];
  // Tides pull each star long, and from the side we see more of it (Morris 1985, for usual stars).
  const side = (2 * x * x) / (x * x + z * z) - 1;
  const long = 1.3 * (1 - p.tilt ** 2) * side;
  const pull = long * (hot * p.weights * p.hot ** 3 + (cool * p.cool ** 3) / p.weights);
  return (hot + cool - hidden * (z > 0 ? 1 : p.glow) + pull) / (hot + cool);
}

/** The light as our folds hold it: `n` steps, each the mean over its stretch of time, with a mean of 1. */
export function foldOf(p: Pair, n: number, late = 0): Float64Array {
  const f = Float64Array.from({ length: n }, (_, i) => [-1 / 3, 0, 1 / 3].reduce((s, k) => s + pairLight(p, (i + k) / n - late), 0));
  const mean = f.reduce((s, v) => s + v, 0) / n;
  return f.map((v) => v / mean);
}

/** From the five numbers of the search to a pair that nature allows. */
function pairFrom([hot, cool, tilt, glow, squash]: readonly number[], kind: PairKind): Pair {
  // Of two ordinary stars the cooler is the lighter one; where a lobe is full, its width gives the weight.
  let weights = Math.min(1, Math.max(0.08, glow ** 0.6));
  if (kind !== "apart") for (let [low, high] = [0.05, kind === "touching" ? 1.2 : 1]; high - low > 1e-3; ) {
    weights = (low + high) / 2;
    if (lobe(weights) < cool) low = weights; else high = weights;
  }
  const most = kind === "touching" ? 1.06 : 1;
  const [a, b] = [lobe(1 / weights) * most, lobe(weights) * most];
  return { hot: kind === "touching" ? a : Math.min(hot, a), cool: kind === "apart" ? Math.min(cool, b) : b, tilt, glow, squash, weights };
}

const LOW = [0.02, 0.02, 0, 0.005, -0.5, -0.02];
const HIGH = [0.6, 0.6, 0.95, 1.05, 0.5, 0.02];
/** Where the search begins. Several places, because from one alone it can walk into a dead end. */
export const STARTS: readonly (readonly number[])[] = [0.14, 0.3].flatMap((hot) => [0.14, 0.3].flatMap((cool) => [0.05, 0.3].map((tilt) => [hot, cool, tilt, 0.5, 0, 0])));

/** The pair whose light comes closest to `light` (evenly spaced over one turn, starting in the deeper dip), and how far off it is on average.
 *  A page gives one start at a time, so that it can draw in between. */
export function fitPair(light: ArrayLike<number>, kind: PairKind, starts = STARTS): { readonly pair: Pair; readonly off: number } {
  const n = light.length;
  const mean = Array.from(light).reduce((s, v) => s + v, 0) / n;
  const miss = (x: readonly number[]): number => {
    const pair = pairFrom(x, kind);
    let sum = foldOf(pair, n, x[5]).reduce((s, v, i) => s + (v - light[i] / mean) ** 2, 0) / n;
    // Two ordinary stars: the cooler is also the smaller one. Only a gentle push, for when the light cannot tell.
    // Where one fills its lobe it has usually lost gas, and weighs about a quarter of the other.
    if (kind !== "touching") sum *= 1 + 0.1 * Math.log(kind === "apart" ? pair.cool / pair.hot / pair.glow ** 0.4 : pair.weights / 0.25) ** 2;
    return sum;
  };
  let best = { x: starts[0], off: Infinity };
  const improve = (from: readonly number[], rounds: number): void => {
    let [x, off] = [from, miss(from)];
    const steps = [0.05, 0.05, 0.1, 0.2, 0.05, 0.008];
    for (let round = 0; round < rounds && steps[3] > 1e-3; round++) {
      let better = false;
      for (let i = 0; i < x.length; i++) for (const way of [1, -1]) {
        const y = x.with(i, Math.max(LOW[i], Math.min(HIGH[i], x[i] + way * steps[i])));
        const o = miss(y);
        if (o < off) [x, off, better] = [y, o, true];
      }
      if (!better) steps.forEach((s, i) => (steps[i] = s / 2));
    }
    if (off < best.off) best = { x, off };
  };
  for (const s of starts) improve(s, 12);
  improve(best.x, 60);
  return { pair: pairFrom(best.x, kind), off: Math.sqrt(best.off) };
}
