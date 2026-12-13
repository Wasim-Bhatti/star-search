# Phase 2 work plan

Revised 2026-12-13 for the decided focus (`docs/product/FOCUS.md`): amateur astronomers
and students first, an Earth-centred map with filters, and agent access. The Phase 1
draft's packages P0 to P3 are done; the rest are re-ordered for the new focus.

Each package states: outcome, scope and boundaries, acceptance checks, dependencies,
model tier (Opus for design and cross-cutting work, Sonnet for well-specified
implementation), **study tier** under `CLAUDE.md`, size, what protects against
regression, and whether it needs Wasim.

Rules for every package:

- **The CORE review queue limit** (`CLAUDE.md`): at most two CORE changes and 300 lines
  of CORE code written but not reviewed by Wasim. The queue is read off
  `docs/learning/LEARNING_MAP.md`. A CORE package cannot start while the queue is full.
- **Baseline** (`docs/plan/STATUS.md`) must hold or improve: 66 passed, 19 xfailed;
  `ruff check` and `ruff format --check` clean; no previously passing test fails.
- **Tests never need the network.** Live checks carry `@pytest.mark.network` and are
  skipped by default.
- **Upstream calls** time out, retry politely, fall back to mirrors, and cache. Every
  result records its provenance (see `docs/architecture/AGENT_ACCESS.md`).

## Done on 2026-12-13

| Package | Outcome | Evidence |
| --- | --- | --- |
| P0. Commit the missing data package | `.gitignore` `data/` became `/data/` (applied by the orchestrator); `src/starsearch/data/`, `docs/data/` and `tests/data/*.fits` are visible to git | `git check-ignore` prints nothing for them; tests pass on a copy of exactly the files git would commit |
| P1. Study-tier markers and their test | Every Python file declares its tier; `tests/test_study_tiers.py` enforces the format, the CORE and SUPPORTING sections, and the learning-map listing | 66 passed |
| P2. Connectivity check | `python -m starsearch.data.connectivity` (PLUMBING); 6 of 6 first-set sources OK on 2026-12-13; `docs/data/CONNECTIVITY.md` | Live run; `pytest -m network` 2 passed |
| P3. First data client | `load_light_curve` and its parts in `tess.py` (SUPPORTING); 52 KB real sample in `tests/data/` | 14 offline tests; one live load of 18,278 points |

## Next, in order

### P4. TIC lookup (SUPPORTING)

- **Outcome:** given up to 500 TIC IDs, return position, Tmag, distance with its error,
  Teff, radius, proper motion, and Gaia DR2, TYC, HIP and 2MASS IDs, from the MAST API
  service `Mast.Catalogs.Filtered.Tic` (observed to work with no account), cached on
  disk with provenance.
- **Scope:** a new module under `src/starsearch/data/`, using `urllib` as the
  connectivity check does. Batches IDs; at most one request a second; no network in
  default tests.
- **Acceptance:** offline tests on a saved MAST JSON response; one network test; the tier
  test passes with an "Approach and trade-offs" paragraph (why TIC values, which date
  from 2019 and Gaia DR2, and when Gaia DR4 should replace them).
- **Depends on:** nothing. **Model:** Sonnet. **Size:** small. **Needs Wasim:** no.

### P5. Provenance record and a small cache (SUPPORTING)

- **Outcome:** one provenance structure (sources with exact query and release, code
  version, parameters, content hash), produced by `load_light_curve` and the TIC lookup,
  and a file cache keyed by query.
- **Scope:** a new `src/starsearch/provenance.py` and changes to the two data clients'
  return values, keeping existing fields so no test changes meaning.
- **Acceptance:** the same input gives the same `content_sha256`; a cached result keeps
  its original `retrieved_at`.
- **Depends on:** P4. **Model:** Opus (it shapes the agent tools). **Size:** small.
- **Regression protection:** the loader tests. **Needs Wasim:** no.

### P6. Map star data, first stages (SUPPORTING)

- **Outcome:** a build step that turns AT-HYG v4.0 (from Codeberg) into the stage 0 and
  stage 1 files of `docs/data/MAP_DATA.md`: packed binary arrays (position in parsecs
  with Earth at the origin, magnitude, colour, motion, row ID), a names file, and a
  manifest recording source versions, build commit and the CC BY-SA 4.0 licence.
- **Scope:** output under `/data/` (ignored by git) or uploaded later; never commits the
  14 to 200 MB source files. The colour index is converted to one system (BT−VT to B−V)
  or replaced by temperature, as decided in the package.
- **Acceptance:** stage 0 is about 8,000 stars and under 0.25 MB; a test reads the packed
  file back and checks one known star (Sirius at about 2.64 pc); the manifest validates.
- **Depends on:** P5; the map designer's revised concept for the scales. **Model:**
  Sonnet, with the scales reviewed by Opus. **Size:** medium.
- **Needs Wasim:** yes, to confirm the distance classes (sure, rough, unknown) and their
  thresholds in `MAP_DATA.md`.

### P7. Gaia DR4 join for distance uncertainty, temperature and size (SUPPORTING)

- **Outcome:** for the stage 0 and 1 stars, `parallax_over_error`, `teff`, `radius_flame`
  or `radius_gspphot` with bounds, and variability class from Gaia DR4, joined by Gaia ID
  through `gaiadr4.dr3_neighbourhood`.
- **Scope:** asynchronous TAP jobs in batches; back off on 503 (seen twice on
  2026-12-13); results cached with provenance.
- **Acceptance:** offline tests on saved responses; every map star has a distance class.
- **Depends on:** P5, P6. **Model:** Sonnet. **Size:** medium. **Needs Wasim:** no.

### P8. Rolling median, simple version (CORE, first queue slot)

- **Outcome:** the 19 specification tests pass with the simplest correct implementation;
  the `xfail` marker is removed; the CORE header's "Why it is written this way" is filled
  in; a walkthrough `docs/learning/walkthroughs/YYYY-MM-DD-rolling_median.md` with every
  section `CLAUDE.md` requires; the learning-map row gets its Written date.
- **Scope:** `rolling_median.py`, the marker in its test file, the walkthrough, the
  learning map. At most about 50 lines of CORE code.
- **Acceptance:** `python -m pytest` shows 85 passed (66 + 19) and 0 xfailed; the slow
  test may still fail and is reported, not hidden.
- **Queue after P8:** one CORE change, about 50 lines, waiting for review.
- **Depends on:** nothing technical. **Model:** Opus. **Size:** small.
- **Regression protection:** the existing specification and reference.
- **Needs Wasim:** his review, recorded by him in the learning map.

### P9. Rolling median, fast version (CORE, second queue slot)

- **Outcome:** `python -m pytest -m slow` passes (200,000 points, window 1,001, under 5
  seconds); complexity in the docstring; a walkthrough comparing both versions.
- **Scope:** at most about 120 lines of CORE code.
- **Queue after P9:** two CORE changes, about 170 lines: **the queue is full.** No
  further CORE package starts until Wasim reviews P8 or P9.
- **Depends on:** P8. **Model:** Opus. **Size:** small. **Needs Wasim:** review.

### P10. Drift removal (CORE, waits for the queue)

- **Outcome:** flux divided by its rolling median for one star, with a before and after
  plot and the window choice explained (Tool 1, Exercise 4).
- **Depends on:** P3, P9, and **at least one of P8 or P9 reviewed by Wasim**.
  **Model:** Opus. **Size:** small. **Needs Wasim:** review.

### P11. Variable-star labels and the cross-match rule (SUPPORTING)

- **Outcome:** VSX type and period attached to TESS and map stars by a positional match
  whose radius, proper-motion correction and brightness check are documented, queried
  through VizieR with a mirror fallback (CDS's TAPVizieR was unreachable on 2026-12-13).
- **Depends on:** P5. **Model:** Sonnet. **Size:** small. **Needs Wasim:** no.

### P12. Agent tools, read-only first (PLUMBING, with SUPPORTING schemas)

- **Outcome:** a local MCP server (stdio) with `get_star`, `get_light_curve`,
  `filter_stars` (over the stage 1 data) and `source_status`, each with an output schema
  and provenance, as designed in `docs/architecture/AGENT_ACCESS.md`, built against the
  2026-07-28 MCP revision.
- **Scope:** read-only; no hosted endpoint; inputs validated; catalogue text returned
  only in typed fields.
- **Acceptance:** a test client lists the tools and calls each with a saved fixture; every
  result validates against its schema.
- **Depends on:** P5, P6. **Model:** Opus. **Size:** medium.
- **Needs Wasim:** yes: whether a hosted endpoint is wanted later, and where findings
  live.

### Later (outline)

- `record_finding` and the findings store (SUPPORTING), after P12.
- Tool 2, the fingerprint (period search and shape features): CORE, split into several
  changes, each through the queue.
- Tool 3, stars like this one (similarity search): CORE, the same way.
- Map stages 2 and 3 (tiled AT-HYG to magnitude 11 and in full): SUPPORTING and
  PLUMBING, after the map prototype shows the first stages work.
- Gaia DR4 light curves, once the archive's data server is reachable and its DR4 format
  is confirmed.

## Housekeeping that needs a decision

- **Pin Ruff** in `pyproject.toml`. Ruff 0.17 formats code blocks in Markdown; CI pins
  only `ruff>=0.5`, so CI's result depends on the version it installs.
- **A remote for CI.** The workflow has never run.
