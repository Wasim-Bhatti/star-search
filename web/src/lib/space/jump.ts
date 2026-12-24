// Study tier: CORE
//
// Learning map: how to cross a galaxy in three seconds and still see both ends.
//   Row 57 of docs/learning/LEARNING_MAP.md; walkthrough: docs/learning/walkthroughs/2026-12-24-jump.md
//
// What to understand:
//   1. At an even speed a trip from the Earth to a star 100 light years away would show nothing:
//      in the first thousandth of a second the Earth is a dot, and the star is a dot until the
//      last. What the eye wants is an even change of *scale*: each moment ten times farther than
//      the one before, then ten times nearer.
//   2. "Ten times farther each second" is an exponential. So the distance gone is
//      a (e^(L s) - 1), where a is how close we started: it is 0 at the start, and by the time it
//      is large, the minus 1 no longer matters.
//   3. The second half is the first half of the trip home, played backwards.
//
// Why it is written this way:
//   Both halves are asked for exactly half the distance, which fixes the two exponents:
//   ln(half / a + 1). They meet in the middle at almost the same speed. Each half is measured
//   from its own end, because 64-bit numbers cannot hold "a planet's width" and "the distance to
//   a galaxy" in one sum.
//
// Alternatives considered:
//   The zoom path of flight.ts is shorter by its own measure, but it backs away from things,
//   which is how a map moves and not how a ship does. A constant push then a constant brake is
//   honest physics and just as useless here as an even speed.
//
// Check yourself:
//   From 1 metre to 1,000 kilometres each side, how much of the time is spent within one
//   kilometre of either end? (Half of it: three of the six powers of ten on each side.)

export type Jump = {
  /** Natural logarithms of scale crossed: about 2.3 for each power of ten. */
  readonly length: number;
  /** At a share of the time: how far gone, how far left, and which of the two is exact. */
  at(share: number): { readonly gone: number; readonly left: number; readonly fromStart: boolean };
};

/** `span` is the way to go; `near` and `close` how close to things we are at the start and at the end. */
export function planJump(span: number, near: number, close: number): Jump {
  if (!(span > 0 && near > 0 && close > 0)) throw new RangeError("a jump needs a distance, and to start and end near something");
  const half = span / 2;
  const [out, back] = [Math.log1p(half / near), Math.log1p(half / close)];
  const all = out + back;
  return {
    length: all,
    at(share) {
      const s = Math.max(0, Math.min(1, share)) * all;
      if (s <= out) {
        const gone = near * Math.expm1(s);
        return { gone, left: span - gone, fromStart: true };
      }
      const left = close * Math.expm1(all - s);
      return { gone: span - left, left, fromStart: false };
    },
  };
}
