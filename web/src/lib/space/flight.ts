// Study tier: CORE
//
// Learning map: flying across any distance smoothly.
//   Row 41 of docs/learning/LEARNING_MAP.md; walkthrough: docs/learning/walkthroughs/2026-12-24-flight.md
//
// What to understand:
//   1. A view is a point we look at and a width (how much space the screen covers). Going from
//      one star to another at a fixed width would take millions of screens; the short way is
//      to back off, cross, and come in again.
//   2. "Short" can be made exact. Give a sideways step the cost du / w (steps count for less
//      when you see a wide area) and a zoom the cost dw / (rho x w). The cheapest path between
//      two views under that cost has a formula (van Wijk and Nuij, 2003), and moving along it
//      at an even speed is what looks smooth.
//   3. A formula can be right and still fail in a computer: cosh(r) x tanh(...) - sinh(r) with
//      r = -40 subtracts two numbers of 10^17 to get a small one, and nothing is left. We work
//      from whichever end is nearer, so the last part of a flight is exact.
//
// Why it is written this way:
//   The answer is given as "how far along the straight line, as a share still to go", so the
//   caller adds a tiny number to the exact target instead of a huge number to the start.
//
// Alternatives considered:
//   Easing the position and the logarithm of the width separately: simple, but it rushes past
//   everything in the middle or pans across a close-up. d3's interpolateZoom is this same
//   formula without the care for large numbers; from a planet to a galaxy it returns NaN.
//
// Check yourself:
//   Why does the path become a plain zoom when both views look at the same point? (With no
//   sideways cost to save, backing off could only add length.)

/** How much a zoom counts against a sideways step. van Wijk and Nuij measured 1.42 as preferred. */
export const RHO = 1.42;

export type View = { /** Share of the straight line still to go: 1 at the start, 0 at the end. */ readonly left: number; readonly width: number };
export type Flight = { /** Length of the path in the paper's units: about one per comfortable second. */ readonly length: number; at(share: number): View };

/** One leg measured from an end with width `w` and constant `r`: width and sideways step at `s`. */
function fromEnd(w: number, r: number, s: number): { width: number; step: number } {
  const width = (w * Math.cosh(r)) / Math.cosh(RHO * s + r);
  // The same as w / rho^2 x (cosh r tanh(rho s + r) - sinh r), written as one sinh and no subtraction.
  const step = (w * Math.sinh(RHO * s)) / (RHO * RHO * Math.cosh(RHO * s + r));
  return { width, step };
}

/** The best path over a sideways distance `span` from width `from` to width `to` (same units). */
export function planFlight(span: number, from: number, to: number): Flight {
  if (!(from > 0 && to > 0 && span >= 0)) throw new RangeError("a flight needs positive widths and a distance");
  if (span < 1e-9 * Math.min(from, to)) {
    const change = Math.log(to / from);
    return { length: Math.abs(change) / RHO, at: (t) => ({ left: 1 - t, width: from * Math.exp(change * t) }) };
  }
  const p = RHO * RHO;
  // r = ln(sqrt(b^2 + 1) - b) = -asinh(b), which keeps its digits when b is huge.
  const start = -Math.asinh(((to / from) * (to / span) - from / span + (p * p * span) / from) / (2 * p));
  const end = -Math.asinh(((to / span) - (from / to) * (from / span) - (p * p * span) / to) / (2 * p));
  const total = (end - start) / RHO;
  return {
    length: total,
    at(t) {
      if (t <= 0) return { left: 1, width: from };
      if (t >= 1) return { left: 0, width: to };
      if (t < 0.5) {
        const a = fromEnd(from, start, total * t);
        return { left: 1 - a.step / span, width: a.width };
      }
      // The path walked backwards is the best path the other way round, so its constant is -end.
      const b = fromEnd(to, -end, total * (1 - t));
      return { left: b.step / span, width: b.width };
    },
  };
}
