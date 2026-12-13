# Progress

**Current:** Phase 2. Focus decided 2026-12-13 (`docs/product/FOCUS.md`). Done today:
P0 to P3. Next: P4 (TIC lookup) and P5 (map star data), then the first CORE package
(P8) under the review queue limit. See `WORK_PLAN.md`.
**Tool 1, Light curve viewer:** Exercises 0 to 2 done by agents; Exercise 3 (CORE) next.
**Target (set 2026-12-12, to be confirmed after Phase 1):** Tools 1 to 3 published by
the end of February 2027

## Tool 1: Light curve viewer

Done when: any star in one TESS sector returns a plot in under five seconds.

### Week 1: see the data
- [x] Exercise 0: environment set up, tests run (2026-12-13)
- [x] Exercise 1: bucket layout confirmed (2026-12-13, live listing; `docs/data/CONNECTIVITY.md`)
- [ ] Exercise 2: one light curve loaded and plotted (loaded and tested 2026-12-13; plot not made)

### Week 2: clean the data
- [ ] Exercise 3: `rolling_median` written (CORE: walkthrough and Wasim's review), tests pass
- [ ] Exercise 3b: performance check passes (`pytest -m slow`)
- [ ] Exercise 4: drift removed; before and after plot saved

### Week 3: serve it
- [ ] Exercise 5: API runs locally
- [ ] Exercise 6: billing alarm set, then deployed to AWS

### Week 4: finish it
- [ ] Exercise 7: README section, demo plot, "done when" checked on ten stars

## Tools 2 to 5

Not started. Each gets its own document in `docs/learning/tools/` when the one before it is done.

## Log

Newest first. One or two lines per session.

- **2026-12-13** Phase 2, first wave (agents; no CORE code). P0: `.gitignore` fixed by
  the orchestrator. P1: study-tier lines in every Python file and
  `tests/test_study_tiers.py`. P2: `python -m starsearch.data.connectivity`, run live,
  all six first-set checks OK; record in `docs/data/CONNECTIVITY.md`. P3:
  `load_light_curve` with a 52 KB sample for offline tests. Docs: `FOCUS.md`,
  `MAP_DATA.md`, `AGENT_ACCESS.md`; source pages updated from live queries. Tests: 66
  passed, 19 xfailed, 3 deselected; Ruff clean.
- **2026-12-13** Phase 1 organisation: `CLAUDE.md` rewritten so that agents write all
  code and CORE code is marked for study (old version in `docs/archive/`); docs moved
  into `product/`, `learning/`, `data/`, `architecture/` and `plan/`; open data
  catalogue written in `docs/data/`; `STATUS.md`, `FOCUS_OPTIONS.md`, `WORK_PLAN.md`
  and `docs/learning/LEARNING_MAP.md` added. Found that `src/starsearch/data/` is not
  in the commit because `.gitignore` ignores `data/`.
- **2026-12-12** Added `docs/STUDY.md`: 12 starter entries on the physics, the
  algorithms and the first AWS services, with a review log.
- **2026-12-12** Repository created with scope, stack decisions, the Tool 1 plan, a
  tested S3 path helper and a failing-by-design test file for `rolling_median`.

## Open questions

- Which sector do we use for the first 1,000 stars? Sector 1 is the default; the
  cloud copy holds sectors 1 to 109 (2026-12-13).
- Which adapter runs FastAPI on Lambda? Decide in Exercise 6 and record it in
  `docs/architecture/STACK.md`.
- How do the matching engine and the sky map become one product? Decided 2026-12-13:
  `docs/product/FOCUS.md`.
