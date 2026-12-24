# Star Search

Match stars by how their light changes: give it one star and it finds others whose brightness rises and falls the same way, explored through one Earth-centred map that runs from the nearest star to the oldest light. Free and non-commercial. A first public map (v0.1) is being built; previews are on Vercel.

## Run it

The data and algorithms (Python 3.11 or later):

```sh
pip install -e ".[dev]"
python -m pytest
```

The map (Node 22.12 or later):

```sh
cd web
npm ci
npm run dev
```

## Check it

```sh
python -m pytest && python -m ruff check .
cd web && npm run typecheck && npm test && npm run build && npm run measure && npm run contrast
```

The browser tests need a browser once, then a build: `npx playwright install chromium`, `npm run build`, `npx playwright test`.

What each should print: [`docs/quality/testing.md`](docs/quality/testing.md).

## Remake the data

Not needed to run the map: what it loads is in `web/public/data/`. To measure again from the sources (up to an hour, then about 30 GB read and 300 MB kept):

```sh
python -m starsearch.mapdata.build --out data/map --cache data/cache
python -m starsearch.mapdata.light --catalogue data/map/base_catalogue.csv --out data/light
python -m starsearch.mapdata.check_periods --catalogue data/map/base_catalogue.csv --light data/light
python -m starsearch.mapdata.deep --out data/deep --cache data/cache-deep
```

Then copy the results into `web/public/data/`, run `python -m starsearch.truth.score --write`, and run the tests. They open every star and check what is shown against other people's measurements: [`docs/quality/accuracy.md`](docs/quality/accuracy.md).

## Credits

Star Search uses open data from TESS (NASA, MAST), Gaia and Hipparcos (ESA), DESI, SDSS, Cosmicflows-4, the NASA Exoplanet Archive and the AAVSO's VSX, among others. The credit and licence each asks for: [`docs/data/SOURCES.md`](docs/data/SOURCES.md).

## Where to read more

- For agents: [`AGENTS.md`](AGENTS.md)
- Everything else: [`docs/README.md`](docs/README.md)
