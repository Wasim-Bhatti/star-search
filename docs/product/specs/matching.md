# Matching stars by their light

**State:** partly built. This is the engine the project began with.

## What it does

Turns a star's light curve into a short fingerprint, and finds the ten stars whose fingerprints are nearest. It runs offline; the map shows the results.

## Rules

- The steps, in order: remove slow drift (a rolling median), find the main period, measure a fingerprint (period, amplitude and a few shape numbers), compare fingerprints.
- **All of it is CORE code:** small changes, tests first with a slow and obviously correct reference, a walkthrough with each change, and none merged to `main` before Wasim has reviewed it ([`../../learning/study-rules.md`](../../learning/study-rules.md)).
- Algorithms take and return plain Python or NumPy values, with no network or file access.
- Every result can be reproduced from the stored light curve.

## Code

`src/starsearch/algorithms/` (the rolling median today), `src/starsearch/data/` (loading and cleaning TESS light curves).

## Tests

`tests/`, including `python -m pytest -m slow` for speed: 200,000 points with a window of 1,001 in 0.14 s.

## Not built yet

Drift removal (C3), period search (C4), fingerprint (C5), similarity (C6), and the matches worked out ahead for the map (D5). The periods, amplitudes and matches the map shows today are illustrative.
