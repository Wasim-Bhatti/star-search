# Map fixtures

Cut on 2026-12-14 from a real base-catalogue build by
`python -m starsearch.mapdata.fixtures --catalogue <build> --out web/public/fixtures/map`.
Owned by the data lead; front-end packages read these files and never edit them.

- `stars/`: 50 real stars in the browser column format (`docs/data/MAP_DATA.md`, "Files
  for the browser"), with `columns.json`, one `.bin` per column, `text.json`,
  `manifest.json` and `NOTICE.txt`. Includes Algol, Sirius, Proxima Centauri, Rigel,
  Betelgeuse and Deneb, and stars with rough and unknown distances, estimated and missing
  temperatures.
- `lightcurves/`: three real TESS 2-minute light curves, downsampled to at most 2,000
  points: Algol (TIC 346783960, sector 18), Polaris (TIC 303256075, sector 19) and Proxima
  Centauri (TIC 388857263, sector 11), with `index.json`.
- `light_features.json` and `matches.json`: **illustrative**. Periods are VSX's, the
  amplitude uses a provisional definition, and the matches are placeholders, because
  Star Search's own period search, fingerprint and matching (CORE C4 to C6) have not run.
  Show the "Illustrative" tag while these are loaded.
- `planet-names.json`: five lines of the real list, added 2026-12-26.
- `doubles.json`: empty, added 2026-12-27. The test of a pair on its orbit brings one of its own.

Licences: as in `stars/NOTICE.txt`. The star data are CC BY-SA 4.0 (from AT-HYG) and
contain Gaia data (CC BY-NC 3.0 IGO); Star Search is non-commercial.
