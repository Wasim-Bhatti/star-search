# Learning map

The code Wasim should study, in the order to study it. The rules behind it (the three
study tiers, how a tier is decided, the walkthrough and the review queue limit) are in
`CLAUDE.md`, under "The learning-marker convention".

Created 2026-12-13.

## How to use this file

- **Wasim:** work down the "Study order" table. For each row, read the walkthrough,
  read the code in the order it gives, answer the "check yourself" questions, then
  write today's date in **Reviewed by Wasim**. Only you write in that column.
- **Agents:** add a row in the same change that adds a CORE or SUPPORTING module. Fill
  in **Written** and **Explained**. Never write in **Reviewed by Wasim**.
- **The review queue** is every CORE row with a Written date and no Reviewed date. At
  most two such CORE changes, and at most 300 lines of CORE code, may be waiting at any
  time. When the queue is full, no new CORE code is written.

## Review queue on 2026-12-14

Empty. No CORE code has been written yet. (The CORE header in `rolling_median.py` is
documentation only; the function still raises `NotImplementedError`.)

## Study order

| # | Module | Tier | Written | Explained | Reviewed by Wasim | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `src/starsearch/data/tess.py` | SUPPORTING | 2026-12-12 (`light_curve_prefix`); 2026-12-13 (`select_good_points`, `read_light_curve`, `find_light_curve_key`, `load_light_curve`) | Its "Approach and trade-offs" docstring; `docs/learning/tools/01-light-curve-viewer.md`, Exercises 1 and 2; STUDY: "S3: buckets, keys and prefixes"; the live check in `docs/data/CONNECTIVITY.md` | | Read in this order: `light_curve_prefix`, `select_good_points`, `read_light_curve`, `load_light_curve`. The two choices to be able to defend: PDCSAP over SAP flux, and dropping every flagged point |
| 2 | `tests/test_rolling_median.py` | SUPPORTING | 2026-12-12 | Its own module docstring; Tool 1 doc, Exercise 3 | | Read before row 3: it says what "correct" means |
| 2a | `src/starsearch/data/tic.py` | SUPPORTING | 2026-12-14 | Its "Approach and trade-offs" docstring; `docs/data/sources/tess.md` (TIC section) | | Why TIC values (2019, Gaia DR2, Bailer-Jones distances) are for linking and labelling, not the best distances |
| 2b | `src/starsearch/mapdata/base_catalogue.py` | SUPPORTING | 2026-12-14 | Its docstring; `docs/data/MAP_DATA.md` ("Distance uncertainty", "The base catalogue") | | The choices to defend: one best parallax (Gaia DR3 or Hipparcos, smaller relative error), the three distance classes, plain inversion with no prior, and the temperature order (Gaia, colour formula, TIC) |
| 2c | `src/starsearch/mapdata/crossmatch.py` | SUPPORTING | 2026-12-14 | Its docstring; `docs/data/MAP_DATA.md` | | Why the radius grows with proper motion, and why the magnitude check applies only to visual bands |
| 3 | `src/starsearch/algorithms/rolling_median.py` | CORE | | STUDY: "Median and mean", "Sliding window", "Counting the work" | | Stub only; raises `NotImplementedError`. Planned as two CORE changes: simple, then fast (packages P8 and P9 in `WORK_PLAN.md`) |

Planned modules get a row when the package that writes them starts. The expected
order, from `docs/plan/WORK_PLAN.md`: TIC lookup (SUPPORTING), map star data build and
its distance, brightness and colour scales (SUPPORTING), rolling median (CORE), drift
removal (CORE), variable star labels and the cross-match rule (SUPPORTING), period
search and the fingerprint (CORE), twin finder (CORE).

## Every source file and its tier on 2026-12-14

Since package P1 (2026-12-13) every file below declares its tier on the third line of
its module docstring, and `tests/test_study_tiers.py` fails if one does not, if a CORE
or SUPPORTING file lacks its required sections, or if it is missing from the study order
above.

| File | Tier | Why |
| --- | --- | --- |
| `src/starsearch/__init__.py` | PLUMBING | Package marker and version |
| `src/starsearch/algorithms/__init__.py` | PLUMBING | Package marker; states the "no network or file access" rule |
| `src/starsearch/algorithms/rolling_median.py` | CORE | The first idea the engine stands on: a robust baseline that ignores spikes and dips |
| `src/starsearch/data/__init__.py` | PLUMBING | Package marker |
| `src/starsearch/data/tess.py` | SUPPORTING | Choices that change results: which flux column, which quality flags to drop |
| `src/starsearch/data/http.py` | PLUMBING | The polite HTTPS client every data client uses: https only, byte cap, timeouts, retries with back-off |
| `src/starsearch/data/tic.py` | SUPPORTING | Decides which TIC values we trust and how missing values are handled |
| `src/starsearch/data/gaia.py` | PLUMBING | Fetches Gaia DR3 rows for known IDs in batches; the choice of what to do with them is in `base_catalogue.py` |
| `src/starsearch/data/vizier.py` | PLUMBING | Reads VizieR tables with mirror fallback |
| `src/starsearch/data/athyg.py` | PLUMBING | Downloads and reads AT-HYG |
| `src/starsearch/mapdata/__init__.py` | PLUMBING | Package marker |
| `src/starsearch/mapdata/base_catalogue.py` | SUPPORTING | Distance choice and classes, temperature order: what a visitor sees |
| `src/starsearch/mapdata/crossmatch.py` | SUPPORTING | The rule that gives a star its variable-star label |
| `src/starsearch/mapdata/build.py` | PLUMBING | Runs the fetches and writes the catalogue, manifest and notice |
| `tests/test_tic.py`, `tests/test_base_catalogue.py` | PLUMBING | Offline tests on small saved extracts of the real sources |
| `src/starsearch/data/connectivity.py` | PLUMBING | Checks that services answer; changes no result. (The folder default is SUPPORTING; the tier questions say PLUMBING. Wasim to confirm) |
| `tests/test_package.py` | PLUMBING | Smoke test |
| `tests/test_rolling_median.py` | SUPPORTING | Specification and reference for a CORE module |
| `tests/test_tess_paths.py` | PLUMBING | Checks the S3 key prefix |
| `tests/test_tess_load.py` | PLUMBING | Tests the loader with a saved 52 KB sample |
| `tests/test_connectivity.py` | PLUMBING | Offline parsing tests, plus the live check (skipped by default) |
| `tests/test_study_tiers.py` | PLUMBING | Keeps this convention true |
| `pyproject.toml`, `.github/workflows/ci.yml`, `.gitignore`, `.gitattributes` | PLUMBING | Build and CI configuration; no tier line needed |

## Tier changes

Newest first. Date, file, old tier, new tier, who decided, why.

- **2026-12-14** New files given their first tier as in the table above. `gaia.py`,
  `vizier.py` and `athyg.py` sit in `data/` (default SUPPORTING) but only fetch and parse,
  so PLUMBING; the choices they feed are in SUPPORTING modules. Proposed by the Phase 2
  foundations lead; Wasim to confirm or raise.
- **2026-12-13** `src/starsearch/data/connectivity.py`, new file, PLUMBING (the folder
  default would be SUPPORTING). Proposed by the Phase 2 foundations lead because it
  changes no result; Wasim to confirm or raise.
- **2026-12-13** All existing files given their first tier, as in the table above.
  Proposed by the Phase 1 foundations lead; Wasim to confirm.
