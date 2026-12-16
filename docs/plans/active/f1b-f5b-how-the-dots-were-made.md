# F1b-F5b. Say how the dots were made

## Resume here

- **State:** not started
- **Last verified:** nothing yet
- **Next action:** read `docs/architecture/front-end.md` (the shared rules), then write the tests this plan names
- **Blocker:** none

Written before the plan template of 2026-12-16: the headings below are the brief's own.


Brief written 2026-12-15 by the data lead, from the F5 worker's report. A small follow-up
to two finished packages; one worker owns both files.

| | |
| --- | --- |
| Study tier | PLUMBING for the F1 change; SUPPORTING for the F5 wording, and `read.ts` raised to SUPPORTING (see below) |
| Can start | After F3 and F10 are merged, or beside them (no shared file) |
| Depends on | F1, F5 |

## Files you own

`web/src/lib/data/sidefiles.ts` and its test, `web/src/lib/lightcurve/read.ts`,
`summary.ts` and their tests, `web/e2e/F5/**`, and the rows for these files in
`docs/learning/LEARNING_MAP.md`.

## What to build

1. **F1:** `parseLightCurveIndex` passes through `downsample_method` and
   `points_before_downsampling` for each curve (both are in the files: `MAP_DATA.md`,
   "Light curves"). Missing fields are allowed and come through as unknown.
2. **F5:** the source line uses them when present: "TESS, sector [n], each dot is [k]
   measurements together", with k = `points_before_downsampling / n` rounded up; falls back
   to today's working-out from the time steps when they are absent.
3. **F5:** a flux of zero or below stays not drawable (`isUsable`), but the summary counts
   it separately from points with no measurement and says so plainly ("[m] dots fell to
   zero or below and are not shown"). Today both are called "had no measurement".
4. **Tier:** `read.ts` decides which measurements a visitor sees, so it moves from
   PLUMBING to SUPPORTING: add the tier line and an "Approach and trade-offs" paragraph,
   and update its row in the learning map (an agent may raise a tier).

## Done when

- Vitest: the Algol fixture's source line says 8 measurements a dot; a synthetic index
  without the fields falls back; a synthetic curve with two zero values reports them
  apart from missing ones.
- The README's common acceptance.
