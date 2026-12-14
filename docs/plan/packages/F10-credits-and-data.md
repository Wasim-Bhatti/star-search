# F10. Credits and data

Brief written 2026-12-14 for a worker starting cold. Read
`docs/plan/packages/README.md` first (layout, ownership, common acceptance).

| | |
| --- | --- |
| Study tier | PLUMBING |
| Can start | After F0 |
| Depends on | F0. |
| Design source | `docs/design/BUILD_NOTES.md`, F10. |

## Files you own (and no one else edits)

`web/components/credits/**`, `web/e2e/F10/**`

## What to build

The "Credits and data" panel required by `MAP_DATA.md`: every source in
`manifest.json` with its release and the build date, and the licence text from
`NOTICE.txt` (AT-HYG CC BY-SA 4.0; Gaia CC BY-NC 3.0 IGO; TESS, MAST and the TIC; VSX;
Hipparcos; the Mamajek spectral-type sequence). Say plainly that Star Search is
non-commercial and that the star files are shared under CC BY-SA 4.0.

## Data you read

`stars/manifest.json`, `stars/NOTICE.txt`.

## Done when

Playwright checks that every source named in `manifest.json` appears in the panel, at four widths, with no sideways scroll at 320 px.

Plus the common acceptance in the README.
