# Matching stars by their light

**State:** built and run over every star with a TESS light curve. CORE C1 to C6 await Wasim's review.

## What it does

Turns a star's light curve into a period and a short fingerprint, and finds the ten stars whose fingerprints are nearest. It runs offline; the map shows the results.

## Rules

- The steps: put the curve on an even 5-minute grid and take out a straight line; find the period (C4); measure six numbers, the period, the amplitude and the shape (C5); compare every star with every other (C6). The rolling median (C1 to C3) is not used here: a two-day window bends periods from about 1 to 8 days.
- **All of it is CORE code:** tests first with a slow and obviously correct reference, a walkthrough with each change, and none merged to `main` before Wasim has reviewed it ([`../../learning/study-rules.md`](../../learning/study-rules.md)).
- Algorithms take and return plain Python or NumPy values, with no network or file access.
- Every result can be reproduced from the stored light curve (`light.py` keeps the grid; measuring all of them takes about 7 minutes on two cores).
- A period is shown only when its peak stands at least 5 times above its surroundings. A star without one says so, and has no matches.
- Matches within two arcminutes are left out: TESS cannot tell such stars' light apart.

## Results on 2026-12-23

15,583 stars measured (80 of 15,663 could not be read); 4,926 have a period.

- Against published periods (`python -m starsearch.mapdata.check_periods`): of 389 stars of steady types, 65% the same within 2%, 19% exactly half or double, 16% different.
- Against known types: 43% of a star's ten nearest, among the 774 of known type, are of its own family. By chance it would be 15%.

What these mean, and what they do not: walkthroughs [C4](../../learning/walkthroughs/2026-12-23-period.md) and [C5 and C6](../../learning/walkthroughs/2026-12-23-fingerprint.md).

## Code

`src/starsearch/algorithms/{period,fingerprint}.py`, `src/starsearch/mapdata/{light,check_periods}.py`; on the page, `web/src/components/matches/`.

## Tests

`tests/test_period.py`, `test_fingerprint.py`, `test_light.py`; `web/e2e/F7`.

## Not built yet

More than one sector a star, which would reach periods over 13 days. Colour or true brightness as a seventh number.
