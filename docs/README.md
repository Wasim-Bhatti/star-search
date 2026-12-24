# Star Search documentation

What Star Search is, how it is built, what is being built next, how to check it, and what Wasim is studying. The code is the source of truth; these pages describe it.

<!-- own-folders: data learning -->

## Start here

1. [`product/overview.md`](product/overview.md): what Star Search is and is not.
2. [`product/roadmap.md`](product/roadmap.md): where it stands and the order of work.
3. [`learning/LEARNING_MAP.md`](learning/LEARNING_MAP.md): what is waiting for Wasim's review.

## Capabilities

| Capability | Spec | Code | Tests | State |
|---|---|---|---|---|
| The map around us | [`product/specs/sky-map.md`](product/specs/sky-map.md), [`design/map-concept.md`](design/map-concept.md) | `web/src/lib/{render,deep,arrange,search,filter}/`, `web/src/components/{map,arrange,search,filter,deep}/` | beside the code; `web/e2e/` | Built on the real catalogues, from the nearest star to the oldest light |
| One star's panel, portrait and light curve | [`product/specs/star-panel.md`](product/specs/star-panel.md) | `web/src/lib/{pick,portrait,lightcurve}/`, `web/src/components/{panel,portrait,lightcurve}/` | beside the code; `web/e2e/` | Built |
| Star data for the map | [`data/MAP_DATA.md`](data/MAP_DATA.md), [`data/SOURCES.md`](data/SOURCES.md) | `src/starsearch/{data,mapdata}/` | `tests/` | 17,837 stars, 709,054 things beyond them, 15,571 light curves |
| Matching by light | [`product/specs/matching.md`](product/specs/matching.md) | `src/starsearch/algorithms/` | `tests/` | Built and run over every star with a light curve (CORE, awaiting review) |
| Knowing it is true | [`quality/accuracy.md`](quality/accuracy.md), [`quality/claims.json`](quality/claims.json) | `src/starsearch/truth/`, `src/starsearch/mapdata/calibrate.py`, `web/how-accurate/` | `tests/test_truth.py`, `tests/test_calibration.py`, `web/src/app/claims.test.ts` | Built 2026-12-24 |
| Credits and text pages | [`data/SOURCES.md`](data/SOURCES.md) | `web/src/components/credits/`, `web/how-it-works/`, `web/about-the-data/` | beside the code | Built |
| Access for agents | [`architecture/agent-access.md`](architecture/agent-access.md) | not built | none | After the first public map |

## Folders

| Folder | Answers |
|---|---|
| `product/` | What it is, the order of work, Wasim's decisions, how each capability behaves |
| `architecture/` | The stack and why, the front end's layout and shared rules, the design for agent access |
| `design/` | The family principles, the map concept, the build notes |
| `plans/` | One file per piece of work: `active/` and `archive/` |
| `quality/` | The checks, what is known to be wrong or unproven, what to try on real devices |
| `reference/` | Glossary |
| `data/` | **Only this product has it.** The open data sources, the rules each asks of us, the format of the map's files |
| `learning/` | **Only this product has it.** The study rules, the learning map, study notes, walkthroughs of CORE code |

Files in `data/` and `learning/` keep their upper-case names because source files and tests name them: `LEARNING_MAP.md`, `STUDY.md`, `SOURCES.md`, `MAP_DATA.md`, `CONNECTIVITY.md`.
