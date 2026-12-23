# D4b. Radius and luminosity for the stars people know

## Resume here

- **State:** done 2026-12-23, in the work that followed "I want it all" (`docs/product/decisions.md`); awaiting Wasim's look
- **Last verified:** nothing yet
- **Next action:** write the tests this plan names
- **Blocker:** none

Written before the plan template of 2026-12-16: the headings below are the brief's own.


Brief written 2026-12-15 by the data lead. Python, in the data pipeline.

| | |
| --- | --- |
| Study tier | SUPPORTING (`base_catalogue.py` and a new `mapdata/stellar_size.py`) |
| Can start | Now for the Python; re-cut the fixtures only after F3 is merged, because F3's tests read fixture values |
| Depends on | The base catalogue build |

## Why

The TIC has no radius or luminosity for giants and for stars without a Gaia DR2
parallax, and stores 0 for Proxima Centauri's luminosity (`docs/data/MAP_DATA.md`,
"Radius and luminosity", checked against MAST on 2026-12-15). So Algol, Betelgeuse,
Arcturus, Rigel and Sirius draw without a size or glow.

## Files you own

`src/starsearch/mapdata/base_catalogue.py`, a new `src/starsearch/mapdata/stellar_size.py`,
`src/starsearch/data/gaia.py`, their tests, `tests/data/` for new small fixtures,
`web/public/fixtures/map/` (re-cut), and the data docs' sections on these fields.

## What to build

1. A TIC radius or luminosity of zero or below becomes missing.
2. Gaia DR3 `radius_flame`, `lum_flame` (with bounds) for stars with a Gaia row, fetched
   by ID in batches as the parallaxes are. Check the column names first with one
   `tap_schema.columns` query.
3. For the rest: luminosity from absolute magnitude plus a bolometric correction for the
   temperature (Mamajek's table, version 2022.04.16, already a cited source), and radius
   from luminosity and temperature by the Stefan-Boltzmann law. Source "Derived", with
   the uncertainty carried from the parallax.
4. Order: Gaia FLAME, then TIC, then derived. Each value keeps its source.
5. Coverage counts before and after in the manifest; re-cut the fixtures; update the
   learning map rows.

## Done when

- Offline tests on saved responses; a hand-worked check of the Sun (absolute magnitude
  4.83, 5,772 K gives about 1 Sun in luminosity and radius) and of one giant.
- In the fixtures, Algol, Betelgeuse, Arcturus and Sirius have a radius and a luminosity
  with a named source; Proxima's luminosity is about 0.0017, not 0.
- `python -m pytest` and Ruff clean in a fresh environment from `pyproject.toml`.
