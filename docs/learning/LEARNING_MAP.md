# Learning map

The code Wasim should study, in the order to study it. The rules behind it (the three
study tiers, how a tier is decided, the walkthrough and the review queue limit) are in
`AGENTS.md`, under "The learning-marker convention".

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
  has reviewed it**. (C1 to C13 went to `main` on 2026-12-26 at his request, before his
  review. They stay in the queue. C14 is newer and is not on `main`.) The count below is kept current by every change that adds CORE code.

## Waiting for Wasim's review on 2026-12-26

**CORE: 14 changes, 560 lines of CORE code** (C4, C5 and C6 added 2026-12-23, C7 to C13 on 24 and 25 December, C14 on 26 December; lines of code in the
function bodies, not counting signatures, docstrings, comments or blank lines; 142 lines
in `rolling_median.py`, 170 in `detrend.py`, 160 in `period.py` and 115 in
`fingerprint.py` with their docstrings). They are on
`main` since 2026-12-26 at his request, and still wait for his review:

| Change | Function | Lines of code | Walkthrough |
| --- | --- | --- | --- |
| C1 | `rolling_median_by_sorting` (with `_check_window`, `_median_of_sorted`) | 17 | [C1](walkthroughs/2026-12-14-rolling_median_by_sorting.md) |
| C2 | `rolling_median` | 15 | [C2](walkthroughs/2026-12-14-rolling_median.md) |
| C3 | `detrend` (with `_positive_days`, `_window_in_points`, `_pieces`) | 32 | [C3](walkthroughs/2026-12-16-detrend.md) |
| C4 | `find_period` (with `to_grid`, `spectrum`, `fold_scatter`, `folded`, `_best_near`) | 50 | [C4](walkthroughs/2026-12-23-period.md) |
| C5 | `fingerprint` (with `wave`) | 10 | [C5 and C6](walkthroughs/2026-12-23-fingerprint.md) |
| C6 | `nearest` (with `same_footing`) | 16 | [C5 and C6](walkthroughs/2026-12-23-fingerprint.md) |
| C7 | `place`, `seenFrom`, `magnitudeAt`, `directionError` (TypeScript) | 30 | [Any centre](walkthroughs/2026-12-24-any_centre.md) |
| C8 | `planFlight` (with `fromEnd`) (TypeScript) | 32 | [Flight](walkthroughs/2026-12-24-flight.md) |
| C9 | `planetPlace` (with `eccentricAnomaly`, `pointOn`, `elementsOn`) (TypeScript) | 40 | [Where are the planets?](walkthroughs/2026-12-24-where_are_the_planets.md) |
| C10 | `planJump` (TypeScript) | 22 | [Jump](walkthroughs/2026-12-24-jump.md) |
| C11 | `readFits` (with `readHeader`, `whole`) (TypeScript) | 74 | [Reading FITS](walkthroughs/2026-12-24-fits.md) |
| C12 | `family` (with `series`, `plummerRadius`, `newbornMass`, `hydrogenYears`, `turnOff`, `lifeOf`) (TypeScript) | 51 | [A family of stars](walkthroughs/2026-12-25-population.md) |
| C13 | `fitPair` (with `sharedArea`, `pairPlace`, `lobe`, `pairLight`, `foldOf`, `pairFrom`) (TypeScript) | 98 | [Two stars from one dot](walkthroughs/2026-12-25-pair.md) |
| C14 | `grow`, `walk`, `nearestIn` (with `halve`) (TypeScript) | 73 | [What is under the pointer?](walkthroughs/2026-12-26-tree.md) |

Study them in that order. The public map will be built on them only after this table is
empty, or `docs/product/roadmap.md` says which unreviewed CORE code a public page uses.

**SUPPORTING: 38 modules not yet reviewed** (rows 1, 2, 4a, 4c, 4e, 5 to 20, 20a and 21 to
33 below). For these Wasim needs the approach and
its trade-offs, not every line. They do not block `main`.

**Front-end code on `phase-2` (F0, F1, F2, F3, F4, F5) uses no CORE code.**

## Study order

Reordered on 2026-12-15: the CORE changes first (they are what Wasim must explain line
by line), then the data pipeline that feeds the map, then the map's own SUPPORTING code
in the order the page uses it (data, drawing, portrait, light curve). Rows were renumbered;
nothing else changed.

| # | Module | Tier | Written | Explained | Reviewed by Wasim | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `src/starsearch/data/tess.py` | SUPPORTING | 2026-12-12 (`light_curve_prefix`); 2026-12-13 (`select_good_points`, `read_light_curve`, `find_light_curve_key`, `load_light_curve`) | Its "Approach and trade-offs" docstring; `docs/learning/tools/01-light-curve-viewer.md`, Exercises 1 and 2; STUDY: "S3: buckets, keys and prefixes"; the live check in `docs/data/CONNECTIVITY.md` | | Read in this order: `light_curve_prefix`, `select_good_points`, `read_light_curve`, `load_light_curve`. The two choices to be able to defend: PDCSAP over SAP flux, and dropping every flagged point |
| 2 | `tests/test_rolling_median.py` | SUPPORTING | 2026-12-12 | Its own module docstring; Tool 1 doc, Exercise 3 | | Read before row 3: it says what "correct" means |
| 3 | `src/starsearch/algorithms/rolling_median.py`: C1, `rolling_median_by_sorting` | CORE | 2026-12-14 | [Walkthrough C1](walkthroughs/2026-12-14-rolling_median_by_sorting.md); STUDY: "Median and mean", "Sliding window", "Counting the work" | | 17 lines of code. Read before C2 |
| 4 | `src/starsearch/algorithms/rolling_median.py`: C2, `rolling_median` | CORE | 2026-12-14 | [Walkthrough C2](walkthroughs/2026-12-14-rolling_median.md); STUDY: "Binary search and a sorted window" | | 15 lines of code. Uses C1's helpers |
| 4a | `tests/test_detrend.py` | SUPPORTING | 2026-12-16 | Its own module docstring; [Walkthrough C3](walkthroughs/2026-12-16-detrend.md) | | Read before row 4b: the slow reference `reference_detrend`, the worked example, and the window's trade-off stated in numbers (a fast sine kept within 15%, a slow one mostly removed) |
| 4b | `src/starsearch/algorithms/detrend.py`: C3, `detrend` | CORE | 2026-12-16 | [Walkthrough C3](walkthroughs/2026-12-16-detrend.md); STUDY: "Removing drift: divide by a rolling median", "The window decides what is drift", "Never across a gap"; picture: `docs/learning/tools/detrend_before_after.py` | | 32 lines of code. Calls C2's `rolling_median` on each piece between gaps. The default window (2 days) is a real choice: be able to say what it keeps, what it removes, and what it bends |
| 4c | `tests/test_period.py` | SUPPORTING | 2026-12-23 | Its own module docstring; [Walkthrough C4](walkthroughs/2026-12-23-period.md) | | Read before row 4d: the two slow references, and the test that a real star's mistake became |
| 4d | `src/starsearch/algorithms/period.py`: C4, `find_period` | CORE | 2026-12-23 | [Walkthrough C4](walkthroughs/2026-12-23-period.md) | | 50 lines of code. Two ideas: a Fourier transform makes the shortlist, folding decides. Be able to say why eclipsing pairs come out at half, and how often it is right |
| 4e | `tests/test_fingerprint.py` | SUPPORTING | 2026-12-23 | Its own module docstring; [Walkthrough C5 and C6](walkthroughs/2026-12-23-fingerprint.md) | | Read before row 4f: the two slow references and what a fair fingerprint must not depend on |
| 4f | `src/starsearch/algorithms/fingerprint.py`: C5, `fingerprint`, and C6, `nearest` | CORE | 2026-12-23 | [Walkthrough C5 and C6](walkthroughs/2026-12-23-fingerprint.md) | | 26 lines of code. Six numbers a star, exact nearest neighbours. Be able to say what turning the waves back does, and why 43% against 15% by chance is a fair score and not a proud one |
| 5 | `src/starsearch/data/tic.py` | SUPPORTING | 2026-12-14 | Its "Approach and trade-offs" docstring; `docs/data/sources/tess.md` (TIC section) | | Why TIC values (2019, Gaia DR2, Bailer-Jones distances) are for linking and labelling, not the best distances |
| 6 | `src/starsearch/mapdata/base_catalogue.py` | SUPPORTING | 2026-12-14 (extended the same day: TIC fields, coverage, spectral-type fallback) | Its docstring; `docs/data/MAP_DATA.md` ("Distance uncertainty", "The base catalogue") | | The choices to defend: one best parallax (Gaia DR3 or Hipparcos, smaller relative error), the three distance classes, plain inversion with no prior, the temperature order (Gaia, TIC, colour formula, spectral-type estimate), and how a star is joined to the TIC (HIP, then Gaia ID, then position for bright stars) |
| 7 | `src/starsearch/mapdata/crossmatch.py` | SUPPORTING | 2026-12-14 | Its docstring; `docs/data/MAP_DATA.md` | | Why the radius grows with proper motion, and why the magnitude check applies only to visual bands |
| 8 | `src/starsearch/mapdata/spectral_type.py` | SUPPORTING | 2026-12-14 | Its docstring | | Why an estimate from the dwarf sequence is acceptable as a last resort, and why it is always labelled as an estimate |
| 9 | `src/starsearch/mapdata/pack.py` | SUPPORTING | 2026-12-14 | Its docstring; `docs/data/MAP_DATA.md` ("Files for the browser") | | Why one file per column, why NaN and 0 mean "none", why Gaia IDs travel as text |
| 10 | `src/starsearch/mapdata/lightcurve_files.py` | SUPPORTING | 2026-12-14 | Its docstring | | What the display copy keeps and loses (events shorter than one group are smoothed) |
| 11 | `web/src/lib/data/derive.test.ts` | SUPPORTING (raised from the default, PLUMBING, by the F1 worker: it holds the hand-worked numbers that say what the map's formulas must give) | 2026-12-14 | Its own header; STUDY: "Parallax, and how sure a distance is", "Galactic longitude, and the Around us map" | | Read before row 12: Sirius, Proxima Centauri and an unknown-distance star worked out by hand, and the check that does not reuse the formula (RA and Dec to Galactic coordinates, seen from above) |
| 12 | `web/src/lib/data/derive.ts` | SUPPORTING | 2026-12-14 | Its "Approach and trade-offs" and cost header | | The choices to defend: parsecs x 3.26156; position (-d sin l, -d cos l) with y down and height folded in; "unknown" never gets a depth even when the file holds a number; the colour ramp and the dot size rule |
| 13 | `web/src/lib/data/schema.ts` | SUPPORTING | 2026-12-14 | Its "Approach and trade-offs" and cost header; STUDY: "Check input at the boundary" | | Why every file is checked and refused rather than repaired; why category codes are read through `categories` and never by number; why a Gaia ID is text |
| 14 | `web/src/lib/data/catalogue.ts` | SUPPORTING | 2026-12-14 | Its "Approach and trade-offs" and cost header; STUDY: "Columns of typed arrays, not a list of objects" | | Why columns, why only five are fetched first, why views and not copies; the measured difference from a list of objects is in `web/e2e/F1/data.spec.ts` |
| 15 | `web/src/lib/render/lod.ts` | SUPPORTING | 2026-12-14 | Its "Approach and trade-offs" header; STUDY: "Level of detail: dust near the centre" | | Why a star closer than 24 px to the centre becomes dust unless it carries a label or is the chosen star, and why unknown-distance stars are exempt |
| 16 | `web/src/lib/render/marks.ts` | SUPPORTING | 2026-12-14 | Its "Approach and trade-offs" header; STUDY: "One draw call for thousands of stars" | | Sure is a filled dot, rough a hollow ring, unknown a faint dot on the outer ring; the glow rule; `placeOnScreen`, the one-line CPU rule the shader copies |
| 17 | `web/src/lib/render/scale.ts` | SUPPORTING | 2026-12-14 | Its "Approach and trade-offs" header; STUDY: "A scale bar and a ladder that agree with the camera" | | 1-2-5 "nice" lengths, the 60 to 150 px bar, the rings, and the log ladder from 1 to 10,000 light years |
| 18 | `web/src/lib/render/labels.ts` | SUPPORTING | 2026-12-14 | Its "Approach and trade-offs" header; STUDY: "Placing labels so none overlap" | | The stated rule: brightness first, then name; greedy placement right then left; skip on any overlap; the caps 12, 18 and 24 |
| 19 | `web/src/lib/portrait/portrait.test.ts` | SUPPORTING (raised from the default, PLUMBING, by the F4 worker: it holds the pictures worked out by hand and the comparison with the design's reference script) | 2026-12-15 | Its own header | | Read before row 20: the outline of a star with no width worked out cell by cell, the disc size rule, and what "the same figures give the same picture" is tested against | **Changed 2026-12-16 (F4b):** the live comparison with the design's script now covers only the parts that did not change (the grain and disc are switched back to the old form for it); the new grain and disc are checked against a slow BigInt version, known answers, and the grain's source is checked for maths-library calls |
| 20 | `web/src/lib/portrait/portrait.ts` | SUPPORTING | 2026-12-15 | Its header, which states the whole rule in a table, and its "Approach and trade-offs" | | The rule to be able to say aloud: colour from temperature, disc lo + (hi - lo) / 4 x (log10(radius) + 1) rows (lo 1.6, hi (rows - 1) / 2 - 0.6; 0.1 to 1,000 Suns span the picture), glow 0.35 + 0.45 x log10(luminosity + 1) rows, grain from the id only. Why a missing width is an outline and never a guessed disc, and the integer-only grain hash (FNV-1a of the id text, mixed with the cell, MurmurHash3 finaliser, divided by 2^32) | **Rule changed 2026-12-16 (F4b), on Wasim's answer of 2026-12-15:** the disc size (was 3.8 + 1.6 x log10(radius), capped at about 2.4 Suns in the panel) and the grain hash (was a Math.sin hash). The designer's reference script still has the old rules |
| 20a | `web/src/lib/portrait/slow-reference.mjs` | SUPPORTING (new in F4b, proposed by the F4b worker: it is the specification the fast version and `golden.json` are checked against, with the grain hash done in BigInt) | 2026-12-16 | Its "Approach and trade-offs" | | Read after row 20: the same rule written slowly, so that a mistake in the fast version cannot be shared. Why a 32-bit product is "multiply, keep the low 32 bits" |
| 21 | `web/src/lib/portrait/figures.ts` | SUPPORTING | 2026-12-15 | Its "Approach and trade-offs" | | Why NaN, zero and negative all become "unknown" in one place. Confirmed by the data lead on 2026-12-15: the 0 for Proxima Centauri is the TIC's own value (`lum` 0, `e_lum` 0), not a real luminosity, and no radius or luminosity can be zero or negative |
| 22 | `web/src/lib/portrait/words.ts` | SUPPORTING | 2026-12-15 | Its "Approach and trade-offs" | | Why every number is "about" and rounded, why a missing or estimated figure is said in words, and why a disc held at the largest size is called not to scale | **Changed 2026-12-16 (F4b):** "too big to draw to scale" now applies only beyond 1,000 Suns (was about 2.4 Suns in the panel), and "too small" only below 0.1 Suns |
| 23 | `web/src/components/portrait/Portrait.tsx` | SUPPORTING | 2026-12-15 | Its "Approach and trade-offs" | | Why the picture is text in a `<pre>` named by its alternative text, and why nothing in it moves |
| 24 | `web/src/lib/lightcurve/scales.ts` | SUPPORTING | 2026-12-15 | Its header (the rule) and "Approach and trade-offs" | | Why the brightness axis follows the data and always includes 100%, why nothing is clipped, and how the day and percentage labels are thinned |
| 25 | `web/src/lib/lightcurve/draw.ts` | SUPPORTING | 2026-12-15 | Its header and "Approach and trade-offs" | | The rule: one dot for every usable point, no line, no averaging; why that is the only rule that cannot hide a one-point dip |
| 26 | `web/src/lib/lightcurve/summary.ts` | SUPPORTING | 2026-12-15 | Its header and "Approach and trade-offs" | | What a gap is (more than 3 typical steps), the nearest-rank middle 9 in 10, why no dips or periods are named, and why the source line works out the dot spacing from the file |
| 27 | `web/src/components/panel/figures.test.ts` | SUPPORTING (raised from the default, PLUMBING, by the F3 worker: it pins the exact words, rounding and sources of every figure the panel shows, worked by hand on real fixture stars) | 2026-12-15 | Its own header | | Read before row 28: it says what "nothing invented is shown as measured" means, case by case: Algol, Betelgeuse, Rigel and Arcturus (no width or true brightness), Sirius (no true brightness), Proxima Centauri (a stored zero), Toliman (an estimated temperature and a close pair), a star of unknown distance |
| 28 | `web/src/components/panel/figures.ts` | SUPPORTING | 2026-12-15 | Its "Approach and trade-offs" | | The rule: a figure is shown only if the file holds it, and as exactly what it is; missing and impossible (zero or less) are both "not yet known", with the source "none yet". Two figures for a distance word (sure within about 10%, rough up to about a third); no number at all for an unknown distance; why the close-pair warning is a two-number list until the data has a flag |
| 29 | `src/starsearch/data/primary.py` | SUPPORTING | 2026-12-23 | Its "Approach and trade-offs" docstring | | Why five primary catalogues replaced one merged file; why the nearby stars come from a vetted census and not from every large parallax; how one star in two catalogues is kept from being drawn twice |
| 30 | `src/starsearch/mapdata/stellar_size.py` | SUPPORTING | 2026-12-23 | Its "Approach and trade-offs" docstring | | Luminosity from absolute magnitude and temperature, radius from the Stefan-Boltzmann law; why a giant's value is rough; why a white dwarf gets none |
| 31 | `src/starsearch/mapdata/deep.py` | SUPPORTING | 2026-12-23 | Its "Approach and trade-offs" docstring | | What "distance" means once space has stretched; why the cosmic web is a thin cone and not the whole sky; why a cut of our own must never look like structure |
| 32 | `web/src/lib/deep/scenes.ts` | SUPPORTING | 2026-12-23 | Its "Approach and trade-offs" header | | Which layer shows at which scale, and why the windows overlap |
| 33 | `web/src/lib/search/search.ts` | SUPPORTING | 2026-12-23 | Its "Approach and trade-offs" header | | A plain scan of 30,000 names and not a trie; why misspellings are not repaired |
| 34 | `src/starsearch/mapdata/distance.py` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" docstring | | Why a published error is not the real one; adding errors in quadrature; how we found 0.56 mas; what RUWE tells you |
| 35 | `src/starsearch/data/censuses.py` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" docstring | | Why Gaia misses close pairs; how a missing star is added without drawing one twice |
| 36 | `src/starsearch/mapdata/widths.py` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" docstring | | Five sources for one number and how to rank them; margins as factors; why a direct measurement still needs a second opinion |
| 37 | `src/starsearch/mapdata/calibrate.py` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" docstring | | Measuring your own error against something better, the habit behind every good evaluation |
| 38 | `src/starsearch/truth/score.py` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" docstring | | The difference between testing code and testing truth; what a benchmark can and cannot show |
| 39 | `tests/test_truth.py` | SUPPORTING (raised from the default: it is the specification of what "accurate" means here) | 2026-12-24 | Its "Approach and trade-offs" docstring | | Why a check that cannot fail is worth nothing, and how to prove yours can |
| 40 | `web/src/lib/space/frame.ts` | CORE | 2026-12-24 | [Any centre](walkthroughs/2026-12-24-any_centre.md) | | Places as x, y, z; brightness from somewhere else; how our own distance error turns into a wrong direction for somebody else |
| 41 | `web/src/lib/space/flight.ts` | CORE | 2026-12-24 | [Flight](walkthroughs/2026-12-24-flight.md) | | The shortest path when "short" depends on how far you are zoomed; hyperbolic functions; losing digits and how to keep them |
| 42 | `web/src/lib/space/planets.ts` | CORE | 2026-12-24 | [Where are the planets?](walkthroughs/2026-12-24-where_are_the_planets.md) | | Six numbers per orbit; Kepler's equation; Newton's method |
| 43 | `web/src/lib/space/engine.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | Keeping the frame loop out of the page framework; when not to draw |
| 44 | `web/src/lib/space/gl/points.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | One law of brightness and one exposure in place of layers switched on and off; unpacking on the graphics card |
| 45 | `web/src/lib/space/gl/discs.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | A galaxy as a solid you can fly round: sampling along the line of sight, and why a thin sheet fails edge-on |
| 46 | `web/src/lib/space/gl/backdrop.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | Volume rendering: adding up starlight while dust takes it away |
| 47 | `web/src/lib/space/gl/bodies.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | A ball with no triangles; limb darkening; granules |
| 48 | `web/src/lib/space/starlook.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | From temperature, size and light to a surface: which rules are real and where we bent them |
| 49 | `web/src/lib/space/arms.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | Measured arms on our side, a guess on the far one, and keeping the two apart |
| 50 | `web/src/lib/space/worlds.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | Poles and spins, so that day and night are right for the moment |
| 51 | `web/src/lib/space/camera.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | One camera from a planet to the oldest light; why the eye is subtracted in 64-bit numbers |
| 52 | `src/starsearch/mapdata/space.py` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" docstring | | Taking our own motion out of a redshift; a fair sample with no steps; a galaxy's tilt from its shape |
| 53 | `src/starsearch/mapdata/pictures.py` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" docstring | | Marking what nobody has photographed; averaging a map without losing pixels |
| 54 | `web/src/components/space/facts.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | Plain words worked out from numbers, and always saying what is drawn |
| 55 | `web/src/components/space/SpaceApp.tsx` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | Two ways of reading over one set of numbers |
| 56 | `web/src/lib/space/{space,shipped}.test.ts`, `tests/test_space.py` | SUPPORTING (raised from the default: they hold the outside answers) | 2026-12-24 | Their "Approach and trade-offs" headers | | Checking against somebody else's code; turning a sentence into a number and testing it |
| 57 | `web/src/lib/space/jump.ts`: C10, `planJump` | CORE | 2026-12-24 | [Walkthrough C10](walkthroughs/2026-12-24-jump.md) | | Even changes of scale, not of place; counting from the nearer end so that no digits are lost |
| 58 | `web/src/lib/open/fits.ts`: C11, `readFits` | CORE | 2026-12-24 | [Walkthrough C11](walkthroughs/2026-12-24-fits.md) | | How a FITS table is laid out; never believing a size that a file gives for itself |
| 59 | `web/src/lib/space/pilot.ts` and `pilot.test.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | Turning per pixel by height above the ground; zooming to the pointer with one formula; making "feels natural" testable |
| 60 | `web/src/lib/space/input.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | Many devices, a few wishes |
| 61 | `web/src/lib/space/gl/ball.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | A flattened ball by stretching space; why asking the card for sharpness flickers |
| 62 | `web/src/lib/space/gl/world.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | Blue air, red sunsets and pale edges from one rule; how dust, cloud and sea send light back |
| 63 | `web/src/lib/space/gl/star.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | The Sun's spots from a magnetic map; fading a pattern before it is finer than a pixel |
| 64 | `web/src/lib/space/gl/tiles.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | A few pages of a map too big to hold; giving up the one unseen for longest |
| 65 | `web/src/lib/space/gl/warp.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | What of the hyperdrive is data and what is show |
| 66 | `web/src/lib/space/gl/field.ts` and `field.ts`, `field.test.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | A photograph with its depth given back; why the stretch cannot be seen from home |
| 67 | `web/src/lib/space/interiors.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | How we know what nobody has seen, and saying how sure |
| 68 | `web/src/lib/open/table.ts` and `open.test.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | Guessing what columns mean and showing the guess; three kinds of distance |
| 69 | `web/src/components/space/OwnTable.tsx` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | Code that is fetched only when wanted; a file that never leaves the device |
| 70 | `src/starsearch/mapdata/worldmaps.py` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" docstring | | Cloud as what is whiter than the ground; slopes and not heights; tiles with rims |
| 71 | `src/starsearch/mapdata/deepfield.py` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" docstring | | Lining up a list with a picture that has no angles on it; sharing pixels between neighbours |
| 72 | `src/starsearch/mapdata/galaxyphotos.py` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" docstring | | Borrowed pictures, and saying so; finding stars that stand in the way |
| 73 | `tests/test_worldmaps.py`, `tests/test_open_tables.py` | SUPPORTING | 2026-12-24 | Their "Approach and trade-offs" docstrings | | Made-up pictures with a known answer; files written by somebody else's code |
| 74 | `src/starsearch/mapdata/moons.py` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | A path fitted to positions: why the fit starts with a month and grows, and why half the data is kept out |
| 75 | `web/src/lib/space/moons.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | An ellipse that turns, a sum of waves, and why clocks and orbits do not keep the same time |
| 76 | `web/src/lib/space/horizons.test.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | Tests whose answers come from outside: JPL's places and real eclipses |
| 77 | `web/src/lib/space/three/worlds.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | Three.js and WebGPU: a globe in patches that each wear their own picture; a camera brought to the world and not the other way |
| 78 | `web/src/lib/space/three/shade.ts` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | WGSL: the air added up along a line of sight, and where blue skies and red sunsets come from |
| 79 | `web/src/components/space/Timeline.tsx` | SUPPORTING | 2026-12-24 | Its "Approach and trade-offs" header | | A React component with Tailwind; state kept in two places, and why |
| 80 | `web/src/lib/space/models/population.ts`: C12, `family` | CORE | 2026-12-25 | [Walkthrough C12](walkthroughs/2026-12-25-population.md) | | Running a law backwards on an even random number; why a cluster's age decides its colour |
| 81 | `web/src/lib/space/models/recipe.ts` and `models.test.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | One model with a few handles, and which handle comes from a measurement, an average or a guess |
| 82 | `web/src/lib/space/models/show.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | Size on the screen as the only rule; an exposure set by the light in view |
| 83 | `web/src/lib/space/gl/galaxy.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | Walking along a line of sight, adding light and taking away what dust hides; why 12 samples can be as good as 44 ("Few samples, and still the right answer" in STUDY.md) |
| 84 | `web/src/lib/space/gl/hole.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | Following light backwards round a black hole, with one line of Einstein's; why a heavier hole has a cooler disc |
| 85 | `web/src/lib/space/gl/patient.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | Rough while you move, sharp when you stop: many samples averaged over time |
| 86 | `web/src/lib/space/stories.ts` and `stories.test.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | Facts that carry the sentence they rest on, and a test that holds each number to it |
| 87 | `web/src/components/space/Wonders.tsx` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | A small game whose score never leaves the browser |
| 88 | `src/starsearch/mapdata/measured.py` and `tests/test_measured.py` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header; [gaia.md, "Black holes"](../data/sources/gaia.md) | | Matching two lists by place without marrying neighbours; five angles of an orbit turned into two directions in space; why one orbit on the sky has a mirror twin |
| 89 | `web/src/lib/space/models/measured.ts` and `measured.test.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | From a cluster's weight and age to its number of stars; a star's place on its orbit on any day |
| 90 | `src/starsearch/mapdata/nebulae.py` and `tests/test_nebulae.py` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header; [nebulae.md](../data/sources/nebulae.md) | | Choosing between ten lists that disagree; why a thing without a good distance is left out; why an empty answer must be refused |
| 91 | `src/starsearch/mapdata/neighbours.py` and `tests/test_neighbours.py` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header; [neighbours.md](../data/sources/neighbours.md) | | Deciding by place, not by name, that two entries are one galaxy; adding to a list without breaking old links |
| 92 | `web/src/lib/space/models/pair.ts`: C13, `fitPair` | CORE | 2026-12-25 | [Walkthrough C13](walkthroughs/2026-12-25-pair.md) | | Guess, work out the light, compare, improve: how one dot holds the shape of two stars |
| 93 | `web/src/lib/space/models/pair.test.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | Slow checks nobody can doubt: counting squares, adding up a volume, finding a made-up pair again |
| 94 | `web/src/lib/space/living.ts` and `living.test.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | Which sides of a star are dark, from how its light goes up and down; why nothing finer can be known |
| 95 | `web/src/lib/space/gl/pair.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | Two stars pulled out of shape by each other; finding a surface by walking towards it |
| 96 | `web/src/lib/space/models/clouds.ts` and `clouds.test.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | Three kinds of cloud from their stories; how a star's heat decides between green-blue and red |
| 97 | `web/src/lib/space/gl/gas.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | A cloud with no surface: adding light through a volume, and dust that hides what is behind |
| 98 | `web/src/lib/space/sharpness.ts` and `sharpness.test.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | Going down is easy to decide and going up needs a try; waiting longer after each failure |
| 99 | `web/src/components/space/LightStrip.tsx`, `lightwords.ts`, `life.ts`, `cloudcard.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | Words made from the same numbers as the picture, so that the two cannot disagree |
| 100 | `src/starsearch/mapdata/feeding.py` and `tests/test_feeding.py` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header; [feeding.md](../data/sources/feeding.md) | | Weighing a black hole by the speed of its star; checking typed numbers against a law instead of against themselves |
| 101 | `src/starsearch/mapdata/guide.py` and `tests/test_guide.py` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header; [guide.md](../data/sources/guide.md) | | Matching by number and not by place; why a quotation beats a summary; asking a busy server politely |
| 102 | `web/src/lib/guide/sky.ts` and `web/src/lib/guide/sky.test.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header; STUDY: "Why the stars rise four minutes earlier each day", "Magnitudes, and why a big galaxy is hard to see" | | From a place among the stars to a height over your own horizon; what is left out, and how far off that may be; frozen answers from Astropy as the judge |
| 103 | `web/src/lib/guide/cite.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header; [guide.md](../data/sources/guide.md) | | From a source label in the data to a paper; BibTeX |
| 104 | `web/src/lib/guide/tonight.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | A night that begins and ends by the Sun's depth; a place guessed without asking |
| 105 | `web/src/lib/guide/quiz.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | When two measurements are far enough apart to call one of them larger: errors as factors, added as squares of logarithms |
| 106 | `web/src/lib/guide/kinds.ts` and `web/src/lib/guide/missions.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | Rules on measured numbers in place of lists of examples |
| 107 | `web/src/lib/guide/near.ts`, `web/src/lib/guide/pairs.ts` and `web/src/lib/guide/guide.test.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | A plain scan of every place, because it takes milliseconds; two stars of one pair whose distances disagree; what a table that thinks of one star says wrongly of two |
| 108 | `web/src/lib/guide/articles.ts`, `web/src/lib/guide/subject.ts` and `web/src/lib/guide/logbook.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | Many small files found by a hash; one question asked of a dozen kinds of targets; reading back what may have been tampered with |
| 109 | `web/src/components/guide/CardTabs.tsx`, `web/src/components/guide/Logbook.tsx`, `web/src/components/guide/Watcher.tsx` and `web/src/components/guide/sources.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header; [space.md, "The guide"](../product/specs/space.md) | | A part of the page fetched after the first picture; a watcher that needs nobody else to know about missions |
| 110 | `web/src/lib/space/feeding.ts` and `feeding.test.ts` | SUPPORTING | 2026-12-25 | Its "Approach and trade-offs" header | | From nine measured numbers to a star, a stream and a disc; colours that go by what is in view, because no screen can show the true range |
| 111 | `web/src/components/space/Face.tsx`, `Card.tsx`, `Voyage.tsx` and `look.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header | | A page that loads its controls after its first picture; one thing asked of the reader at a time |
| 112 | `web/src/components/space/aura.ts` and `readings.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header | | A colour and three numbers that come from the measurements, not from a designer |
| 113 | `web/src/components/space/depth.ts` and `depth.test.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header | | A logarithmic scale from the Earth to the oldest light, on which each step is about as long as the last |
| 114 | `web/src/components/guide/Atlas.tsx`, `Happening.tsx` and `web/src/lib/guide/wonders.ts`, `progress.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header | | Progress that is kept in the browser only, and a next step chosen by distance |
| 115 | `web/src/lib/guide/events.ts` and `experience.test.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header | | Why a meteor shower comes back at an angle of the Earth's orbit and not at a date |
| 116 | `web/src/components/space/voice.ts`, `sound.ts` and `voice.test.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header | | Sound made from measured numbers with the browser's own audio parts |
| 117 | `web/src/components/space/crowd.ts` and `crowd.test.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header | | Empty, usual and never looked at: three things that all look black |
| 118 | `src/starsearch/mapdata/dust.py`, `web/src/lib/space/dust.ts` and `tests/test_dust.py` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [dust.md](../data/sources/dust.md) | | Packing numbers that differ a thousandfold into one byte; adding up dust along a line |
| 119 | `src/starsearch/mapdata/density.py`, `web/src/lib/space/crowding.ts`, `tests/test_density.py` and `crowding.test.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [density.md](../data/sources/density.md); STUDY: "Empty, or not looked at" | | How to tell a void from the edge of a survey |
| 120 | `web/src/lib/space/startiles.ts` and `startiles.test.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; STUDY: "Loading only the stars you could see" | | An octree, and why a dark box may be skipped whole |
| 121 | `web/src/lib/space/gl/steady.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; STUDY: "Keeping the last picture" | | A sharp turning picture for a sixth of the work |
| 122 | `web/src/lib/space/gl/milky.ts`, `gl/baked.ts` and `galactic.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header | | The Milky Way as a body one flies through: which part is measured and which is a guess; working out once what never changes |
| 123 | `web/src/lib/space/gl/web.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header | | Glow, hollows and the hatched veil of the unknown |
| 124 | `web/src/lib/space/systems.ts` and `systems.test.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header | | A planet's place from the length of its year, and what is not known about its orbit |
| 125 | `web/src/lib/space/voids.ts` and `voids.test.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [voids.md](../data/sources/voids.md) | | Which empty room a place is in, and why two of the balls in the list are wrong about us |
| 126 | `web/src/lib/space/galaxytiles.ts` and `galaxytiles.test.ts` (in place of `outer.ts`) | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [galaxy-cubes.md](../data/sources/galaxy-cubes.md) | | A link that outlives the files it points into; a number too long for JavaScript; what comes from an address is compared and never made into a file's name |
| 127 | `web/src/lib/space/models/faces.ts` and `faces.test.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [galaxy-shapes.md](../data/sources/galaxy-shapes.md) | | Answers that carry how sure they are, and a model that guesses only the rest |
| 128 | `web/src/lib/space/tree.ts`: C14, `grow` and `walk`, and `tree.test.ts` (PLUMBING) | CORE | 2026-12-26 | [Walkthrough C14](walkthroughs/2026-12-26-tree.md); STUDY: "A tree of balls" | | Ruling out a crowd with one question, so that a million things answer within one picture |
| 129 | `web/src/lib/space/pointing.ts` and `pointing.test.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; STUDY: "A tree of balls" | | What can be seen can be meant: keeping the best dozen without making an object for each of a million |
| 130 | `src/starsearch/mapdata/startiles.py` and `tests/test_startiles.py` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [star-tiles.md](../data/sources/star-tiles.md) | | An octree: cutting space into cubes that each keep their brightest, so that two million stars load only where they can be seen; matching two lists by moving stars to the same date |
| 131 | `src/starsearch/mapdata/voids.py` and `tests/test_voids.py` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [voids.md](../data/sources/voids.md) | | Checking a published list against data of our own, and leaving out what fails; putting old distances on today's scale |
| 132 | `src/starsearch/data/gaiajobs.py`, `src/starsearch/data/gaiastars.py` | PLUMBING | 2026-12-26 | Their headers | | Asking a busy archive for millions of rows, in slices that are cut in two when they take too long |
| 133 | `src/starsearch/mapdata/galaxyshapes.py` and `tests/test_galaxyshapes.py` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [galaxy-shapes.md](../data/sources/galaxy-shapes.md) | | Joining two lists by place on the sky, and working out how often a match is chance; from an ellipse on a photograph to a disc in space |
| 134 | `src/starsearch/mapdata/systems.py` and `tests/test_systems.py` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [far-planets.md](../data/sources/far-planets.md) | | Reading several papers into one kind of row; how warm a dark ball gets at a distance from its star; checking data from two sources with Kepler's third law |
| 135 | `src/starsearch/data/gaiafind.py` | PLUMBING | 2026-12-26 | Its header | | Asking for many places at once, and picking the star that is meant |
| 136 | `src/starsearch/mapdata/nasaplanets.py` and `tests/test_nasaplanets.py` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [far-planets.md](../data/sources/far-planets.md) | | Joining two lists that disagree, and deciding which one wins for which number; telling a measurement from a rule of thumb; the usual light of a star from its weight |
| 137 | `src/starsearch/mapdata/galaxyfaces.py` and `tests/test_galaxyfaces.py` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [galaxy-shapes.md](../data/sources/galaxy-shapes.md) | | When to believe what a trained program says: checking it against known answers, and keeping its doubt beside each answer; a step that can be run twice |
| 138 | `src/starsearch/data/datalab.py` | PLUMBING | 2026-12-26 | Its header | | An error that comes with "200 OK" |
| 139 | `src/starsearch/data/galaxylists.py` | PLUMBING | 2026-12-26 | Its header | | A number with 20 digits does not fit in a float |
| 140 | `src/starsearch/mapdata/galaxylist.py` and `tests/test_galaxylist.py` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [galaxy-cubes.md](../data/sources/galaxy-cubes.md) | | Joining lists that overlap: when two rows are one thing, and whose word counts. Measuring how far off a survey is by what it shares with another |
| 141 | `src/starsearch/mapdata/galaxytiles.py` and `tests/test_galaxytiles.py` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; the same page | | Filling gaps by borrowing whole examples instead of averages, and saying so in a flag |
| 142 | `web/src/lib/space/models/gaps.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header | | Filling in the size and tilt that nobody measured, always the same way, and marking it as a guess |
| 143 | `web/src/lib/space/measure.ts` and `measure.test.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; STUDY: "A little in each picture, the mouse first" | | Timing a card that works later than the page; why the slowest in twenty says more than the average |
| 144 | `web/src/lib/space/gl/crowd.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; STUDY: "A little in each picture, the mouse first" | | Drawing only the front of a sorted list, and doing the rest of the sorting a slice at a time |
| 145 | `web/src/lib/space/galaxies.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header | | Fetching how a thing looks only when it would be more than a point; one number for each of a million things without a list |
| 146 | `src/starsearch/mapdata/dustnear.py` and `tests/test_dustnear.py` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [dust-near.md](../data/sources/dust-near.md) | | Cutting a block into bricks, so that empty space costs nothing, and joining two maps without a seam |
| 147 | `src/starsearch/mapdata/galaxystars.py` and `tests/test_galaxystars.py` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [far-stars.md](../data/sources/far-stars.md) | | Where a line of sight meets a leaning disc; how a beating star tells its distance; when a survey's edge would pass for the shape of a galaxy |
| 148 | `src/starsearch/data/farstars.py`, `src/starsearch/mapdata/farnames.py` | PLUMBING | 2026-12-26 | Their headers | | Cutting a question so that a busy archive answers it |
| 149 | `web/src/lib/space/finedust.ts` and `finedust.test.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [dust-near.md](../data/sources/dust-near.md) | | Laying a finer map over a wide one so that no edge shows; why a plain block can beat a table of bricks |
| 150 | `web/src/lib/space/farstars.ts`, `farnames.ts` and `farstars.test.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [far-stars.md](../data/sources/far-stars.md) | | Why the eye is taken from the middle of the far galaxy before anything goes to the graphics card (32-bit numbers and 2.4 million light years); how a link can outlive a rebuild of the files |
| 151 | `src/starsearch/mapdata/famousquasars.py`, `tests/test_famousquasars.py`, `web/src/lib/space/famousquasars.test.ts` and `quasarstories.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [famous-quasars.md](../data/sources/famous-quasars.md) | | Why a name is matched by place and distance; why the file keeps a number and a way, not a row |
| 152 | `src/starsearch/mapdata/quasarnames.py` | PLUMBING | 2026-12-26 | Its header | | The difference between a measured and an estimated weight |
| 153 | `web/scripts/glitches.mjs` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header | | Finding a visual fault by numbers: a page whose clock we move by hand gives the same film each time, and a picture that differs from both its neighbours is a blink |
| 154 | `web/src/components/space/Places.tsx` and `placelist.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header | | Giving a big thing places of its own, so that seeing it whole is a beginning and not the end |
| 155 | `src/starsearch/mapdata/planetnames.py` and `tests/test_planetnames.py` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [planet-names.md](../data/sources/planet-names.md) | | How an official name is told from a catalogue number when the source does not mark it; why far stars are asked about by a list and not all |
| 156 | `web/src/lib/space/models/invented.ts` and `invented.test.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; STUDY: "A world from dice" | | Billions of stars that take no memory, because each is worked out from where it stands |
| 157 | `web/src/lib/space/planetnames.ts` and `planetnames.test.ts` | SUPPORTING | 2026-12-26 | Its "Approach and trade-offs" header; [planet-names.md](../data/sources/planet-names.md) | | One thing with many names: which of them is its title, which only finds it |
| 158 | `web/src/lib/space/models/spots.ts` and `spots.test.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header | | Finding a place that fits a wish by trying places in a fixed order |
| 159 | `web/src/lib/space/models/farthest.ts` and `farthest.test.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header | | From four measured numbers to a model, and saying which part is a guess |
| 160 | `src/starsearch/mapdata/heart.py` and `tests/test_heart.py` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header; [heart.md](../data/sources/heart.md) | | How a fitted orbit is checked against sightings it must explain, so that no angle can be read the wrong way round |
| 161 | `web/src/lib/space/models/heart.ts` and `heart.test.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header | | Weighing something nobody can see, by the stars that go round it |
| 162 | `web/src/lib/guide/tales.ts` (tested in `experience.test.ts`) | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header | | One story kept in one place, and a thing named by its number instead of its row |
| 163 | `src/starsearch/mapdata/moregalaxies.py` and `tests/test_moregalaxies.py` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header; [more-galaxies.md](../data/sources/more-galaxies.md) | | How to notice that a trusted list has holes; joining two lists without counting anything twice or moving a row |
| 164 | `web/src/lib/space/models/quasars.ts` and `quasars.test.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header; [quasar-looks.md](../data/sources/quasar-looks.md) | | Why a jet that flies at us looks a thousand times brighter than the same jet from the side |
| 165 | `web/src/lib/space/models/portraits.ts` and `portraits.test.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header | | What a photograph knows of a thing in space, and from which side it stops being true |
| 166 | `src/starsearch/mapdata/ownphotos.py` and `tests/test_ownphotos.py` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header; [own-photos.md](../data/sources/own-photos.md) | | From raw light to a picture: sky, burnt middles, stars that stand in front, and one curve for all |
| 167 | `src/starsearch/mapdata/spoken.py` and `tests/test_spoken.py` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header | | A number for matching and a name for people, and where one is turned into the other |
| 168 | `web/src/lib/space/models/placed.ts` and `placed.test.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header; [galaxy-places.md](../data/sources/galaxy-places.md) | | A direction is measured and a depth is not: how a thin disc gives the missing number, and when it cannot |
| 169 | `src/starsearch/mapdata/supernovae.py` and `tests/test_supernovae.py` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header | | Matching by name and then checking by place, because either alone goes wrong |
| 170 | `web/src/components/space/realplaces.ts` and `realplaces.test.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header | | Saying in one breath what was measured and what we made up, where both stand in one picture |
| 171 | `web/src/lib/space/models/wrecks.ts` and `wrecks.test.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header | | How three rings in space are found from a flat picture and the time their light took |
| 172 | `web/src/lib/space/models/spun.ts` and `spun.test.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header | | Why a star that spins fast is wide, cool and dark at its waist |
| 173 | `src/starsearch/mapdata/starheat.py` and `tests/test_starheat.py` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header; [star-heat.md](../data/sources/star-heat.md) | | Why colour fails for hot stars, how dust is told from heat, and leaving one out to see how good a rule is |
| 174 | `src/starsearch/mapdata/planetlimits.py` and `tests/test_planetlimits.py` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header; [far-planets.md](../data/sources/far-planets.md) | | Why "not heavier than" is not a weight, and how one flag in a table can turn a small world into a giant |
| 175 | `web/src/lib/guide/clash.test.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header | | How a test reads plain sentences to catch a card that contradicts itself |
| 176 | `web/src/lib/space/models/sites.ts` and `sites.test.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header | | From an angle on the sky to a width in light years, and what a card must say when a number is a usual one and not its own |
| 177 | `web/src/lib/space/models/worn.ts`, `worn.test.ts` and `web/src/lib/space/gl/worn.ts` | SUPPORTING | 2026-12-27 | Their "Approach and trade-offs" headers | | How one flat photograph gets a depth: the outline blown up with Poisson's equation, and light shared out along each line so that the sum stays what was measured |
| 178 | `web/src/lib/space/models/king.ts` and `king.test.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header | | How a cluster's two measured widths fix where all its stars stand |
| 179 | `src/starsearch/mapdata/nebulaphotos.py` and `tests/test_nebulaphotos.py` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header; [nebula-photos.md](../data/sources/nebula-photos.md) | | How a star is told from a knot of gas, and why light of one colour shows a cloud without its stars |
| 180 | `web/src/lib/space/models/gasdisc.ts` and `gasdisc.test.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header | | How the look of a flat disc on the sky gives its tilt in space, and what a width on the sky says beside the star's own |
| 181 | `src/starsearch/mapdata/nearphotos.py` and `tests/test_nearphotos.py` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header; [own-photos.md](../data/sources/own-photos.md) | | How two poor pictures make one good one: detail from one, brightness from the other |
| 182 | `src/starsearch/mapdata/moreclouds.py` and `tests/test_moreclouds.py` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header; [nebulae.md](../data/sources/nebulae.md) | | Five ways to a distance where Gaia is blind (how fast a shell grows, radio parallax, all the light of a star, dust in front of stars, the stars of a cluster), and which of them can be off by a third | |
| 183 | `web/src/lib/space/models/helium.ts` and `helium.test.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header; [star-clusters.md](../data/sources/star-clusters.md) | | How two counts, a ratio of colours and a ratio to the giants, become the blue stars of an old cluster |
| 184 | `web/src/lib/space/models/turned.ts` and `turned.test.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header | | How a flat photograph of something round gives back the inside: peeled like an onion, from the rim inwards |
| 185 | `web/src/lib/space/millions.ts` and `millions.test.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header | | Why a card can add up millions of stars faster than it can draw them as points, and how one times a card that works later than the page |
| 186 | `web/src/lib/space/models/otherworlds.ts`, `otherworlds.test.ts` and `web/src/lib/space/gl/otherworlds.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header; [planet-faces.md](../data/sources/planet-faces.md) | | How heat alone says which clouds a planet can have, why some have an endless day, and how to test a drawing nobody can compare with a photograph |
| 187 | `src/starsearch/mapdata/doubles.py`, `tests/test_doubles.py`, `web/src/lib/space/models/doubles.ts` and `doubles.test.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header; [double-stars.md](../data/sources/double-stars.md) | | How seven numbers describe an orbit in space, and how Kepler's third law weighs two stars and so finds a wrong distance |
| 188 | `web/src/lib/space/gl/queue.ts` and `queue.test.ts` | SUPPORTING | 2026-12-27 | Its "Approach and trade-offs" header | | How the page learns when the card is done with a picture, and why it must not hand over more than the card can take |

Planned modules get a row when the package that writes them starts.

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
| `src/starsearch/algorithms/detrend.py` | CORE | Drift removal: what counts as drift, gaps, and dividing by the trend. Written 2026-12-16 (C3) |
| `tests/test_detrend.py` | SUPPORTING | Specification and slow reference for a CORE module |
| `src/starsearch/algorithms/period.py` | CORE | How often a star's light repeats, and whether to believe it. Written 2026-12-23 (C4) |
| `src/starsearch/algorithms/fingerprint.py` | CORE | What "stars like this" means: six numbers and exact nearest neighbours. Written 2026-12-23 (C5, C6) |
| `tests/test_period.py`, `tests/test_fingerprint.py` | SUPPORTING | Specifications and slow references for CORE modules |
| `src/starsearch/data/primary.py` | SUPPORTING | Which stars are on the map, taken from the catalogues themselves |
| `src/starsearch/data/planets.py` | PLUMBING | Joins known planets to our stars by catalogue number |
| `src/starsearch/mapdata/stellar_size.py` | SUPPORTING | Width and true brightness, and which source wins |
| `src/starsearch/mapdata/deep.py` | SUPPORTING | Everything beyond the stars, and what distance means there |
| `src/starsearch/mapdata/distance.py` | SUPPORTING | The realistic error of a parallax, and which measurement wins |
| `src/starsearch/data/censuses.py` | SUPPORTING | The neighbours Gaia missed, and not drawing one twice |
| `src/starsearch/mapdata/widths.py` | SUPPORTING | Which width to show, and its margin |
| `src/starsearch/mapdata/calibrate.py` | SUPPORTING | Where the margins come from |
| `src/starsearch/truth/score.py` | SUPPORTING | What we show, checked against outside measurements |
| `tests/test_truth.py` | SUPPORTING | The specification of "accurate", with errors put in on purpose |
| `src/starsearch/data/angular.py`, `src/starsearch/truth/__init__.py`, `benchmarks.py` | PLUMBING | Fetches diameters; freezes the outside measurements |
| `tests/test_distance.py`, `test_censuses.py`, `test_widths.py`, `test_calibration.py` | PLUMBING | Hand-worked checks of the above |
| `web/src/components/scorecard/*`, `web/src/app/claims.ts`, `web/scripts/smoke.mjs` | PLUMBING | The accuracy page, the finder of strong sentences, the check of a deployed address |
| `src/starsearch/mapdata/light.py`, `check_periods.py` | PLUMBING | Runs C4 to C6 over every star; compares the periods with published ones |
| `tests/test_primary.py`, `test_planets.py`, `test_stellar_size.py`, `test_deep.py`, `test_light.py` | PLUMBING | Offline tests of the above |
| `web/src/lib/deep/scenes.ts`, `web/src/lib/search/search.ts` | SUPPORTING | What shows at each scale; how a typed name finds a thing |
| `web/src/lib/deep/{deep,index}.ts`, `web/src/lib/render/deepgl.ts`, `web/src/lib/search/{build,index}.ts`, `web/src/lib/data/{planets,folds}.ts`, `web/src/lib/matches/*`, `web/src/components/{deep,search,matches}/*` | PLUMBING | Reads and draws the outer universe, the search box, planets, folded light and matches |
| `docs/learning/tools/detrend_before_after.py` | PLUMBING | Draws the before-and-after picture for C3; changes no result |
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
| `web/src/lib/data/types.ts`, `source.ts`, `stamp.ts`, `sidefiles.ts`, `index.ts`, `testing.ts` | PLUMBING | Shared types and the error class; the same-origin fetcher with a byte cap; fingerprints in data addresses, so that a browser may keep a file for a year; readers for `light_features.json`, `matches.json` and `lightcurves/index.json`; re-exports; test helpers (F1) |
| `web/src/lib/data/*.test.ts` (other than `derive.test.ts`), `web/e2e/F1/data.spec.ts` | PLUMBING | Boundary checks with malformed, truncated and oversized files; the browser, policy and speed tests (F1) |
| `web/src/lib/render/lod.ts`, `marks.ts`, `scale.ts`, `labels.ts` | SUPPORTING | The rules that decide what a visitor sees: dust near the centre, the three marks and the glow, the scale bar and ladder, and which labels are drawn (F2, 2026-12-14) |
| `web/src/lib/render/camera.ts`, `buffers.ts`, `shaders.ts`, `gl.ts`, `fallback2d.ts`, `index.ts` and `web/src/components/map/*` | PLUMBING | The camera, the graphics-card buffers and shaders, the Canvas 2D fallback, and the page parts (F2) |
| `web/src/lib/pick/*`, `web/src/components/panel/*` (other than `figures.ts` and `figures.test.ts`), `web/e2e/F3/*` | PLUMBING | The picking grid and its tests against a brute-force search, the picker that ties it to the map, the star panel, the picking layer and the hover card, and the browser tests (F3, 2026-12-15). No CORE code: nothing here compares, ranks or matches stars by their light |
| `web/src/components/panel/figures.ts`, `figures.test.ts` | SUPPORTING | The words, rounding and sources of every figure in the star panel, and the specification of them (F3, 2026-12-15) |
| `web/src/lib/render/*.test.ts`, `web/e2e/F2/*` | PLUMBING | Unit and browser tests for the renderer (F2). They hold hand-worked numbers for Sirius and Proxima; Wasim may raise them |
| `pyproject.toml`, `.github/workflows/ci.yml`, `.gitignore`, `.gitattributes` | PLUMBING | Build and CI configuration; no tier line needed |

## Tier changes

Newest first. Date, file, old tier, new tier, who decided, why.
- **2026-12-27** `models/otherworlds.ts`, its test and `gl/otherworlds.ts`, new: SUPPORTING (they decide what planets of other
  stars look like). Proposed by the data thread; Wasim to confirm or raise.
- **2026-12-27** `nearphotos.py` and its test, new: SUPPORTING (they decide what our four widest neighbours look like).
  Proposed by Claude; Wasim to confirm or raise.
- **2026-12-27** `gasdisc.ts` and its test, new: SUPPORTING (they decide the disc of gas round nine stars from published
  numbers). Proposed by the experience work; Wasim to confirm or raise.
- **2026-12-27** `planetlimits.py` with its test and `clash.test.ts`, new: SUPPORTING (they decide what a planet weighs, and
  that no fact contradicts its card). Proposed by Claude; Wasim to confirm or raise.
- **2026-12-27** `spun.ts` and its test, new: SUPPORTING (they decide the shape of eight stars from published
  measurements). Proposed by Claude; Wasim can change it.
- **2026-12-27** `doubles.py`, `doubles.ts` and their tests, new: SUPPORTING (they decide where a second star stands and what
  it is like). Proposed by the data thread; Wasim to confirm.
- **2026-12-27** `starheat.py` and its test, new: SUPPORTING (they decide how hot, wide and bright a star is). Proposed by
  Claude; Wasim to confirm or raise.
- **2026-12-27** `realplaces.ts` and its test, new: SUPPORTING (they decide what the card says is real). Proposed by Claude;
  Wasim to confirm or raise.

- **2026-12-27** `supernovae.py` and `placed.ts` with their tests, new: SUPPORTING (the first decides which galaxy a
  star blew up in, the second where in it a place stands). Proposed by Claude; Wasim to confirm or raise.
- **2026-12-27** `moreclouds.py` with its test, new: SUPPORTING (it decides where famous clouds stand and
  whose distance is taken). Proposed by the experience thread; Wasim to confirm.
- **2026-12-27** `nebulaphotos.py` with its test, new: SUPPORTING (it decides what a nebula looks like, and which
  light is a star's). Proposed by the experience thread; Wasim to confirm or raise.
- **2026-12-27** `ownphotos.py` and `spoken.py` with their tests, new: SUPPORTING (the first decides what a galaxy
  looks like and corrects 69 tilts, the second what a card is called). Proposed by Claude; Wasim to confirm or raise.
- **2026-12-26** `famousquasars.py` and its two tests, new: SUPPORTING (they decide which point of the map gets
  a famous name). `quasarnames.py`, new: PLUMBING. Proposed by Claude; Wasim to confirm or raise.
- **2026-12-26** `galaxystars.py` and its test, new: SUPPORTING (they decide where a star of another
  galaxy is drawn). `farstars.py` and `farnames.py`, new: PLUMBING. Proposed by Claude; Wasim to confirm or raise.
- **2026-12-26** `src/starsearch/data/surveys.py` is gone, with the files `cosmos.bin`, `quasars.bin` and
  three beside them: the galaxies in cubes (`galaxytiles.py`) took their place, and `galaxylists.py`
  asks the surveys now. The checks on those files moved to `test_galaxytiles.py`.
- **2026-12-26** `dustnear.py` and its test, new: SUPPORTING. Proposed by Claude; Wasim to confirm
  or raise.
- **2026-12-26** `density.py` counts anew from the cubes, each part of the sky by the survey that
  looked at it, so the south is known too. Worth learning: a survey's own habits can pass for
  empty space, and a test for drift with distance shows it.
- **2026-12-26** `galaxylist.py`, `galaxytiles.py` and their tests, new: SUPPORTING (they decide
  which galaxies there are and how far). `galaxylists.py`, new: PLUMBING, it only asks and reads.
  Proposed by Claude; Wasim to confirm or raise.
- **2026-12-26** `galaxyfaces.py` and its test, new: SUPPORTING (they decide what kind a galaxy is drawn
  as, and when a program's judgement counts). `datalab.py`, new: PLUMBING. Proposed; Wasim to confirm
  or raise.
- **2026-12-27** `moregalaxies.py` and its test, new: SUPPORTING (they decide which galaxies are on the
  map and how far). Proposed; Wasim to confirm or raise.
- **2026-12-26** `planetnames.py` and its test, new: SUPPORTING (they decide which name a visitor reads for a
  planet or its star). Proposed; Wasim to confirm or raise.
- **2026-12-26** `nasaplanets.py` and its test, new: SUPPORTING (they decide which planets exist on the
  map, and which of their numbers count as measured). Proposed; Wasim to confirm or raise.
- **2026-12-26** `systems.py` and its test, new: SUPPORTING (they decide which far planets exist on the
  map, and round which star). `gaiafind.py`, new: PLUMBING. Proposed; Wasim to confirm or raise.
- **2026-12-26** `galaxyshapes.py` and its test, new: SUPPORTING (they decide how wide a galaxy is drawn
  and how it leans). Proposed; Wasim to confirm or raise.
- **2026-12-26** `startiles.py`, `voids.py` and their tests, new: SUPPORTING (they decide which stars
  and voids a visitor sees). `gaiajobs.py` and `gaiastars.py`, new: PLUMBING (they ask and keep
  answers, and change none). Proposed; Wasim to confirm or raise.
- **2026-12-25** `web/src/lib/space/feeding.ts` and its test, new: SUPPORTING (they decide what a feeding
  black hole looks like). No CORE code. Proposed by the worker; Wasim to confirm or raise.
- **2026-12-26** The new page: `components/space/` (`Face`, `Card`, `Rail`, `Readings`, `Voyage`, `aura`, `depth`,
  `look`, `progress`, `readings`), `components/guide/` (`Atlas`, `Happening`) and `lib/guide/` (`events`,
  `progress`, `wonders`, `experience.test`). SUPPORTING where they decide what a visitor is told;
  `Rail.tsx`, `Readings.tsx`, `Happening.tsx`, `progress.ts` of the page are PLUMBING. No CORE code. Proposed by the
  agent that wrote them; Wasim to confirm or raise.
- **2026-12-25** `feeding.py` and `test_feeding.py`, new: SUPPORTING (they decide which feeding black
  holes exist on the map, and where). No CORE code. Row 100, because two open branches use 92 to 99.
  Proposed by the worker; Wasim to confirm or raise.
- **2026-12-25** `neighbours.py` and `test_neighbours.py`, new: SUPPORTING (they decide which dwarf
  galaxies exist on the map, and what 7,600 others are called). No CORE code. Proposed by the worker;
  Wasim to confirm or raise.
- **2026-12-25** The guide, new files: `guide.py`, `lib/guide/` and `components/guide/`. SUPPORTING where
  they decide what a visitor is told; `nicknames.ts`, `world.testing.ts`, `state.ts`, `index.ts`,
  `PlacePicker.tsx`, `Tonight.tsx` and `tests/test_http.py` are PLUMBING. No CORE code. Proposed by
  the agent that wrote them; Wasim to confirm or raise. The "reviewed by Wasim" column is left empty.
- **2026-12-25** `nebulae.py` and `test_nebulae.py`, new: SUPPORTING (they decide which clouds exist
  on the map, and where). No CORE code. Proposed by the worker; Wasim to confirm or raise.
- **2026-12-25** New files of the first new catalogues. `measured.py`, `test_measured.py`,
  `measured.ts` and `measured.test.ts`: SUPPORTING (they decide numbers a visitor reads).
  No CORE code. Proposed by the worker; Wasim to confirm or raise.
- **2026-12-24** The 3D view (rows 40 to 56): new files. `frame.ts`, `flight.ts` and `planets.ts`:
  CORE, because each is a short idea worth being able to explain, with a slow reference or an
  outside answer to check it. The drawing and the words: SUPPORTING. Wasim to confirm or raise.
  The "reviewed by Wasim" column is left empty.
- **2026-12-23** The matching engine (C4, C5, C6), the full star list, the outer universe,
  search and matches: new files, tiers as in the table above, proposed by the agent that
  wrote them. `period.py` and `fingerprint.py`: CORE (the folder default). Wasim to confirm
  or raise. The "reviewed by Wasim" column is left empty.

- **2026-12-16** CORE change C3 (drift removal), new files, proposed by the C3 worker.
  `src/starsearch/algorithms/detrend.py`: CORE (the folder default, and an idea an
  interviewer would expect Wasim to explain). `tests/test_detrend.py`: SUPPORTING (the
  default for the specification of CORE code). `docs/learning/tools/detrend_before_after.py`:
  PLUMBING (draws a picture, changes no result). Wasim to confirm or raise. The "reviewed
  by Wasim" column is left empty.
- **2026-12-16** Front-end package F4b (the portrait: the same on every device, and the size
  rule). New file `web/src/lib/portrait/slow-reference.mjs`: SUPPORTING, proposed by the F4b
  worker (the second, slow version of the rule that `golden.json` and the tests check the fast
  version against). No other tier changed; no CORE code. Wasim to confirm or raise. The
  "reviewed by Wasim" column is left empty.

- **2026-12-15** Front-end package F3 (picking and the star panel), new files, proposed by the F3
  worker. `web/src/components/panel/figures.ts`: SUPPORTING (it decides how every figure in
  the panel is rounded, worded and sourced, and what is said when one is missing).
  `figures.test.ts`: SUPPORTING, **raised** from the default PLUMBING because its
  hand-worked cases are the specification of `figures.ts`. Everything else in F3 (the
  picking grid, the picker, the panel and its parts, the browser tests): PLUMBING. No CORE
  code. Wasim to confirm or raise. The "reviewed by Wasim" column is left empty.
- **2026-12-15** Data lead checked the tiers the F4 and F5 workers proposed. Confirmed:
  `web/src/lib/portrait/portrait.test.ts` raised from PLUMBING to SUPPORTING (raising is
  allowed; it holds the hand-worked pictures); `portrait.ts`, `words.ts`, `figures.ts` and
  `Portrait.tsx` SUPPORTING; the rest of F4 PLUMBING. F5: `scales.ts`, `draw.ts` and
  `summary.ts` SUPPORTING, the rest PLUMBING. **One raise proposed:**
  `web/src/lib/lightcurve/read.ts` from PLUMBING to SUPPORTING, because `isUsable`
  decides which measurements a visitor sees (a flux of zero or below is not drawn). The
  file's header must change with it, so it is done in package F1b-F5b, not by a docs edit.
- **2026-12-14 (Wasim, DIRECTION 16)** F2's tiers confirmed: four SUPPORTING (including
  `scale.ts`), the rest PLUMBING.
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
