# F5. Light curve display

Brief written 2026-12-14 for a worker starting cold; revised the same day for the
stack change (Vite, TypeScript and Preact; no Next.js; `docs/architecture/STACK.md`).
Read `docs/plan/packages/README.md` first (layout, ownership, common acceptance).

| | |
| --- | --- |
| Study tier | PLUMBING |
| Can start | Done: built and pushed 2026-12-15 (`d5a8030`) |
| Depends on | Nothing (fixtures exist). |
| Design source | `docs/design/BUILD_NOTES.md`, F5. |

## Files you own (and no one else edits)

`web/src/lib/lightcurve/**`, `web/src/components/lightcurve/**`, `web/e2e/F5/**`

## What to build

The chart: one dot per point (at most 2,000), axes at 100% and 50% of the usual
brightness, days along the bottom, the source line and a gold playhead

**Corrected 2026-12-15 (after the build):** a point in the display file is not one
2-minute measurement but the median of a group of them (8, 9 and 6 measurements in the
three fixtures), so the source line must say "TESS, sector [n], each dot is [k]
measurements together" with k from `points_before_downsampling / n`, never "one dot
every 2 minutes". A curve is one sector, about 23 to 25 days with gaps, not "a week".
F5 works the spacing out from the time steps for now; package F1b-F5b passes the two
fields through and uses them. The text continues as first written: in step with the star's pulse
(shared clock from F9; until F9 exists, a local clock behind the same interface).

## Data you read

`lightcurves/index.json` and the `.bin` it names: `n` float32 `time_d`, then `n` float32 `flux_rel`, little-endian. Always go through the index (the release shards files, `MAP_DATA.md`). Fixtures: Algol, Polaris and Proxima Centauri.

## Done when

- Vitest for the scales and for reading the binary layout (first and last values of the
  Algol fixture match `index.json`'s `n`).
- Dots drawn in under 8 ms; a Playwright picture of each fixture curve at four widths.

Plus the common acceptance in the README.
