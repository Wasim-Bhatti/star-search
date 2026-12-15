# F10. Credits and data

Brief written 2026-12-14 for a worker starting cold; revised the same day for the
stack change (Vite, TypeScript and Preact; no Next.js; `docs/architecture/STACK.md`).
Read `docs/plan/packages/README.md` first (layout, ownership, common acceptance).

| | |
| --- | --- |
| Study tier | PLUMBING (the words are checked by the README's standard, not by a tier) |
| Can start | **Now** (checked 2026-12-15 against `d5a8030`); can run beside F3, with no shared file |
| Depends on | F0. |
| Design source | `docs/design/BUILD_NOTES.md`, F10. |

## Files you own (and no one else edits)

`web/src/components/credits/**`, the two text pages `web/how-it-works/index.html` and `web/about-the-data/index.html`, `web/e2e/F10/**`

**How the credits reach the page (2026-12-15).** F1 does not load `manifest.json` or
`NOTICE.txt`. Read and check them in your own folder (`web/src/components/credits/`),
using F1's `fetchSource` only, and mount the credits on the "About the data" page with
one module script tag in `about-the-data/index.html` pointing at an entry file in your
folder (an external module script is allowed by the security policy; an inline one is
not). The page's other words stay plain HTML, readable with scripts off. Vite already
builds both pages (`web/vite.config.ts`); do not edit it. Do not edit `App.tsx` (F3 has
it in this round).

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
