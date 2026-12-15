# F4b. The portrait: the same on every device, and the size rule

Brief written 2026-12-15 by the data lead, from the F4 worker's report.

| | |
| --- | --- |
| Study tier | SUPPORTING (the drawing rule) |
| Can start | Part 1 now; part 2 only after Wasim answers the size question |
| Depends on | F4 |

## Files you own

`web/src/lib/portrait/**`, `web/src/components/portrait/**`, `web/e2e/F4/**`, and the
portrait rows in `docs/learning/LEARNING_MAP.md`. The reference script
`docs/design/concept/source/build-concept-v2.mjs` belongs to the designer: tell the
designer what changed so the reference can follow; do not edit it.

## Part 1: an integer-only hash for the grain (decided by the data lead)

The speckle uses `Math.sin`, which the JavaScript standard does not require to give the
same last bits in every browser (V8 was the only engine tested). The design promises "the
same figures always give the same picture", and a researcher may compare pictures across
devices, so the grain must not depend on floating-point library functions. Replace it with
an integer-only hash of the catalogue number (for example a 32-bit mixer built from
`Math.imul` and shifts, then divided by 2^32). Every other part of the rule stays.
Regenerate the golden strings from the new function, keep the 600-input sweep against
the reference for everything except the grain, and add a test that the grain uses no
`Math.sin`, `Math.cos` or `Math.exp`.

## Part 2: the size cap (waits for Wasim)

Today the disc is 3.8 + 1.6 × log10(radius) rows, capped by the 21 by 11 grid at about 2.4
Suns, so Algol, Arcturus and Betelgeuse draw the same size, with the words "too big to
draw to scale". The data lead recommends fitting the log scale to the grid instead: choose
the slope so that 0.1 to 1,000 Suns span the rows the panel has, so a giant is visibly
larger than Algol and only stars beyond 1,000 Suns hit the edge. Build it only if Wasim
agrees.

## Done when

- Part 1: same pictures in Chromium and Firefox for the 50 fixture stars (Playwright's
  Firefox, if available here; otherwise say so).
- The README's common acceptance.
