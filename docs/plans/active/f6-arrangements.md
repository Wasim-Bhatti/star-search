# F6. Arrangement switch and its animation

## Resume here

- **State:** not started
- **Last verified:** nothing yet
- **Next action:** read `docs/architecture/front-end.md` (the shared rules), then write the tests this plan names
- **Blocker:** none

Written before the plan template of 2026-12-16: the headings below are the brief's own.


Brief written 2026-12-14 for a worker starting cold; revised the same day for the
stack change (Vite, TypeScript and Preact; no Next.js; `docs/architecture/stack.md`).
Read `docs/architecture/front-end.md` first (layout, ownership, common acceptance).

| | |
| --- | --- |
| Study tier | SUPPORTING (the chart scales change what visitors see) |
| Can start | After F2 |
| Depends on | F2. |
| Design source | `docs/design/build-notes.md`, F6; map-concept.md, "Arrangements". |

## Files you own (and no one else edits)

`web/src/lib/arrange/**`, `web/src/components/arrange/**`, `web/e2e/F6/**`

## What to build

The bar (Around us, Colour and brightness, a divider, How light changes), the sheet on
narrow screens, and the two charts as star positions for F2's blend. Colour and
brightness: temperature across (log, hot on the left), absolute magnitude up (−10 to
+10), rough stars hollow, unknown distances and unknown temperatures left out with the
counts on screen; stars whose temperature is an estimate are marked as such. How light
changes (decided 2026-12-14: **period against amplitude, no 2-D projection**): period
across (log, 1 hour to 27 days), amplitude up (log, 0.01% to 100%), periods over 13.5 days
shaded "too slow to measure in one 27-day sector"; only stars with a light curve. The
glide: about 800 ms; stars with no position fade.

## Data you read

`teff_k`, `teff_is_estimate`, `abs_mag`, `abs_mag_err`, `dist_class`, `vsx_type`; `light_features.json` (`period_d`, `amplitude` as a fraction, peak to trough). Real periods and amplitudes arrive with CORE C4 and C5 through D5.

## Done when

- Vitest: the Sun (5,772 K, absolute magnitude 4.83) and Algol (2.87 days) land where
  expected.
- The glide at 60 frames a second with 12,000 stars at 4× slowdown, under 1 ms of
  JavaScript per frame.
- No Size, Motion or In our sky control exists in the first release.

Plus the common acceptance in the README.
