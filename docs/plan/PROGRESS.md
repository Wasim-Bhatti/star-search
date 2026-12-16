# Progress

**Current (2026-12-15):** Phase 2, towards the first public map (v0.1, `WORK_PLAN.md`).
Front end built and pushed on `phase-2` (head `d5a8030`): F0 frame, F1 data adapter, F2
map, F4 portrait, F5 light curve. The Vercel preview builds (Root Directory `web`,
`"framework": "vite"`). **Next, side by side:** F3 (picking and the star panel, where the
portrait and the light curve first appear) and F10 (credits and the two text pages).
Then the small follow-ups F1b-F5b and F4b part 1, and the data lead's D4b (radius and
luminosity) and D2a. CORE C3 to C6 and D2 (light curves for 10,685 stars) still to write.
Wasim's own try on the preview: `docs/plan/TRY_ON_DEVICES.md`.
**CORE code awaiting Wasim's review on `phase-2`:** C1 and C2 (the rolling median, 32
lines; `docs/learning/LEARNING_MAP.md`). No public page uses them yet.
**Tool 1, Light curve viewer:** Exercises 0 to 2 done; Exercise 3 (rolling median) written
as CORE C1 and C2, awaiting review; Exercise 4 (drift removal, C3) next.
**Front-end stack (2026-12-14):** Vite, TypeScript and Preact on Vercel, not Next.js
(`docs/architecture/STACK.md`). F0 resumes from its rewritten brief.
**Target (2026-12-14, after the review rule changed):** release candidate 23 December;
public on 24 December if Wasim reviews C1 to C6 in one sitting, otherwise 4 January 2027
(`WORK_PLAN.md`). Earlier wording, kept: "the first public map on **Tuesday 5 January
2027** under the current review rule at two CORE reviews a week; as early as 24 to 28
December 2026 if Wasim adopts the proposed rule and can review four to six CORE changes that
week." Assumptions and the full table: `WORK_PLAN.md`. (The February 2027 target set on
2026-12-12 is withdrawn: "Push deadlines way earlier.")

## Tool 1: Light curve viewer

Done when: any star in one TESS sector returns a plot in under five seconds.

### Week 1: see the data
- [x] Exercise 0: environment set up, tests run (2026-12-13)
- [x] Exercise 1: bucket layout confirmed (2026-12-13, live listing; `docs/data/CONNECTIVITY.md`)
- [ ] Exercise 2: one light curve loaded and plotted (loaded and tested 2026-12-13; plot not made)

### Week 2: clean the data
- [x] Exercise 3: `rolling_median` written (CORE C1 and C2, 2026-12-14), tests pass; walkthroughs written; **Wasim's review pending**
- [x] Exercise 3b: performance check passes (`pytest -m slow`: 200,000 points in 0.14 s)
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

- **2026-12-15 (data lead, documents only)** Read the F4 and F5 reports and the code at
  `d5a8030`. Recorded the Vercel settings in `STACK.md`. Reordered `LEARNING_MAP.md` (CORE
  first; counts at the top: 2 CORE changes and 32 lines waiting, 24 SUPPORTING modules not
  yet reviewed) and confirmed the workers' tiers, proposing one raise (`read.ts`). Found
  by a MAST query that the missing radius and luminosity of Algol, Betelgeuse, Arcturus
  and Sirius, and Proxima's luminosity of 0, are the TIC's own values: fix is D4b (Gaia
  FLAME, then derived values, each with its source). Corrected the light-curve facts (a
  dot is a group of 6 to 9 measurements; a curve is about 23 to 25 days). Briefs: F3 and
  F10 ready to start now; new F1b-F5b, F4b, D4b and D2a. Device checklist written.
- **2026-12-16 (F4b, the portrait: the same on every device, and the size rule, written; numbers in `/home/claude/swarm/reports/p2-star-search-F4b.md`)** The grain of the portrait now uses a whole-number hash only (FNV-1a of the id text, mixed with the cell, MurmurHash3 finaliser, divided by 2^32), so it is the same in every browser engine. The disc size is fitted to the picture on Wasim's answer of 2026-12-15: 0.1 to 1,000 Suns span the sizes the picture has (at 11 rows: 2.3 rows for the Sun, 3.7 for 100 Suns, 4.4 at 1,000), so Arcturus and Betelgeuse draw larger than Algol; only a star beyond 1,000 Suns is called too big to draw to scale. Colour, glow and the unknown forms are unchanged. `golden.json` is regenerated from a new slow BigInt version (`slow-reference.mjs`, SUPPORTING, row 20a); rows 19, 20 and 22 of `LEARNING_MAP.md` say what changed, reviewed column empty. The designer's reference script still has the old hash and size rule. No CORE code. Not committed.
- **2026-12-15 (F10, credits and the two text pages, written; numbers in `/home/claude/swarm/reports/p2-star-search-F10.md`)** `web/how-it-works/index.html` (what the map, the panel, the portrait and the light curve do today, what is measured and what is drawn, and plainly what is not ready: "Find stars like this" and the search box) and `web/about-the-data/index.html` (each source, its licence and what we took from it, in plain HTML that reads without script), plus `web/src/components/credits/` (one external module script that reads `stars/manifest.json` through F1's `fetchSource`, checks and bounds it, and lists every source with its release and licence, then the text of `NOTICE.txt`, all as text). `NOTICE.txt` is fetched by a small same-site request in the credits folder because `fetchSource` only allows `.json` and `.bin`. Credits are written only from what each source page states; gaps are listed in the report for the data lead. No CORE code, no SUPPORTING file. Not committed.
- **2026-12-15 (F3, picking and the star panel, written; numbers in `/home/claude/swarm/reports/p2-star-search-F3.md`)** `web/src/lib/pick/` (a grid of screen positions, nearest star within 22 px, checked against a brute-force search on random points; 1 microsecond per move with 120,000 stars spread out, 201 microseconds with all of them in one patch) and `web/src/components/panel/` (star panel, hover card, rings, keyboard path: arrows, Enter, Escape). The panel shows kind and distance, the portrait with the name, the light curve or "No light curve yet", a figures table with a source on every row, "Find stars like this" (shown only with a light curve, and says it is not ready), "Open the raw data" and "Copy as data, with sources". A missing or zero width or brightness says "not yet known" (Algol, Betelgeuse, Rigel, Arcturus, Sirius, Proxima). JavaScript now 36.1 kB gzip (24.2%, was 22.4). Two SUPPORTING files (`figures.ts`, `figures.test.ts`, rows 27 and 28), reviewed column empty. No CORE code. Not committed.
- **2026-12-15 (F5, light curve display, written; numbers in `/home/claude/swarm/reports/p2-star-search-F5.md`)** `web/src/lib/lightcurve/` and `web/src/components/lightcurve/`: reads the binary light curve through the index, draws one dot for every usable point on a canvas (no line, no averaging, so gaps are empty and a one-point dip survives), SVG axes in days and percent of usual brightness, a gold playhead moved by transform from a shared-clock interface (hidden under reduced motion), and plain words for a screen reader that name range, lowest and highest dots and gaps, and nothing about dips. Redraw of 1,949 to 2,000 points 0.35 ms (0.85 ms at 4x slowdown). Adds 4.4 kB gzip of JavaScript once F3 mounts it; app still 22.4 kB gzip (14.9%). Three SUPPORTING files in `LEARNING_MAP.md` (rows 2t to 2v), reviewed column empty. No CORE code. The display files hold group medians, so the design's "one dot every 2 minutes" is replaced by a line worked out from the file. Not committed.
- **2026-12-15 (F4, portrait generator, written; numbers in `/home/claude/swarm/reports/p2-star-search-F4.md`)** `web/src/lib/portrait/` and `web/src/components/portrait/`: one pure function draws a star from its temperature, radius and luminosity by the fixed rule (disc 3.8 + 1.6 x log10(radius) rows, glow 0.35 + 0.45 x log10(luminosity + 1) rows, grain from the AT-HYG id only), a port of the design's reference with golden strings from it; a `<pre>` component with a text alternative and a caption that names every missing or estimated figure (grey, outline, no glow, estimate, "not to scale"). Nothing moves. 21 by 11 in panels at 14, 12 and 10 px. Adds 2.8 kB gzip of JavaScript once F3 mounts it; the app is still 22.4 kB gzip (14.9% of budget) because nothing imports it yet. Five SUPPORTING files added to `docs/learning/LEARNING_MAP.md` (rows 2o to 2s) with "reviewed by Wasim" empty. No CORE code. The fixtures hold Proxima Centauri's luminosity as exactly 0, which the portrait reads as unknown. Not committed; waiting for the orchestrator.
- **2026-12-14 (F2, renderer, camera and scale ladder, written; numbers in `/home/claude/swarm/reports/p2-star-search-F2.md`)** `web/src/lib/render/` and `web/src/components/map/`: one instanced WebGL2 draw for every star, the camera as a few numbers, sure/rough/unknown marks, dust near the centre, a scale bar and 1 to 10,000 light-year ladder that agree with the camera to the pixel, and labels that never overlap (brightness, then name). Canvas 2D still frame without WebGL2; lost graphics context is rebuilt. Four SUPPORTING files (`lod.ts`, `marks.ts`, `scale.ts`, `labels.ts`) added to `docs/learning/LEARNING_MAP.md` with "reviewed by Wasim" empty. No CORE code. One edit to F0's `src/app/App.tsx` to mount the map. Not committed; waiting for the orchestrator.
- **2026-12-14 (F1, data adapter, done)** `web/src/lib/data/`: loads the star columns, text, `light_features.json`, `matches.json` and the light-curve index; every file is checked at the boundary and refused with an error that names the file and the rule; derives light years, the Around us position (y down), colour and dot size once. Sirius, Proxima Centauri and an unknown-distance star worked by hand in tests. Cold decode at 4x CPU slowdown, 11,756 synthetic rows in the real format: first view (5 columns) 20 to 41 ms, all 37 columns 33 to 67 ms (loaded 2-core machine). Adds about 5.0 kB gzip when the app imports the loader (6.6 kB for the whole API); not yet imported by `App.tsx`. 211 unit tests, 6 browser tests. New SUPPORTING modules are rows 2g to 2j in `LEARNING_MAP.md` (reviewed column empty); four STUDY entries added. No CORE code.
- **2026-12-14 (F0, done on Vite and Preact)** Frame built: tokens, fonts, top bar, bottom slots, panel and sheet, buttons, tag, skeleton folders, three pages, `vercel.json` headers. Empty frame JavaScript 5.4 kB gzip (1 file, no inline script); CSS 2.4 kB. Typecheck, 33 unit tests, 25 browser tests (axe, CSP) pass; `npm audit` 0; ruff clean, 226 pytest passed.
- **2026-12-14 (stack decision)** The data lead rebuilt F0's empty Next.js route in a
  scratch folder and got the same 136.7 kB gzip; Vite with Preact and hooks measured
  5.9 kB gzip with no inline script. Decision: no Next.js; Vite, TypeScript and Preact on
  Vercel, a strict security policy with no `'unsafe-inline'`, and the budget defined as
  150 kB gzip level 9 of all JavaScript the map page can load. Briefs F0 to F10 and the
  README revised. No dates move.
- **2026-12-14 (F0, stopped at the measurement)** Front-end package F0 installed Next.js 16.5.1 and measured the empty frame: 136.7 KB gzipped JavaScript (116.3 KB brotli), more than half of the map's 150 KB, so F0 stopped before building the frame and reported to the orchestrator (`STACK.md`, caution 4). `npm audit`: 0 vulnerabilities. Nothing else built yet.
- **2026-12-14 (later)** Review rule changed by Wasim: CORE written ahead, merged to
  `main` only after his review. Wrote CORE C1 and C2 (rolling median) with walkthroughs.
  Front end unblocked: file formats and field names in `MAP_DATA.md`, 50-star fixtures
  with three real light curves, 10,685 of 11,756 base stars have a TESS 2-minute light
  curve, Sirius 9,712 K from the TIC, F0 to F10 briefs. Stack recorded (Vercel, Next.js
  static export, WebGL2). Tests in a clean environment: 226 passed; Ruff clean.
- **2026-12-14** Wasim's decisions recorded (`docs/product/FOCUS.md`): non-commercial,
  distance classes, agent tools after the first public map, near stars first, portraits
  by rule, first three arrangements. Ruff pinned to 0.17.7. Built the TIC lookup, the
  base catalogue (11,756 stars; 11,154 sure distances) and the VSX cross-match (3,482
  labels), live. Re-planned for a first public map in late December or early January.
  Tests: 137 passed, 19 xfailed; Ruff clean.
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
