# One star's panel

**State:** built, on the real catalogues.

## What it does

Choosing a star opens a panel over the map: its names, its figures with the source of each, a portrait, and its light curve if it has one.

## Rules

- **Every figure names its source.** A value that is missing says so; nothing is invented.
- **The portrait is drawn in characters by a fixed rule** from temperature (colour), radius (disc size) and luminosity (glow). The same star gives the same picture in every browser: the grain is a whole-number hash.
- **Disc size is a log scale** from 0.1 to 1,000 Suns, so each tenfold step adds the same number of rows: it shows order of size, not true proportion. Only stars beyond 1,000 Suns are called too big to draw to scale, and only those below 0.1 too small.
- Where radius or luminosity is unknown, the portrait takes its "unknown" form (an outline).
- **The light curve** shows the measured brightness over time with its axes and units, and says which TESS sector it came from. Where we found a period, one repeat is drawn too: every repeat laid on the others and averaged.
- **Known planets** are listed for a star that has them, with how each was found.
- **Stars like this one** lists the ten matches, each with how often and how much it changes and its own folded shape, and draws threads to them on the map ([`matching.md`](matching.md)).

## Code

`web/src/lib/pick/`, `web/src/components/panel/`, `web/src/lib/portrait/`, `web/src/components/portrait/`, `web/src/lib/lightcurve/`, `web/src/components/lightcurve/`.

## Tests

Beside the code, including known answers for the portrait (`golden.json`) checked against a slow reference; `web/e2e/F3`, `F4`, `F5`.

## Not built yet

The outline for an unknown width (3.8 rows) is now larger than the Sun's disc (2.3 rows): to be decided. The designer's concept script still has the old size and grain rules.
