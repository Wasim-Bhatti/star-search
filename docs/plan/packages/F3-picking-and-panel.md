# F3. Picking and the star panel

Brief written 2026-12-14 for a worker starting cold; revised the same day for the
stack change (Vite, TypeScript and Preact; no Next.js; `docs/architecture/STACK.md`).
Read `docs/plan/packages/README.md` first (layout, ownership, common acceptance).

| | |
| --- | --- |
| Study tier | PLUMBING |
| Can start | After F2 (the panel can start on F0 alone) |
| Depends on | F0, F1, F2 (for picking), F4 and F5 (their components; use placeholders until ready). |
| Design source | `docs/design/BUILD_NOTES.md`, F3; MAP_CONCEPT.md, "The star panel". |

## Files you own (and no one else edits)

`web/src/lib/pick/**`, `web/src/components/panel/**`, `web/e2e/F3/**`

## What to build

Picking from a uniform grid of screen positions (nearest within 22 px). The hover card and
the panel or bottom sheet: kind and distance, the portrait (F4's component), the light
curve (F5's) or "No light curve yet", the figures table with a source on every row,
"Find stars like this" (only when `has_light_curve`), "Open the raw data", "Copy as data,
with sources".

Figures: distance (two significant figures, the class word, `dist_source`); temperature
(`teff_k`, `teff_source`; **when `teff_is_estimate` is 1, write "about N K, estimated
from its spectral type"**); width (`radius_rsun`, else "not yet known"); true
brightness (`abs_mag` ± `abs_mag_err`, "Derived"); variable type (`vsx_type`,
`vsx_period_d`, "VSX"); looks like (`mag`, `mag_band`, "AT-HYG"). "Dims to"
(`amplitude`) waits for C5; on fixtures it shows with the Illustrative tag.

## Data you read

Through F1: every star column, `text.json`, `light_features.json`.

## Done when

- Vitest: the picker agrees with a brute-force nearest search on random points; under
  2 ms per move with 120,000 points.
- Playwright at four widths opens Algol, a star with no light curve, a star with an
  unknown distance, and Sirius; every figure row has a source cell; an estimated
  temperature is worded as an estimate.

Plus the common acceptance in the README.
