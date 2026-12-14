# F4. Portrait generator

Brief written 2026-12-14 for a worker starting cold; revised the same day for the
stack change (Vite, TypeScript and Preact; no Next.js; `docs/architecture/STACK.md`).
Read `docs/plan/packages/README.md` first (layout, ownership, common acceptance).

| | |
| --- | --- |
| Study tier | SUPPORTING (the drawing rule decides what visitors see) |
| Can start | 15 Dec, alone |
| Depends on | Nothing. |
| Design source | `docs/design/BUILD_NOTES.md`, F4; MAP_CONCEPT.md, "The portrait". |

## Files you own (and no one else edits)

`web/src/lib/portrait/**`, `web/src/components/portrait/**`, `web/e2e/F4/**`

## What to build

A pure function `portrait({ teff, radius, luminosity, id }, { cols, rows })` → `{ text,
colour, form }`, ported as it is from `portrait()` in
`docs/design/concept/source/build-concept-v2.mjs`, and a component that renders it in a
`<pre>` with alternative text. The rule is decided (Wasim, 2026-12-13: portraits by a
fixed rule): colour from temperature; disc radius 3.8 + 1.6 × log₁₀(radius) rows; glow
0.35 + 0.45 × log₁₀(luminosity + 1) rows; grain seeded by the ID only. Forms: full, glow
unknown, width unknown, temperature unknown (grey).

## Data you read

`teff_k`, `radius_rsun`, `lum_lsun`, `athyg_id` (as the seed). In the fixtures, radius is present for most stars and luminosity for fewer; both NaN cases must draw.

## Done when

- Golden strings from the reference script for Proxima Centauri, the Sun, Algol,
  Arcturus, Betelgeuse and the three missing-figure forms.
- Same input twice gives the same output; changing only the temperature changes only the
  colour; under 1 ms per portrait.

Plus the common acceptance in the README.
