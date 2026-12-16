# C3: remove slow drift from a light curve

## Resume here

- **State:** verified by the orchestrator on 2026-12-16; awaiting Wasim's review of the CORE code
- **Last verified:** 2026-12-16, C3 worker: `python -m pytest` 274 passed, 4 deselected; `python -m ruff check .` clean
- **Next action:** orchestrator: review, commit, and move this plan to `docs/plans/archive/` (left in place here because git is read-only for this worker). Then Wasim: study C3 from its walkthrough
- **Blocker:** none

## Objective

A light curve from TESS drifts slowly for reasons that have nothing to do with the star. This change removes that drift, so that what is left is the star's own variation: subtract (or divide by) a rolling median with a window long compared with the variation we want to keep. It is the third CORE change, built on C1 and C2, and it is written for Wasim to study.

## Scope

- **In:** one new CORE module with a small public function that takes times and fluxes as NumPy arrays and returns the detrended fluxes and the trend it removed; handling of gaps in time (a TESS sector has a gap in the middle) so the window never reaches across one; NaN and too-short inputs; a slow, obviously correct reference in the tests; a before-and-after plot script on the saved sample curve.
- **Out:** period search (C4), fingerprints, any change to `rolling_median.py`, any network or file access inside `algorithms/`, any front-end change.

## Read first

- `AGENTS.md`, "This project", and `docs/learning/study-rules.md` (the CORE docstring template and what a walkthrough holds).
- `src/starsearch/algorithms/rolling_median.py` and `tests/test_rolling_median.py`: the style to match, and the function to build on.
- `docs/learning/walkthroughs/` (both files) and `docs/learning/LEARNING_MAP.md`.
- `src/starsearch/data/` for how a light curve is loaded, and `tests/data/` for the saved sample.

## Files

- `src/starsearch/algorithms/detrend.py` (new, CORE, at most about 150 lines of code)
- `tests/test_detrend.py` (new, SUPPORTING: the specification and the slow reference)
- `docs/learning/walkthroughs/2026-12-16-detrend.md` (new)
- `docs/learning/LEARNING_MAP.md` (a new row, the queue count at the top; never the "Reviewed by Wasim" column)
- `docs/learning/STUDY.md` (entries for any concept explained)
- `docs/learning/tools/` (a small plot script, PLUMBING, if it helps him see before and after)
- This plan.

## Steps

- [x] Tests first: the slow reference, known answers on paper-sized input, a flat line stays flat, a pure slow ramp is removed, a fast sine on a slow ramp keeps the sine's amplitude to within a stated tolerance, the window never crosses a gap, NaN and short inputs behave as the docstring says
- [x] The fast version, checked against the reference
- [x] The docstring to the CORE template: what to understand, why it is written this way, alternatives considered (a polynomial fit, a spline, a Savitzky-Golay filter, a biweight), check yourself; time and space complexity
- [x] The walkthrough, with a worked example small enough to do on paper and one thing to try changing
- [x] `LEARNING_MAP.md` row and count; `STUDY.md` entries

## Done when

- `python -m pytest` passes with the new tests, and `python -m ruff check .` is clean.
- `tests/test_study_tiers.py` passes: every new file declares its tier.
- The walkthrough answers every "check yourself" question in the docstring.
- The plot script, run on the saved sample, writes a before-and-after picture (say where).

## Checks

| Command | Expected | Result, date, who ran it |
|---|---|---|
| `python -m pytest` | all pass; 226 before this change plus the new tests | Before the change: 226 passed, 4 deselected. After: **274 passed, 4 deselected** (226 + 42 in `tests/test_detrend.py` + 6 new tier checks for the two new Python files). 2026-12-16, C3 worker |
| `python -m ruff check .` | clean | **All checks passed!** (after fixing two B905 findings: `strict=True` in `_pieces`, `itertools.pairwise` in the reference). 2026-12-16, C3 worker |
| `python -m pytest tests/test_study_tiers.py -q` | all pass | **94 passed**. 2026-12-16, C3 worker |
| `python -m pytest -m slow -q` | 1 passed | **1 passed, 277 deselected** (C2's speed test; C3 does not change it). 2026-12-16, C3 worker |
| `python -m pytest -q tests/test_detrend.py`, before `detrend.py` existed | fails at import | `ModuleNotFoundError: No module named 'starsearch.algorithms.detrend'`. 2026-12-16, C3 worker |
| The tests against three in-memory mutants of `detrend.py` (no gap splitting; an even window; `>=` for a gap), run with `pytest.main` after patching the module | each caught | All three caught (worked example, flat line, "a step no longer than the gap limit" fail respectively). 2026-12-16, C3 worker |
| `python docs/learning/tools/detrend_before_after.py --out /home/claude/swarm/reports/star-search-c3-before-after.png` | writes a PNG | Wrote it (the reports folder is a link to `/home/claude/claude-eo/reports/`). Looked at: the trend follows each piece, stops at the gap, the 3-hour dip comes through at 0.99. Also ran `--window-days 0.5` to `/tmp/c3-short-window.png`. 2026-12-16, C3 worker |

Every command above was run through `flock /home/claude/swarm/heavy.lock nice -n 10 timeout 20m `, from `/home/claude/star-search`.

## Decisions and discoveries

- **2026-12-16. Divide, do not subtract.** The result is relative flux (1.0 is the usual level), so amplitudes compare across stars of any brightness; the glossary and the Tool 1 document already say "divide".
- **2026-12-16. Build on C2, do not write a new sliding window.** Split the curve at gaps, then call `rolling_median` on each piece. The window is given in days and turned into an odd number of points with the median time step.
- **2026-12-16. Measured before choosing the default** (rolling median on synthetic sines, 2-minute and 10-minute steps, away from the ends). The amplitude kept by a sine of period P under a window W does not rise smoothly with W/P: at W/P = 4/3 it is inflated to about 1.5, at about 2.5 cut to about 0.7. From W/P = 6 upwards it stays within about 12% (0.89 to 1.11). Slower variation is removed: P = 2W keeps about 30% of its amplitude, P = 4W about 8%. Short events (transits, flares) are a different case: a median ignores anything covering less than half its window.
- **2026-12-16. Default window: 2 days (1,441 points at TESS's 2-minute cadence).** See the module docstring and the walkthrough for the reasoning. It is an argument, `window_days`.
- **2026-12-16. Default gap: half a day** (`max_gap_days`). A step longer than this starts a new segment.
- **2026-12-16. The saved sample is too short to show drift:** 150 good points over 5 hours with no gap, so a 2-day window covers it whole and the trend is flat. The plot script therefore also draws a made-up curve (labelled as such) with a ramp, a gap, a fast sine and a dip.

## Risks and how to undo

The window length is a real choice: too short removes the star's own slow variation, too long leaves drift. State the default and why, and make it an argument. To undo: remove the new files and the map row.

## Outcome

Shipped on 2026-12-16: `detrend(time, flux, window_days=2.0, max_gap_days=0.5)` in `src/starsearch/algorithms/detrend.py` (CORE, 32 lines of code by the count used for C1 and C2), 42 tests with a slow reference, the walkthrough, and a before-and-after plot script. Verified by the orchestrator: `python -m pytest` 274 passed, `python -m ruff check .` clean, `python -m pytest -m slow` 1 passed; the code was read.

Not verified: the length of TESS's mid-sector break (the half-day gap default assumes it is longer than half a day); the defaults on a whole real sector (the saved sample is five hours). Open for C4 and C5: with a two-day window, variation with a period between about 1 and 8 days is bent or removed, so the period range and the window must be chosen together.

**Awaiting Wasim's review.** Not to be merged to `main` before it.
