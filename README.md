# Star Search

Match stars by how their light changes: give it one star and it finds others whose brightness rises and falls the same way, explored through an Earth-centred sky map. Free and non-commercial. A first public map (v0.1) is being built; previews are on Vercel.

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

What each should print: [`docs/quality/testing.md`](docs/quality/testing.md).

## Credits

Star Search uses open data from TESS (NASA, MAST), Gaia (ESA), AT-HYG (astronexus) and the AAVSO's VSX. The credit and licence each asks for: [`docs/data/SOURCES.md`](docs/data/SOURCES.md).

## Where to read more

- For agents: [`AGENTS.md`](AGENTS.md)
- Everything else: [`docs/README.md`](docs/README.md)
