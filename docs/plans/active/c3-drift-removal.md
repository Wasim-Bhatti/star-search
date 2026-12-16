# C3: remove slow drift from a light curve

## Resume here

- **State:** not started
- **Last verified:** nothing yet
- **Next action:** write the tests and the slow reference first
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

- [ ] Tests first: the slow reference, known answers on paper-sized input, a flat line stays flat, a pure slow ramp is removed, a fast sine on a slow ramp keeps the sine's amplitude to within a stated tolerance, the window never crosses a gap, NaN and short inputs behave as the docstring says
- [ ] The fast version, checked against the reference
- [ ] The docstring to the CORE template: what to understand, why it is written this way, alternatives considered (a polynomial fit, a spline, a Savitzky-Golay filter, a biweight), check yourself; time and space complexity
- [ ] The walkthrough, with a worked example small enough to do on paper and one thing to try changing
- [ ] `LEARNING_MAP.md` row and count; `STUDY.md` entries

## Done when

- `python -m pytest` passes with the new tests, and `python -m ruff check .` is clean.
- `tests/test_study_tiers.py` passes: every new file declares its tier.
- The walkthrough answers every "check yourself" question in the docstring.
- The plot script, run on the saved sample, writes a before-and-after picture (say where).

## Checks

| Command | Expected | Result, date, who ran it |
|---|---|---|
| `python -m pytest` | all pass; 226 before this change plus the new tests |  |
| `python -m ruff check .` | clean |  |

## Decisions and discoveries

## Risks and how to undo

The window length is a real choice: too short removes the star's own slow variation, too long leaves drift. State the default and why, and make it an argument. To undo: remove the new files and the map row.

## Outcome
