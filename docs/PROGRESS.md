# Progress

**Current tool:** 1. Light curve viewer
**Target:** Tools 1 to 3 published by the end of February 2027

## Tool 1: Light curve viewer

Done when: any star in one TESS sector returns a plot in under five seconds.

### Week 1: see the data
- [ ] Exercise 0: environment set up, tests run
- [ ] Exercise 1: bucket layout confirmed
- [ ] Exercise 2: one light curve loaded and plotted

### Week 2: clean the data
- [ ] Exercise 3: `rolling_median` written by hand, tests pass
- [ ] Exercise 3b: performance check passes (`pytest -m slow`)
- [ ] Exercise 4: drift removed; before and after plot saved

### Week 3: serve it
- [ ] Exercise 5: API runs locally
- [ ] Exercise 6: billing alarm set, then deployed to AWS

### Week 4: finish it
- [ ] Exercise 7: README section, demo plot, "done when" checked on ten stars

## Tools 2 to 5

Not started. Each gets its own document in `docs/tools/` when the one before it is done.

## Log

Newest first. One or two lines per session.

- **2026-12-12** Repository created with scope, stack decisions, the Tool 1 plan, a
  tested S3 path helper and a failing-by-design test file for `rolling_median`.

## Open questions

- Which sector do we use for the first 1,000 stars? Sector 1 is the default until
  Exercise 1 says otherwise.
- Which adapter runs FastAPI on Lambda? Decide in Exercise 6 and record it in `STACK.md`.
