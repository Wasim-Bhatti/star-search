# F10. Credits and data

Brief written 2026-12-14 for a worker starting cold; revised the same day for the
stack change (Vite, TypeScript and Preact; no Next.js; `docs/architecture/STACK.md`).
Read `docs/plan/packages/README.md` first (layout, ownership, common acceptance).

| | |
| --- | --- |
| Study tier | PLUMBING |
| Can start | After F0 |
| Depends on | F0. |
| Design source | `docs/design/BUILD_NOTES.md`, F10. |

## Files you own (and no one else edits)

`web/src/components/credits/**`, the two text pages `web/how-it-works/index.html` and `web/about-the-data/index.html` (static HTML, no script), `web/e2e/F10/**`

## What to build

The "Credits and data" panel required by `MAP_DATA.md`: every source in
`manifest.json` with its release and the build date, and the licence text from
`NOTICE.txt` (AT-HYG CC BY-SA 4.0; Gaia CC BY-NC 3.0 IGO; TESS, MAST and the TIC; VSX;
Hipparcos; the Mamajek spectral-type sequence). Say plainly that Star Search is
non-commercial and that the star files are shared under CC BY-SA 4.0.

Also the two text pages the top bar links to, as plain static HTML using F0's styles:
"How it works" (what the map shows, what is real and what is artistic, the limits of
the data) and "About the data" (the sources and their licences, linking to the
credits). Words: "pure and simple even to a 12 year old" (Wasim), technical terms second.

## Data you read

`stars/manifest.json`, `stars/NOTICE.txt`.

## Done when

Playwright checks that every source named in `manifest.json` appears in the panel, at four widths, with no sideways scroll at 320 px.

Plus the common acceptance in the README.
