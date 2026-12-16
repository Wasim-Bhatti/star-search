# The sky map

**State:** built, on 50 sample stars.

## What it does

Draws the stars around Earth at their true distances, seen from above the Galaxy's disc. The visitor zooms through fixed steps, drags, and sees names appear as there is room. The design in full: [`../../design/map-concept.md`](../../design/map-concept.md); how each part is built: [`../../design/build-notes.md`](../../design/build-notes.md).

## Rules

- Earth is at the centre. The zoom ladder reads 12, 120, 1,200 and 10,000 light years.
- A star whose distance is rough is a hollow ring; a labelled rough star shows its range line.
- Names never overlap.
- The page says "Illustrative" while it runs on sample data.
- Drawn with WebGL2. Without WebGL2, a still Canvas 2D map appears. A lost WebGL context is recovered.
- With "reduce motion" on, nothing moves.
- All the JavaScript the first page loads stays under 150 kB gzip (37.1 kB today).
- Colour contrast meets WCAG 2.2 AA, held by `npm run contrast`.

## Code

`web/src/lib/render/` (camera, ladder, level of detail), `web/src/components/map/`, `web/src/lib/data/` (the adapter that reads the column files), `web/src/styles/tokens.css`.

## Tests

Beside the code (`*.test.ts`), and `web/e2e/F0`, `F1`, `F2`.

## Not built yet

Real stars in place of the samples (the catalogue exists; the map still reads `web/public/fixtures/`). The arrangement bar and its two charts are built but not yet shown in the app (plan `f6b`). Keyboard paths and a list view (`f8`). Motion limits (`f9`).
