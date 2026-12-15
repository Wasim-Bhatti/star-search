# Docs map

Every document in this repository, one line each. Updated 2026-12-13 (Phase 2).

## Start here

- [`../README.md`](../README.md): what Star Search is, its status, how to run the tests
- [`../CLAUDE.md`](../CLAUDE.md): working rules for agents, including the study-tier convention

## product/ (what it is and for whom)

- [`product/FOCUS.md`](product/FOCUS.md): the focus Wasim decided on 2026-12-13: who it is for and what it is
- [`product/PROJECT_OVERVIEW.md`](product/PROJECT_OVERVIEW.md): the idea, the five tools, principles, data, the sky map
- [`product/SCOPE.md`](product/SCOPE.md): what is in scope now and next, and the non-goals
- [`product/GLOSSARY.md`](product/GLOSSARY.md): plain definitions of the terms used

## learning/ (what Wasim studies)

- [`learning/LEARNING_MAP.md`](learning/LEARNING_MAP.md): every CORE and SUPPORTING module in study order, with review dates
- [`learning/STUDY.md`](learning/STUDY.md): concept notes on the physics, algorithms and AWS, with "check yourself" questions
- [`learning/tools/01-light-curve-viewer.md`](learning/tools/01-light-curve-viewer.md): Tool 1, its exercises and study tiers
- [`learning/walkthroughs/`](learning/walkthroughs/): one walkthrough per CORE change; C1 and C2 (the rolling median) written 2026-12-14

## data/ (open data sources)

- [`data/SOURCES.md`](data/SOURCES.md): the catalogue, what the engine and the map need, the recommended sources, costs and licence duties
- [`data/MAP_DATA.md`](data/MAP_DATA.md): what the Earth-centred map needs from the data, distance uncertainty, loading in stages, packaging, and where the data cannot support the design
- [`data/CONNECTIVITY.md`](data/CONNECTIVITY.md): every live query made against the providers, with commands and results
- [`data/sources/`](data/sources/): one page per source, every changing fact with its URL and date:
  [TESS and TIC](data/sources/tess.md),
  [Kepler and K2](data/sources/kepler-k2.md),
  [JWST](data/sources/jwst.md),
  [Hubble](data/sources/hubble.md),
  [Gaia](data/sources/gaia.md),
  [ZTF](data/sources/ztf.md),
  [ASAS-SN](data/sources/asas-sn.md),
  [OGLE](data/sources/ogle.md),
  [ATLAS](data/sources/atlas.md),
  [Rubin](data/sources/rubin.md),
  [AAVSO VSX and AID](data/sources/aavso.md),
  [GCVS](data/sources/gcvs.md),
  [SIMBAD, VizieR, X-Match](data/sources/cds.md),
  [whole-sky catalogues and HYG](data/sources/sky-catalogues.md),
  [NASA Exoplanet Archive](data/sources/nasa-exoplanet-archive.md),
  [HiPS and Aladin Lite](data/sources/sky-imagery.md)

## architecture/ (how it is or will be built)

- [`architecture/STACK.md`](architecture/STACK.md): stack choices with reasons, open questions, cost rules
- [`architecture/AGENT_ACCESS.md`](architecture/AGENT_ACCESS.md): how agents use Star Search through MCP tools, with reproducible results and reviewable findings (a design)

## plan/ (where things stand and what is next)

- [`plan/STATUS.md`](plan/STATUS.md): what exists and the baseline test, lint and connectivity results
- [`plan/PROGRESS.md`](plan/PROGRESS.md): current package, checklists and the session log
- [`plan/FOCUS_OPTIONS.md`](plan/FOCUS_OPTIONS.md): the Phase 1 options (superseded by `product/FOCUS.md`, kept as history)
- [`plan/TRY_ON_DEVICES.md`](plan/TRY_ON_DEVICES.md): what has not been tried outside this workspace's Chromium, as a checklist for real devices
- [`plan/packages/`](plan/packages/README.md): the front end's packages F0 to F10, each with the files it alone owns
- [`plan/WORK_PLAN.md`](plan/WORK_PLAN.md): Phase 2 packages done and next, each with its study tier and the CORE queue
- [`plan/LATER.md`](plan/LATER.md): ideas parked until the current work is done

## design/ (the sky map)

- [`design/`](design/): the map concept, owned by the map design work

## archive/

- [`archive/README.md`](archive/README.md): superseded docs, moved docs, and the old wording of every passage reworded on 2026-12-13
