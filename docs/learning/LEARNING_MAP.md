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
- **The review queue** is every CORE row with a Written date and no Reviewed date.
  Since 2026-12-13 (Wasim: "Let it be written ahead - but remember, mark the core things
  I have to review by myself at a later date") CORE code may be written ahead of review
  on `phase-2`, with no limit on the queue, but **none of it merges to `main` until he
  has reviewed it**. The count below is kept current by every change that adds CORE code.

## Waiting for Wasim's review on 2026-12-14

**2 CORE changes, 32 lines of CORE code** (lines of code, not counting docstrings and
comments; 142 lines in the file with its docstrings):

| Change | Function | Lines of code | Walkthrough |
| --- | --- | --- | --- |
| C1 | `rolling_median_by_sorting` (with `_check_window`, `_median_of_sorted`) | 17 | [C1](walkthroughs/2026-12-14-rolling_median_by_sorting.md) |
| C2 | `rolling_median` | 15 | [C2](walkthroughs/2026-12-14-rolling_median.md) |

Study them in that order. The public map will be built on them only after this table is
empty, or `docs/plan/PROGRESS.md` says which unreviewed CORE code a public page uses.

## Study order

| # | Module | Tier | Written | Explained | Reviewed by Wasim | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `src/starsearch/data/tess.py` | SUPPORTING | 2026-12-12 (`light_curve_prefix`); 2026-12-13 (`select_good_points`, `read_light_curve`, `find_light_curve_key`, `load_light_curve`) | Its "Approach and trade-offs" docstring; `docs/learning/tools/01-light-curve-viewer.md`, Exercises 1 and 2; STUDY: "S3: buckets, keys and prefixes"; the live check in `docs/data/CONNECTIVITY.md` | | Read in this order: `light_curve_prefix`, `select_good_points`, `read_light_curve`, `load_light_curve`. The two choices to be able to defend: PDCSAP over SAP flux, and dropping every flagged point |
| 2 | `tests/test_rolling_median.py` | SUPPORTING | 2026-12-12 | Its own module docstring; Tool 1 doc, Exercise 3 | | Read before row 3: it says what "correct" means |
| 2a | `src/starsearch/data/tic.py` | SUPPORTING | 2026-12-14 | Its "Approach and trade-offs" docstring; `docs/data/sources/tess.md` (TIC section) | | Why TIC values (2019, Gaia DR2, Bailer-Jones distances) are for linking and labelling, not the best distances |
| 2b | `src/starsearch/mapdata/base_catalogue.py` | SUPPORTING | 2026-12-14 (extended the same day: TIC fields, coverage, spectral-type fallback) | Its docstring; `docs/data/MAP_DATA.md` ("Distance uncertainty", "The base catalogue") | | The choices to defend: one best parallax (Gaia DR3 or Hipparcos, smaller relative error), the three distance classes, plain inversion with no prior, the temperature order (Gaia, TIC, colour formula, spectral-type estimate), and how a star is joined to the TIC (HIP, then Gaia ID, then position for bright stars) |
| 2c | `src/starsearch/mapdata/crossmatch.py` | SUPPORTING | 2026-12-14 | Its docstring; `docs/data/MAP_DATA.md` | | Why the radius grows with proper motion, and why the magnitude check applies only to visual bands |
| 2d | `src/starsearch/mapdata/spectral_type.py` | SUPPORTING | 2026-12-14 | Its docstring | | Why an estimate from the dwarf sequence is acceptable as a last resort, and why it is always labelled as an estimate |
| 2e | `src/starsearch/mapdata/pack.py` | SUPPORTING | 2026-12-14 | Its docstring; `docs/data/MAP_DATA.md` ("Files for the browser") | | Why one file per column, why NaN and 0 mean "none", why Gaia IDs travel as text |
| 2f | `src/starsearch/mapdata/lightcurve_files.py` | SUPPORTING | 2026-12-14 | Its docstring | | What the display copy keeps and loses (events shorter than one group are smoothed) |
| 2g | `web/src/lib/data/derive.test.ts` | SUPPORTING (raised from the default, PLUMBING, by the F1 worker: it holds the hand-worked numbers that say what the map's formulas must give) | 2026-12-14 | Its own header; STUDY: "Parallax, and how sure a distance is", "Galactic longitude, and the Around us map" | | Read before row 2h: Sirius, Proxima Centauri and an unknown-distance star worked out by hand, and the check that does not reuse the formula (RA and Dec to Galactic coordinates, seen from above) |
| 2h | `web/src/lib/data/derive.ts` | SUPPORTING | 2026-12-14 | Its "Approach and trade-offs" and cost header | | The choices to defend: parsecs x 3.26156; position (-d sin l, -d cos l) with y down and height folded in; "unknown" never gets a depth even when the file holds a number; the colour ramp and the dot size rule |
| 2i | `web/src/lib/data/schema.ts` | SUPPORTING | 2026-12-14 | Its "Approach and trade-offs" and cost header; STUDY: "Check input at the boundary" | | Why every file is checked and refused rather than repaired; why category codes are read through `categories` and never by number; why a Gaia ID is text |
| 2j | `web/src/lib/data/catalogue.ts` | SUPPORTING | 2026-12-14 | Its "Approach and trade-offs" and cost header; STUDY: "Columns of typed arrays, not a list of objects" | | Why columns, why only five are fetched first, why views and not copies; the measured difference from a list of objects is in `web/e2e/F1/data.spec.ts` |
| 2k | `web/src/lib/render/lod.ts` | SUPPORTING | 2026-12-14 | Its "Approach and trade-offs" header; STUDY: "Level of detail: dust near the centre" | | Why a star closer than 24 px to the centre becomes dust unless it carries a label or is the chosen star, and why unknown-distance stars are exempt |
| 2l | `web/src/lib/render/marks.ts` | SUPPORTING | 2026-12-14 | Its "Approach and trade-offs" header; STUDY: "One draw call for thousands of stars" | | Sure is a filled dot, rough a hollow ring, unknown a faint dot on the outer ring; the glow rule; `placeOnScreen`, the one-line CPU rule the shader copies |
| 2m | `web/src/lib/render/scale.ts` | SUPPORTING | 2026-12-14 | Its "Approach and trade-offs" header; STUDY: "A scale bar and a ladder that agree with the camera" | | 1-2-5 "nice" lengths, the 60 to 150 px bar, the rings, and the log ladder from 1 to 10,000 light years |
| 2n | `web/src/lib/render/labels.ts` | SUPPORTING | 2026-12-14 | Its "Approach and trade-offs" header; STUDY: "Placing labels so none overlap" | | The stated rule: brightness first, then name; greedy placement right then left; skip on any overlap; the caps 12, 18 and 24 |
| 2o | `web/src/lib/portrait/portrait.test.ts` | SUPPORTING (raised from the default, PLUMBING, by the F4 worker: it holds the pictures worked out by hand and the comparison with the design's reference script) | 2026-12-15 | Its own header | | Read before row 2p: the outline of a star with no width worked out cell by cell, the disc size rule, and what "the same figures give the same picture" is tested against |
| 2p | `web/src/lib/portrait/portrait.ts` | SUPPORTING | 2026-12-15 | Its header, which states the whole rule in a table, and its "Approach and trade-offs" | | The rule to be able to say aloud: colour from temperature, disc 3.8 + 1.6 x log10(radius) rows, glow 0.35 + 0.45 x log10(luminosity + 1) rows, grain from the id only. Why a missing width is an outline and never a guessed disc, and why the sine hash is a small risk across browsers |
| 2q | `web/src/lib/portrait/words.ts` | SUPPORTING | 2026-12-15 | Its "Approach and trade-offs" | | Why every number is "about" and rounded, why a missing or estimated figure is said in words, and why a disc held at the largest size is called not to scale |
| 2r | `web/src/lib/portrait/figures.ts` | SUPPORTING | 2026-12-15 | Its "Approach and trade-offs" | | Why NaN, zero and negative all become "unknown" in one place (the fixtures hold a luminosity of exactly 0 for Proxima Centauri) |
| 2s | `web/src/components/portrait/Portrait.tsx` | SUPPORTING | 2026-12-15 | Its "Approach and trade-offs" | | Why the picture is text in a `<pre>` named by its alternative text, and why nothing in it moves |
| 2t | `web/src/lib/lightcurve/scales.ts` | SUPPORTING | 2026-12-15 | Its header (the rule) and "Approach and trade-offs" | | Why the brightness axis follows the data and always includes 100%, why nothing is clipped, and how the day and percentage labels are thinned |
| 2u | `web/src/lib/lightcurve/draw.ts` | SUPPORTING | 2026-12-15 | Its header and "Approach and trade-offs" | | The rule: one dot for every usable point, no line, no averaging; why that is the only rule that cannot hide a one-point dip |
| 2v | `web/src/lib/lightcurve/summary.ts` | SUPPORTING | 2026-12-15 | Its header and "Approach and trade-offs" | | What a gap is (more than 3 typical steps), the nearest-rank middle 9 in 10, why no dips or periods are named, and why the source line works out the dot spacing from the file |
| 3 | `src/starsearch/algorithms/rolling_median.py`: C1, `rolling_median_by_sorting` | CORE | 2026-12-14 | [Walkthrough C1](walkthroughs/2026-12-14-rolling_median_by_sorting.md); STUDY: "Median and mean", "Sliding window", "Counting the work" | | 17 lines of code. Read before C2 |
| 4 | `src/starsearch/algorithms/rolling_median.py`: C2, `rolling_median` | CORE | 2026-12-14 | [Walkthrough C2](walkthroughs/2026-12-14-rolling_median.md); STUDY: "Binary search and a sorted window" | | 15 lines of code. Uses C1's helpers |

Planned modules get a row when the package that writes them starts. Next, from
`docs/plan/WORK_PLAN.md`: drift removal (C3), period search (C4), the fingerprint (C5)
and stars like this one (C6), all CORE.

## Every source file and its tier on 2026-12-14 (updated the same day)

Since package P1 (2026-12-13) every file below declares its tier on the third line of
its module docstring, and `tests/test_study_tiers.py` fails if one does not, if a CORE
or SUPPORTING file lacks its required sections, or if it is missing from the study order
above.

| File | Tier | Why |
| --- | --- | --- |
| `src/starsearch/__init__.py` | PLUMBING | Package marker and version |
| `src/starsearch/algorithms/__init__.py` | PLUMBING | Package marker; states the "no network or file access" rule |
| `src/starsearch/algorithms/rolling_median.py` | CORE | The first idea the engine stands on: a robust baseline that ignores spikes and dips. Written 2026-12-14 (C1, C2) |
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
| `src/starsearch/mapdata/spectral_type.py` | SUPPORTING | The last-resort temperature estimate |
| `src/starsearch/mapdata/pack.py` | SUPPORTING | The browser file format (a storage format) |
| `src/starsearch/mapdata/lightcurve_files.py` | SUPPORTING | What the light-curve display copy keeps |
| `src/starsearch/mapdata/fixtures.py` | PLUMBING | Cuts the front end's fixtures from a real build |
| `src/starsearch/data/tess_coverage.py` | PLUMBING | Asks MAST which stars have 2-minute light curves |
| `tests/test_map_files.py` | PLUMBING | Offline tests for coverage, spectral types, packing and light-curve files |
| `src/starsearch/mapdata/build.py` | PLUMBING | Runs the fetches and writes the catalogue, manifest and notice |
| `tests/test_tic.py`, `tests/test_base_catalogue.py` | PLUMBING | Offline tests on small saved extracts of the real sources |
| `src/starsearch/data/connectivity.py` | PLUMBING | Checks that services answer; changes no result. (The folder default is SUPPORTING; the tier questions say PLUMBING. Wasim to confirm) |
| `tests/test_package.py` | PLUMBING | Smoke test |
| `tests/test_rolling_median.py` | SUPPORTING | Specification and reference for a CORE module |
| `tests/test_tess_paths.py` | PLUMBING | Checks the S3 key prefix |
| `tests/test_tess_load.py` | PLUMBING | Tests the loader with a saved 52 KB sample |
| `tests/test_connectivity.py` | PLUMBING | Offline parsing tests, plus the live check (skipped by default) |
| `tests/test_study_tiers.py` | PLUMBING | Keeps this convention true |
| `web/src/lib/data/derive.ts`, `schema.ts`, `catalogue.ts` | SUPPORTING | The map's formulas (distance, position, colour, dot size), the checks on the star files, and how the catalogue is loaded: what visitors see (F1, 2026-12-14) |
| `web/src/lib/data/derive.test.ts` | SUPPORTING | Raised from the default by the F1 worker: the hand-worked numbers are the specification of `derive.ts` |
| `web/src/lib/data/types.ts`, `source.ts`, `sidefiles.ts`, `index.ts`, `testing.ts` | PLUMBING | Shared types and the error class; the same-origin fetcher with a byte cap; readers for `light_features.json`, `matches.json` and `lightcurves/index.json`; re-exports; test helpers (F1) |
| `web/src/lib/data/*.test.ts` (other than `derive.test.ts`), `web/e2e/F1/data.spec.ts` | PLUMBING | Boundary checks with malformed, truncated and oversized files; the browser, policy and speed tests (F1) |
| `web/src/lib/render/lod.ts`, `marks.ts`, `scale.ts`, `labels.ts` | SUPPORTING | The rules that decide what a visitor sees: dust near the centre, the three marks and the glow, the scale bar and ladder, and which labels are drawn (F2, 2026-12-14) |
| `web/src/lib/render/camera.ts`, `buffers.ts`, `shaders.ts`, `gl.ts`, `fallback2d.ts`, `index.ts` and `web/src/components/map/*` | PLUMBING | The camera, the graphics-card buffers and shaders, the Canvas 2D fallback, and the page parts (F2) |
| `web/src/lib/render/*.test.ts`, `web/e2e/F2/*` | PLUMBING | Unit and browser tests for the renderer (F2). They hold hand-worked numbers for Sirius and Proxima; Wasim may raise them |
| `pyproject.toml`, `.github/workflows/ci.yml`, `.gitignore`, `.gitattributes` | PLUMBING | Build and CI configuration; no tier line needed |

## Tier changes

Newest first. Date, file, old tier, new tier, who decided, why.

- **2026-12-14** Front-end package F2 (renderer, camera, scale ladder), new files. `lod.ts`,
  `marks.ts` and `labels.ts`: SUPPORTING (each changes what a visitor sees). `scale.ts`:
  SUPPORTING, **raised** by the F2 worker from the default because it decides the numbers a
  visitor reads. Camera, buffers, shaders, GL wrapper, fallback and page parts: PLUMBING.
  No CORE code. Proposed by the F2 worker; Wasim to confirm or raise. The "reviewed by
  Wasim" column is left empty.
- **2026-12-14** Front-end package F1 (data adapter), new files. `derive.ts`, `schema.ts` and
  `catalogue.ts`: SUPPORTING (package tier, and each changes what a visitor sees).
  `derive.test.ts`: SUPPORTING, **raised** from the default PLUMBING because its hand-worked
  numbers are what Wasim should read to learn the formulas. The rest: PLUMBING. No CORE
  code. Proposed by the F1 worker; Wasim to confirm or raise. The "reviewed by Wasim"
  column is left empty.
- **2026-12-14** New files given their first tier as in the table above;
  `tess_coverage.py` is in `data/` (default SUPPORTING) but only asks and parses, so
  PLUMBING. Proposed by the Phase 2 foundations lead; Wasim to confirm or raise.
- **2026-12-14** New files given their first tier as in the table above. `gaia.py`,
  `vizier.py` and `athyg.py` sit in `data/` (default SUPPORTING) but only fetch and parse,
  so PLUMBING; the choices they feed are in SUPPORTING modules. Proposed by the Phase 2
  foundations lead; Wasim to confirm or raise.
- **2026-12-13** `src/starsearch/data/connectivity.py`, new file, PLUMBING (the folder
  default would be SUPPORTING). Proposed by the Phase 2 foundations lead because it
  changes no result; Wasim to confirm or raise.
- **2026-12-13** All existing files given their first tier, as in the table above.
  Proposed by the Phase 1 foundations lead; Wasim to confirm.
