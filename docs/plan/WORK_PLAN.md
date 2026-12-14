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

### Dates under the two rules

Assumptions: work starts Tuesday 15 December 2026; a front-end worker runs F1 to F4 in
parallel from that day; each CORE change takes an agent about half a day including its
walkthrough; Wasim reviews on Saturdays at the stated rate; integration after the last
CORE change takes three days, release checks and his checkpoint two; hosting is decided
by 21 December; D1 finds at least 1,000 base stars with a TESS light curve; no long
outage at MAST or Gaia.

| Wasim's review rate | Current rule: at most 2 CORE changes or 300 lines awaiting review | Proposed rule: write ahead on `phase-2`, nothing CORE merges to `main` until reviewed |
| --- | --- | --- |
| 2 CORE changes a week (Saturdays) | C1–C2 written 15–16 Dec, reviewed 19 Dec; C3–C4 written 20–21 Dec, reviewed 26 Dec; C5–C6 written 27–28 Dec, reviewed 2 Jan; integration 29 Dec to 1 Jan. **Public: Tuesday 5 January 2027** | All six written by 18 Dec; release candidate on `phase-2` by 23 Dec; reviews 19 Dec, 26 Dec, 2 Jan. **Public: Monday 4 January 2027** |
| 4 CORE changes a week (holidays) | C1–C2 reviewed 17 Dec, C3–C4 by 21 Dec, C5–C6 by 25 Dec; integration 26–28 Dec. **Public: Wednesday 30 December 2026** | Reviews 19–20 Dec (four) and 23 Dec (two). **Public: Monday 28 December 2026** |
| All six in one sitting (about 4 to 5 hours, assumption) | Not possible: only two can be waiting at once | Release candidate 23 Dec, reviewed in one sitting that day. **Public: Thursday 24 December 2026** |

**What the choice costs.** At two reviews a week the rules differ by one day: the
review rate decides. The proposed rule pays off only if Wasim can review several changes
together, and it adds two things the current rule lacks: CORE code is exercised in the
real pipeline before he reads it (so he reviews code that has met real data), and the
learning map's queue may grow to six. It also needs one discipline the current rule
does not: `main` must never receive unreviewed CORE code, which the orchestrator checks
at each merge against the learning map. The rule in `CLAUDE.md` is unchanged until
Wasim decides.

**The date I would defend:** Tuesday 5 January 2027 under the current rule at two
reviews a week; Monday 4 January 2027 under the proposed rule at the same rate; 24 to 28
December 2026 only if Wasim can review four to six CORE changes in the week before
Christmas.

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

Tests: 137 passed, 19 xfailed, 4 deselected; 3 network tests passed live; Ruff clean.

## Next, with dates

Every package: outcome; scope; acceptance; model; study tier; size; needs Wasim.
Non-CORE packages do not wait for reviews.

| # | Package | Dates | Tier | Model | Depends on | Acceptance |
| --- | --- | --- | --- | --- | --- | --- |
| D1 | TESS coverage: TIC IDs for the base stars (TIC by HIP and by Gaia ID), then which have SPOC 2-minute light curves in which sectors (MAST observation query, batched) | 15 Dec | PLUMBING | Sonnet | P4 | A count of covered stars and the sector list, recorded in `CONNECTIVITY.md`; offline tests on saved responses |
| D2 | Light-curve batch: for covered stars, one sector each, fetch, clean (`load_light_curve`), store a display copy downsampled to about 2,000 points with provenance; stream and discard the 2 MB originals | 16–17 Dec | SUPPORTING (the downsampling) | Sonnet | D1, P3 | Files for every covered star; one test per step on the saved sample; disk use stays under 1.5 GB at any time |
| D3 | Map files: the base catalogue packed for the browser (binary columns, names file, manifest, notice), stages 0 and 1 of `MAP_DATA.md` | 15–16 Dec | SUPPORTING | Sonnet | P6 | Read-back test of Sirius and Proxima; stage 0 under 0.25 MB |
| D4 | Sizes and missing temperatures: radius and luminosity from the TIC and Gaia DR3 FLAME where present; temperature from spectral type for the brightest stars with none (Sirius) | 16–17 Dec | SUPPORTING | Sonnet | P4, P6 | Every naked-eye star has a temperature or an explicit "unknown"; sources recorded |
| C1 | Rolling median, simple (CORE) | 15 Dec | CORE | Opus | none | 19 specification tests pass; walkthrough |
| C2 | Rolling median, fast (CORE) | 16 Dec | CORE | Opus | C1 | Slow test passes; walkthrough |
| C3 | Drift removal (CORE) | per table above | CORE | Opus | C2, P3 | Before and after plot on the sample; walkthrough |
| C4 | Period search (CORE), using astropy's Lomb-Scargle, with the choices explained | per table | CORE | Opus | C3 | Recovers WASP-126's 3.289-day period from the live curve (network test) and a known eclipsing binary's |
| C5 | Fingerprint (CORE): period, amplitude and a few shape numbers, each explained | per table | CORE | Opus | C4 | Same star, two sectors, close fingerprints |
| C6 | Similarity (CORE): ten nearest by fingerprint, brute force | per table | CORE | Opus | C5 | Known eclipsing binaries' matches are mostly eclipsing binaries (VSX labels) |
| D5 | Matches and the How-light-changes positions, precomputed for v0.1 | after C6 | PLUMBING | Sonnet | C6, D2 | One file per star with its ten matches and provenance |
| F1–F4 | Front end (worker; design in `docs/design/`): map shell and Around us with zoom; star panel with portrait and light curve; Colour and brightness; How light changes with threads | 15–28 Dec | PLUMBING and SUPPORTING (scales, portrait rule) | Sonnet, Opus review | D3, D4; D5 for real matches (fixtures before) | The design's performance budget on a mid-range phone; accessibility checks in the concept |
| H1 | Hosting: static files (GitHub Pages or S3) | decide by 21 Dec | PLUMBING | Opus | Wasim | Decision recorded in `STACK.md` |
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
