# Scope and non-goals

Written 2026-12-13, updated the same day for Wasim's decided focus (`FOCUS.md`). The
longer story of the project is in `PROJECT_OVERVIEW.md`; this page says what is in and
out, so that new ideas can be checked against it.

## What Star Search is

Star Search matches stars by how their light changes (Wasim's one-line description on
his site). It is one product with three ways in, for amateur astronomers and students
first and researchers later:

- **The matching engine.** From a star's light curve, find the stars whose light
  behaves most like it, and rank the strangest. This is the five-tool plan in
  `PROJECT_OVERVIEW.md`.
- **The sky map.** One map with Earth at the centre, zooming out through ever more
  distant stars, with filters on brightness, colour, motion, size, distance and
  variability, and panels that open over it. Its concept is in `docs/design/`; what the
  data can support is in `docs/data/MAP_DATA.md`.
- **Agent access.** Tools that give an agent the same data, concepts and results, every
  result reproducible (`docs/architecture/AGENT_ACCESS.md`).

The focus was decided on 2026-12-13: `FOCUS.md`.

## Phase 1 scope (done)

"Docs, data sources and a map concept. A verified catalogue of open data (JWST, TESS,
Gaia and others) with how to reach each, plus a static visual concept for the star map.
No app code yet."

## In scope now (Phase 2, from 2026-12-13)

The packages in `docs/plan/WORK_PLAN.md`. Done on 2026-12-13: tier markers in the code,
a live connectivity check, the first data client (one TESS light curve). Next: the map's
star data, the TIC lookup, then the first CORE package under the review queue limit.

## Non-goals

Carried over from `PROJECT_OVERVIEW.md` (2026-12-12), still true:

- Discovering or confirming planets. Other projects do that well.
- Every star TESS has observed. We start with one sector.
- A product or a business. This is a research, learning and portfolio project.
  (Wasim's 2026-12-13 direction adds the hope that it becomes a real research tool; it
  stays free and non-commercial.)

Added 2026-12-13:

- Hosting copies of the big archives. We read from the providers and their public cloud
  buckets, and store only what we derive (cleaned light curves, fingerprints, small map
  catalogues).
- Commercial use of the data (still true after 2026-12-13). Gaia data are licensed for non-commercial use (see
  `docs/data/sources/gaia.md`); a commercial turn would need the licences checked again.
- Building our own sky image tiles. The map uses existing HiPS surveys.
- Real-time alerts. Rubin and ZTF alert streams are out of scope.
