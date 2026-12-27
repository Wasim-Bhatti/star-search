# The sky map

**State:** built, on the real catalogues.

## What it does

One map with Earth at the centre, from the nearest star to the oldest light. Everything is at its true distance, in its true direction round the Galaxy; height above the Galaxy's disc is folded in. The visitor zooms, and each scale says what it is. The design in full: [`../../design/map-concept.md`](../../design/map-concept.md); how each part is built: [`../../design/build-notes.md`](../../design/build-notes.md).

| Reach, light years | What shows | From |
|---|---|---|
| 1 to 10,000 | 17,837 stars: all in the published censuses within 100 light years, and all visible to the eye | Gaia, Hipparcos, the 10 parsec census, CNS5 |
| 300 to 1 million | 4,084 star clusters, the ones their authors call reliable | Hunt and Reffert 2023 |
| 4,000 to 5 million | 161 globular clusters | Baumgardt and Vasiliev 2021 |
| 500,000 to 900 million | 60,769 galaxies, 56 of them small ones near us (from 75,000 light years) | Cosmicflows-4; Drlica-Wagner 2020 and McConnachie 2012 for the 56; HECATE for 4,836 that Cosmicflows-4 lacks |
| 150 million up | 528,365 galaxies of the cosmic web, in one thin slice of sky | DESI DR1 and SDSS DR17 |
| 4 billion up | 120,567 quasars, the farthest known galaxy, and where the oldest light comes from | DESI DR1, SDSS DR17, Naidu 2025, Planck 2018 |

## Rules

- Earth is at the centre. The ladder runs from 1 to 100 billion light years.
- Beyond our own group of galaxies, a distance is the one today (comoving), not how long the light took.
- Nothing is moved or invented. Far galaxies are thinned at random, smoothly with distance, and never by a sudden step: a cut of ours must not look like structure. A layer fades in and out with the zoom; a dot is drawn fainter where thousands share a pixel.
- A star whose distance is rough is a hollow ring; a labelled rough star shows its range line. A star of unknown distance sits on the outer ring, in its direction, and has no true brightness.
- Names never overlap. A ring's distance steps aside for a star's name.
- The nearby galaxies give way to the web early: their distances are each uncertain by about a fifth, which far out smears every group into a streak pointing at us.
- Every direction in the web has been surveyed by DESI or SDSS, and a test holds it. Some were watched for longer and look fuller; the page says so. The dark band inside the oldest light is not empty, and the page says that too.
- The page says "Illustrative" while it runs on sample data (the tests do; the site does not).
- On a chart, names, picking and rings follow the stars to their places.
- Drawn with WebGL2. Without it, a still Canvas 2D map of the stars appears, without the outer layers. A lost WebGL context is recovered.
- With "reduce motion" on, nothing moves.
- All the JavaScript the first page loads stays under 200 kB gzip (`npm run measure`).
- Colour contrast meets WCAG 2.2 AA, held by `npm run contrast`.

## Search, filter, link

- **Search** finds a star by name, by HIP, HD, TIC or Gaia number, or by one of its planets; and clusters, galaxies and landmarks. Misspellings are not repaired.
- **Filter** takes limits on distance, temperature, width, true brightness, period and change, and four yes-or-no questions. A star whose number is unknown does not fit, and the count of those is shown. The stars that fit can be downloaded as CSV with a source beside each figure.
- **The address** holds the chosen star, the arrangement and the filter, after the `#`, so it is never sent to a server.

## Code

`web/src/lib/{render,deep,search,filter,data}/`, `web/src/components/{map,search,filter,deep,arrange}/`, `web/src/styles/tokens.css`. The files: `src/starsearch/mapdata/{build,deep}.py`.

## Tests

Beside the code (`*.test.ts`), and `web/e2e/F0`, `F1`, `F2`, `F6`, `U1` (every scale), `U2` (filter, download, links).

## Not built yet

A list view for screen readers (`f8`). Motion limits beyond "reduce motion" (`f9`).
