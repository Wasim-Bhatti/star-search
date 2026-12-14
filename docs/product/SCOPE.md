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

## In scope now (Phase 2, from 2026-12-13; updated 2026-12-14)

The packages in `docs/plan/WORK_PLAN.md`. Done on 2026-12-13: tier markers in the code,
a live connectivity check, the first data client (one TESS light curve). Done on 2026-12-14: Ruff pinned, the TIC
lookup, the map's base catalogue (11,756 near and naked-eye stars) and the variable-star
labels. Next: the smallest honest first public map, defined in `docs/plan/WORK_PLAN.md`:
Around us, Colour and brightness and How light changes, one star's panel with its light
curve and portrait, and "Find stars like this". Agent tools follow the first public map.

## Non-goals

Carried over from `PROJECT_OVERVIEW.md` (2026-12-12), still true:

- Discovering or confirming planets. Other projects do that well.
- Every star TESS has observed. We start with one sector.
- A business. Decided 2026-12-13: Star Search stays **non-commercial**. That is what
  lets it use Gaia data (CC BY-NC 3.0 IGO); the AT-HYG share-alike duty (CC BY-SA 4.0)
  applies regardless. Details in `FOCUS.md`.

Added 2026-12-13:

- Hosting copies of the big archives. We read from the providers and their public cloud
  buckets, and store only what we derive (cleaned light curves, fingerprints, small map
  catalogues).
- Commercial use of the data (decided 2026-12-13: never). Gaia data are licensed for non-commercial use (see
  `docs/data/sources/gaia.md`); a commercial turn would need the licences checked again.
- Building our own sky image tiles. The map uses existing HiPS surveys.
- Real-time alerts. Rubin and ZTF alert streams are out of scope.
