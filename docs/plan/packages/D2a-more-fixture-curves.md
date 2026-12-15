# D2a. More real light curves in the fixtures

Brief written 2026-12-15 by the data lead. Python.

| | |
| --- | --- |
| Study tier | PLUMBING (`src/starsearch/mapdata/fixtures.py`) |
| Can start | After D4b (both re-cut the fixtures; do not run them at once) |

Only three real curves exist in the fixtures (Algol, Polaris, Proxima Centauri). The
panel and the light-curve view need more kinds to be tested honestly: add about seven
more base stars with a 2-minute light curve, chosen for variety (a fast pulsator, a
spotted star, a star with a known planet transit, a long-period variable, a quiet star),
named in the fixtures' README. Keep each file small (at most 2,000 points); keep the
whole fixtures folder under 1 MB. Periods and amplitudes stay labelled illustrative until
C4 and C5 exist.
