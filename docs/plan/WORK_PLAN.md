# Phase 2 work plan

Re-planned 2026-12-14 for speed. Wasim, 2026-12-13: "Push deadlines way earlier. We can
do much more quicker." The February 2027 target is gone. This plan aims at the
**smallest honest first public map** and says what paces it.

## The first public map (v0.1): what it is

It does the project's own thing, Earth-centred, and nothing more:

1. **Around us.** The 11,756 stars of the base catalogue (within 100 light years, or
   visible to the eye) at their true distances from Earth, seen from above the Galaxy's
   disc, with the zoom steps of the map concept (1 to 1,000 light years; the 10,000-step
   shows only the naked-eye giants and says so). Filled and hollow marks by distance class.
2. **Colour and brightness.** Temperature across, absolute magnitude up, with the
   uncertainty from the parallax.
3. **How light changes.** For the stars that have a TESS 2-minute light curve: each
   star placed by two measured numbers, its main period and its amplitude (both from the
   fingerprint). No 2-D projection of fingerprints in v0.1, which removes one CORE change
   from the critical path and keeps the arrangement explainable.
4. **One star's panel.** Figures with their sources, the portrait drawn by the fixed rule
   (with its "unknown" forms where radius or luminosity is missing), and the light curve
   if it has one.
5. **Find stars like this.** The ten nearest stars by fingerprint, among stars with a
   light curve, shown with threads around us.
6. **Credits and data.** The licence notices the sources require; "Copy as data, with
   sources".

Not in v0.1: In our sky, Size and Motion arrangements; agent tools (decided: after the
first public map); the deeper zoom data; Gaia DR4 light curves.

## The critical path

```
D1 TESS coverage ─► D2 light curves ─────────────┐
C1 ─► C2 ─► C3 drift ─► C4 period ─► C5 fingerprint ─► C6 similarity ─► D5 matches ─► R1 release
D3 map files, D4 sizes, F1–F4 front end (in parallel) ──────────────────────────────┘
```

The six CORE changes C1 to C6 are the only sequential chain; everything else runs beside
it. Writing them takes agents about three days. **What paces the release is how fast
Wasim reviews CORE code**, which the review-queue rule ties to writing.

### The review rule, decided 2026-12-14

Wasim chose the proposed rule: "Let it be written ahead - but remember, mark the core
things I have to review by myself at a later date" (now in `CLAUDE.md`). CORE changes are
written ahead on `phase-2` with no queue limit; **none merges to `main` until he has
reviewed it**; `docs/learning/LEARNING_MAP.md` shows what is waiting and how many lines.

So the release date is set by two things only: when the code is ready, and when Wasim
has reviewed C1 to C6.

| Milestone | Date (assumptions as before: workers from 15 December, no long MAST or Gaia outage) |
| --- | --- |
| C1 and C2 written | **Done 2026-12-14** (32 lines of code, walkthroughs written) |
| C3 to C6 written | 16 to 18 December |
| D2 light curves for 10,685 stars processed | 18 to 21 December (about 21 GB to read from the public bucket; run it on a machine with the bandwidth, not this shared sandbox) |
| Release candidate on `phase-2`, built on unreviewed CORE code (said so in `PROGRESS.md`) | 23 December |
| Stack change (Next.js to Vite and Preact), 14 Dec | **No date moves**: F0 lost about half a day, recovered by a simpler build; F1, F4 and F5 can start at once as before |
| Public on Vercel | When Wasim has reviewed C1 to C6: **24 December** if he reviews in one sitting that week; **4 January 2027** at two changes a week |

The original comparison of the two rules is kept below for the record.

| Wasim's review rate | Old rule (at most 2 waiting) | Rule adopted 2026-12-14 |
| --- | --- | --- |
| 2 a week | Public 5 January 2027 | Public 4 January 2027 |
| 4 a week | Public 30 December 2026 | Public 28 December 2026 |
| All six at once | Not possible | Public 24 December 2026 |

## Done

| Date | Package | Outcome |
| --- | --- | --- |
| 2026-12-13 | P0 | `.gitignore` fixed; data package and catalogue visible to git |
| 2026-12-13 | P1 | Study-tier line in every Python file; `tests/test_study_tiers.py` |
| 2026-12-13 | P2 | `python -m starsearch.data.connectivity`, live 6 of 6 |
| 2026-12-13 | P3 | `load_light_curve` with a 52 KB real sample |
| 2026-12-14 | Ruff pinned | `ruff==0.17.7` in `pyproject.toml` (decided 2026-12-13) |
| 2026-12-14 | P4 TIC lookup | `src/starsearch/data/tic.py` (SUPPORTING), by TIC ID or HIP number, batches of 500 |
| 2026-12-14 | P6 base catalogue | `python -m starsearch.mapdata.build`: 11,756 stars with distance and class, galactic position, absolute magnitude with uncertainty, temperature with source, motion, VSX label; `manifest.json` and `NOTICE.txt` |
| 2026-12-14 | P11 VSX labels | `src/starsearch/mapdata/crossmatch.py` (SUPPORTING): 3,482 labelled |
| 2026-12-14 | D1 TESS coverage | `src/starsearch/data/tess_coverage.py`: **10,685 of 11,756 base stars have a 2-minute light curve** (spot-checked against the bucket) |
| 2026-12-14 | D3 map files | `src/starsearch/mapdata/pack.py`: column files, nulls and units specified in `MAP_DATA.md`; first view about 0.2 MB |
| 2026-12-14 | D4 (part) temperatures, radius, luminosity | Every star joined to the TIC (HIP, Gaia ID, or position for the brightest); Sirius 9,712 K from the TIC; spectral-type estimate as the labelled last resort; radius and luminosity from the TIC |
| 2026-12-14 | Fixtures | `web/public/fixtures/map/`: 50 real stars, three real light curves, illustrative periods, amplitudes and matches (`python -m starsearch.mapdata.fixtures`) |
| 2026-12-14 | F0 to F10 briefs | `docs/plan/packages/`, each with the files it alone owns |
| 2026-12-14 | **C1** (CORE) | `rolling_median_by_sorting`, 17 lines; walkthrough `docs/learning/walkthroughs/2026-12-14-rolling_median_by_sorting.md`; **awaiting Wasim's review** |
| 2026-12-14 | **C2** (CORE) | `rolling_median`, 15 lines, 200,000 points in 0.14 s; walkthrough `docs/learning/walkthroughs/2026-12-14-rolling_median.md`; **awaiting Wasim's review** |

Tests (2026-12-14, clean environment from `pyproject.toml`): 225 passed, 4 deselected; Ruff clean.

## Front end on 2026-12-15

F0, F1, F2, F4 and F5 are built and pushed (`d5a8030`). Next, side by side: **F3** and
**F10**; small follow-ups F1b-F5b and F4b; data lead's **D4b** and **D2a**. Current state of
every package: `docs/plan/packages/README.md`. The release dates above do not move: the
front end is ahead of the CORE chain, which is still the critical path.

## Next, with dates

Every package: outcome; scope; acceptance; model; study tier; size; needs Wasim.
Non-CORE packages do not wait for reviews.

| # | Package | Dates | Tier | Model | Depends on | Acceptance |
| --- | --- | --- | --- | --- | --- | --- |
| D1 (done 14 Dec) | TESS coverage: TIC IDs for the base stars (TIC by HIP and by Gaia ID), then which have SPOC 2-minute light curves in which sectors (MAST observation query, batched) | 15 Dec | PLUMBING | Sonnet | P4 | A count of covered stars and the sector list, recorded in `CONNECTIVITY.md`; offline tests on saved responses |
| D2 | Light-curve batch: for covered stars, one sector each, fetch, clean (`load_light_curve`), store a display copy downsampled to about 2,000 points with provenance (`lightcurve_files.py`), sharded into about 100 files with an offset index (`MAP_DATA.md`); stream and discard the 2 MB originals (about 21 GB read in all) | 18–21 Dec | SUPPORTING (the downsampling) | Sonnet | D1, P3 | Files for every covered star; one test per step on the saved sample; disk use stays under 1.5 GB at any time |
| D3 (done 14 Dec) | Map files: the base catalogue packed for the browser (binary columns, names file, manifest, notice), stages 0 and 1 of `MAP_DATA.md` | 15–16 Dec | SUPPORTING | Sonnet | P6 | Read-back test of Sirius and Proxima; stage 0 under 0.25 MB |
| D4 (mostly done 14 Dec) | Sizes and missing temperatures: radius and luminosity from the TIC and Gaia DR3 FLAME where present; temperature from spectral type for the brightest stars with none (Sirius) | 16–17 Dec | SUPPORTING | Sonnet | P4, P6 | Every naked-eye star has a temperature or an explicit "unknown"; sources recorded |
| C1 (written 14 Dec) | Rolling median, simple (CORE) | done | CORE | Opus | none | 19 specification tests pass; walkthrough |
| C2 (written 14 Dec) | Rolling median, fast (CORE) | done | CORE | Opus | C1 | Slow test passes; walkthrough |
| C3 | Drift removal (CORE) | 16 Dec | CORE | Opus | C2, P3 | Before and after plot on the sample; walkthrough |
| C4 | Period search (CORE), using astropy's Lomb-Scargle, with the choices explained | 17 Dec | CORE | Opus | C3 | Recovers WASP-126's 3.289-day period from the live curve (network test) and a known eclipsing binary's |
| C5 | Fingerprint (CORE): period, amplitude and a few shape numbers, each explained (fixes the definition of `amplitude`) | 17–18 Dec | CORE | Opus | C4 | Same star, two sectors, close fingerprints |
| C6 | Similarity (CORE): ten nearest by fingerprint, brute force | 18 Dec | CORE | Opus | C5 | Known eclipsing binaries' matches are mostly eclipsing binaries (VSX labels) |
| D5 | Matches and the How-light-changes positions, precomputed for v0.1 | after C6 | PLUMBING | Sonnet | C6, D2 | One file per star with its ten matches and provenance |
| F0–F10 | Front end, eleven packages with exclusive files: briefs in `docs/plan/packages/` (from the designer's `docs/design/BUILD_NOTES.md`; revised 14 Dec for Vite and Preact). F0 resumes from its rewritten brief; F0, F1, F4 and F5 can start at once | 15–28 Dec | PLUMBING and SUPPORTING (scales, portrait rule) | Sonnet, Opus review | D3, D4; D5 for real matches (fixtures before) | The design's performance budget on a mid-range phone; accessibility checks in the concept |
| H1 (decided 14 Dec; stack revised the same day) | Hosting: Vercel on Wasim's Pro plan; a static Vite build of TypeScript and Preact, **not Next.js** (measured: Next.js's empty frame used 91% of the map's JavaScript budget, Preact's 4%) | done | PLUMBING | Opus | Wasim | Recorded in `STACK.md` |
| R1 | Release checks and checkpoint: credits and licence notices, accessibility, performance, every figure's source | 2 days before release | PLUMBING | Opus | all | Wasim approves at the checkpoint |

## After v0.1

- Agent tools, local first (P12 in the 2026-12-13 plan; design in
  `docs/architecture/AGENT_ACCESS.md`), then hosted.
- In our sky, Size and Motion arrangements.
- A 2-D "light map" projection of fingerprints (CORE).
- Deeper zoom data (AT-HYG to magnitude 11, then Gaia) and Gaia DR4 light curves once its
  data server is reachable.
- VSX labels for faint nearby stars (per-star queries, or an upload cross-match).

## Housekeeping

- CI: GitHub's billing lock is cleared, so the workflow can run on `phase-2`. Its Ruff is
  now pinned to 0.17.7, which also formats Python code blocks in Markdown.
