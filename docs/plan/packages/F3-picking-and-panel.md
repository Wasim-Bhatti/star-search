# F3. Picking and the star panel

Brief written 2026-12-14 for a worker starting cold; revised the same day for the
stack change (Vite, TypeScript and Preact; no Next.js; `docs/architecture/STACK.md`).
Read `docs/plan/packages/README.md` first (layout, ownership, common acceptance).

| | |
| --- | --- |
| Study tier | PLUMBING, except the figures rule (how each figure is rounded, worded and sourced), which goes in `web/src/components/panel/figures.ts` and is SUPPORTING |
| Can start | **Now** (checked 2026-12-15 against `d5a8030`); can run beside F10, with no shared file |
| Depends on | F0, F1, F2, F4, F5: all built |
| Design source | `docs/design/BUILD_NOTES.md`, F3; MAP_CONCEPT.md, "The star panel". |

## Files you own (and no one else edits)

`web/src/lib/pick/**`, `web/src/components/panel/**`, `web/e2e/F3/**`, and **for this
package only, `web/src/app/App.tsx`** (F0's file; F0 is finished and no other live
package edits it in this round) to mount the panel. Change `App.tsx` only to mount the
panel and pass it what it needs; keep its header comment true.

## What is already there to build on (read the code, 2026-12-15)

- The map's handle (`web/src/components/map/controls.ts`): `setChosen(row)` marks the
  chosen star (always labelled, never dust) and `screenPosition(row, out)` gives where a
  star is on screen in CSS pixels. Build the picking grid from `screenPosition`; do not
  edit F2's files.
- The portrait: `Portrait` from `web/src/components/portrait` and `portraitStar`,
  `portraitWords` from `web/src/lib/portrait`. It already says "size not yet known" and
  "true brightness not yet known" when a figure is missing.
- The light curve: `LightCurveChart` from `web/src/components/lightcurve` and
  `loadLightCurve` from `web/src/lib/lightcurve`; find a star's curve through
  `loadLightCurveIndex` (F1), never by building a file name.
- Period and amplitude: `loadLightFeatures` (F1). In the fixtures they are illustrative.

## Keep CORE ideas out

The panel shows figures; it computes none of the matching. No period search, no
amplitude, no similarity in the browser: those are CORE changes C4 to C6 in Python, and
reach the page only through `light_features.json` and `matches.json`. "Find stars like
this" is shown when `has_light_curve` is 1 and does nothing visible until F7 (no fake
results).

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

**Missing figures, said honestly (2026-12-15).** Many famous stars have no radius or
luminosity in the TIC (Algol, Betelgeuse, Arcturus, Rigel; Sirius has no luminosity;
`MAP_DATA.md`, "Radius and luminosity"). Say "not yet known", never hide the row. A zero or
negative radius or luminosity counts as not known (the TIC holds 0 for Proxima
Centauri). When package D4b adds Gaia's and derived values, the source column shows
"Gaia DR3" or "Derived" with no other change.

## Data you read

Through F1: every star column, `text.json`, `light_features.json`.

## Done when

- Vitest: the picker agrees with a brute-force nearest search on random points; under
  2 ms per move with 120,000 points.
- Playwright at four widths opens Algol, a star with no light curve, a star with an
  unknown distance, and Sirius; every figure row has a source cell; an estimated
  temperature is worded as an estimate.

Plus the common acceptance in the README.
