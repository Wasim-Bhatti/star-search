# F6. Arrangement switch and its animation

## Resume here

- **State:** verified by the orchestrator on 2026-12-16 and committed. The bar and charts are built and tested on a test page; mounting them in the real app is plan `f6b-mount-arrangements`
- **Last verified:** 2026-12-16, orchestrator: typecheck, unit tests, build, measure (37.1 kB gzip, 24.8%; F6 is not mounted), contrast, 190 browser tests (1 skipped), ruff, 274 Python tests
- **Next action:** none here; see `docs/plans/active/f6b-mount-arrangements.md`
- **Blocker:** none

## Objective

A visitor can switch the same stars between three arrangements and watch them glide: Around us (home), Colour and brightness (the Hertzsprung-Russell diagram) and How light changes (period against amplitude). The bar sits in the bottom bar and folds into an "Arranged: Around us" button and a sheet on narrow screens. Each chart says what it leaves out and why, with the counts. For the visitor, the point is to see that where a star sits depends on what is asked of it.

Design source: `docs/design/build-notes.md` (F6) and `docs/design/map-concept.md` ("Arrangements", "The first release"). Study tier: SUPPORTING for the chart scales and the placing of stars (they change what visitors see); the rest is PLUMBING. Common acceptance: `docs/architecture/front-end.md` ("Common acceptance for every package").

## Scope

- **In:**
  - The bar (Around us, Colour and brightness, a divider, How light changes with its own mark), the folded button and the sheet.
  - The two charts as star positions for F2's blend: log temperature across (40,000 K hot on the left to 2,000 K), absolute magnitude up, the Sun marked, rough stars hollow (F2's own mark), unknown distances and unknown temperatures left out with the counts said on screen, estimated temperatures marked with a +.
  - How light changes: period across (log, 1 hour to 27 days), amplitude up (log, 100% to 0.01%), the band beyond 13.5 days shaded "Too slow to measure in one 27-day sector", only stars with a light curve, region names from `vsx_type`.
  - The glide: 800 ms, eased. With "reduce motion", no glide and no frame at all.
- **Out:**
  - Size, Motion and In our sky: no control exists in the first release (a test checks this).
  - A cross-fade under reduced motion and "Hold still": F9.
  - Picking, names and rings on a chart, and fading a single star: F2 and F3 (see "Hand-offs").
  - The address of a view (arrangement in the URL): not asked for in the brief.

## Read first

1. `docs/architecture/front-end.md` (the shared rules and who owns which folder).
2. `docs/design/build-notes.md`, F6 and "Shared rules"; `docs/design/map-concept.md`, "Arrangements".
3. `docs/data/MAP_DATA.md` ("Files for the browser": `teff_k`, `abs_mag`, `teff_is_estimate`, `vsx_type`, `has_light_curve`, `light_features.json`).
4. `web/src/components/map/controls.ts` (the `MapHandle` F6 drives: `setTargetPositions`, `setBlend`) and `web/src/lib/render/gl.ts`.

## Files

`web/src/lib/arrange/**`, `web/src/components/arrange/**`, `web/e2e/F6/**`. Nothing else was edited.

| File | Tier | What it is |
|---|---|---|
| `lib/arrange/scales.ts` | SUPPORTING | The four axes and which values get a label |
| `lib/arrange/place.ts` | SUPPORTING | Where each star goes on a chart, and the counts of those left out |
| `lib/arrange/layout.ts` | PLUMBING | The chart's rectangle at each width; thinning labels |
| `lib/arrange/glide.ts` | PLUMBING | 800 ms, the easing, the chart-to-chart blend |
| `lib/arrange/regions.ts` | PLUMBING | Plain-English names for VSX types and where they sit |
| `lib/arrange/arrangements.ts`, `index.ts` | PLUMBING | The three arrangements; the folder's public face |
| `components/arrange/arranger.ts` | SUPPORTING | What the map does on a choice: load, place, hand over, glide, queue |
| `components/arrange/ArrangeSwitch.tsx`, `arrange.css` | PLUMBING | Bar, folded button, sheet |
| `components/arrange/ArrangeChart.tsx`, `chart.css` | PLUMBING | Axes, labels, band, counts, + marks, over the map |
| `components/arrange/words.ts`, `useArranger.ts`, `index.ts` | PLUMBING | Every word shown; the hooks; the public face |
| `e2e/F6/*` | PLUMBING | A test page (`harness.tsx`), synthetic 12,000 stars, the browser tests |

## Wiring

F6 does not edit `web/src/app/App.tsx` (F0 owns it), so the app does not show the bar yet. The test page `e2e/F6/harness.tsx` is the app plus these four lines, and the tests run on it. F0 adds them to `App.tsx`:

```tsx
import { ArrangeChart, ArrangeSwitch, useArranger } from "../components/arrange";
// inside App(), after `controls` and `source` exist:
const arranger = useArranger(stars, source, controls);
// in <Frame ...>:   bottomStart={arranger !== null ? <ArrangeSwitch arranger={arranger} /> : null}
// in its children, straight after <StarMap ... />:   {arranger !== null ? <ArrangeChart arranger={arranger} /> : null}
```

`ArrangeChart` must be a child of the map's box (it sets `data-arrangement` on the nearest `.stage` and watches its parent for size).

## Steps

- [x] Tests first: scales (the Sun, Algol, both ends of every axis), place (every reason for leaving a star out, counted once), glide, layout, regions, words, tiers, the arranger with a fake map and a hand-wound clock
- [x] `scales.ts`, `place.ts`, `layout.ts`, `glide.ts`, `regions.ts`, `arrangements.ts`
- [x] `arranger.ts`: load, place, glide (card for Around us, CPU for chart to chart), queue, reduced motion, resize, failure
- [x] `ArrangeSwitch`, `ArrangeChart`, styles, words
- [x] Browser tests on a test page: real pixels, glide timing, reduced motion, four widths, axe, policy, speed with 12,000 stars at 4x
- [x] Pictures at 1440, 768, 390 and 320 in `/home/claude/swarm/star-search-f6-screens/`
- [ ] F0: the four lines of "Wiring"
- [ ] F2: the three changes of "Hand-offs"

## Done when

- [x] Vitest: the Sun (5,772 K, absolute magnitude 4.83) lands at 64.6% across and 54.9% down; Algol (2.87 days) at 65.4% across (`scales.test.ts`, `place.test.ts`, and again in real pixels in `e2e/F6`).
- [x] The glide takes 800 ms (`e2e/F6`: 790 to 1100 ms from "moving" to "landed").
- [~] The glide at 60 frames a second with 12,000 stars at 4x slowdown, under 1 ms of JavaScript per frame: the arranger's own JavaScript is a median of 0 to 0.2 ms a frame and at most 1.4 ms (see "Checks"). **60 frames a second was not verified**: this sandbox draws WebGL in software and managed 12 to 16 frames in an 800 ms glide at 4x. The whole page's JavaScript was a median of 0.1 ms a frame.
- [x] No Size, Motion or In our sky control exists (`e2e/F6`, "has Around us, ... and nothing else", at 1440 and with the sheet open at 390).
- [x] With "reduce motion" on, nothing moves: one jump, no frame requested, `document.getAnimations()` empty.
- [x] The common acceptance: under the policy with no violation and no foreign request, axe clean at 1440, 768, 390 and 320 on all three arrangements, no sideways scroll.

## Checks

Run from `web/` with `PATH=/opt/node22/bin:$PATH`, each wrapped in `flock /home/claude/swarm/heavy.lock nice -n 10 timeout 20m`.

| Command | Expected | Result (2026-12-16, F6 worker) |
|---|---|---|
| `npm run typecheck` | exit 0 | exit 0 |
| `npm test` | exit 0 | exit 0, 43 files, 909 tests passed (135 of them in `src/lib/arrange` and `src/components/arrange`) |
| `npm run build` | exit 0 | exit 0 |
| `npm run measure` | under 150 kB gzip | 37.1 kB, 24.8%, for the app as it is (F6 is not mounted). With the four lines of "Wiring" on a scratch copy: 42.9 kB, 28.6% |
| `npm run contrast` | every pair "ok" | every pair "ok"; the one "not allowed (as expected)" row is the script's own check |
| `CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome npx playwright test` | all pass | 190 passed, 1 skipped, 0 failed, 5.5 min |
| `npx playwright test e2e/F6` | all pass | 32 passed, 58.6 s |
| Scratch copy of `web/` in `/tmp/f6-wired/web` with `App.tsx` wired, `npm run build` then `npx playwright test --grep-invert "12,000 stars"` | nothing else breaks | 187 passed, 1 skipped, 1 failed: the F0 test named in "Hand-offs" (it assumed an empty slot). The two 12,000-star speed tests were left out of this run |

Notes on the runs:

- An earlier full run had one failure, F2's `perf.spec.ts` "the 4x throttle is really on" (a ratio of 2.48 against more than 2.5). It is a self-check of F2's test on a shared machine; it passed when the machine was quieter (`npx playwright test e2e/F2/perf` alone, and in the later full run). It was not changed.
- The first wired trial failed 27 tests; the cause was the specificity clash in "Decisions and discoveries" (fixed in `arrange.css`). The repeat is the row above.
- `npm run typecheck` is not run on the scratch copy: one portrait test (`src/lib/portrait/portrait.test.ts`) imports a file under `docs/` by a relative path that does not exist under `/tmp`.
- A real phone and a real GPU were not used. The tests run in headless Chromium with software WebGL.

## Decisions and discoveries

- **2026-12-16: the brightness axis runs from -10 to +17, not -10 to +10 as the brief says.** The nearest stars are mostly red dwarfs fainter than +10 (Proxima Centauri +15.6, Barnard's Star +13.5), and 12 of the 50 fixture stars lie beyond +10. With the brief's range the most numerous nearby stars would be off the chart. One constant (`ABS_MAG_AXIS` in `scales.ts`) changes it back. Temperature runs from 40,000 K to 2,000 K for the same reason. A star beyond an edge is counted ("beyond the edges of the chart") and not pushed onto the edge.
- **2026-12-16: each star left out is counted under one reason only**, in this order: no known distance, no brightness, no temperature, beyond an edge. The counts add up to the whole catalogue. "392 without a reliable distance and 586 without a temperature" in the concept will therefore read as 392 and fewer than 586 ("1 more with no known temperature"), because a star with neither is counted once, under distance.
- **2026-12-16: the glide between two charts is done on the CPU, one array upload a frame.** The renderer always blends from Around us to one target, so it cannot glide chart to chart. Around us to a chart and back stay on the card (one number a frame). Measured at 4x with 12,000 stars: median 0.2 ms, at most 1.4 ms a frame. Going home between two charts would take 1.6 s and show a map nobody asked for.
- **2026-12-16: a choice made during a glide waits for it to land, and only the latest is kept.** Starting from a half-way state needs the map's positions at that instant in JavaScript, which is the work the card is there to avoid.
- **2026-12-16: the "+" for an estimated temperature** is a small cross drawn on a 2D canvas over the chart, once the stars have landed. It is not part of the star shader (F2's). The sheet and notes say what it means.
- **2026-12-16: the counts and the legend are at the top left under the name;** the legend ("True brightness is the absolute magnitude...", the hollow ring, the +) is behind "How to read this chart", so the counts stay on screen and the chart keeps its height on a phone.
- **2026-12-16: the bar is a named region (`<section aria-label="Arrange the stars">`)**, not a group. The frame's bottom bar is outside every landmark, and axe's `region` rule flagged the bar until it had its own.
- **2026-12-16: paths.** The plan named "the common acceptance in the README"; that README is now `docs/architecture/front-end.md` (found through `docs/README.md`). Every other path in the brief exists.
- **2026-12-16: dimming.** The map's shader dims any star whose centre lies under a name label, using the labels' Around-us places. On a chart those labels are hidden but the dimming remains, so a few stars look grey (see "Hand-offs", F2, change 2).
- **2026-12-16: the first wired trial found a real bug the test page had hidden.** In the built app the frame's sheet (`styles/frame.css`, `.pill { display: inline-flex }`) loads after the component styles, so it beat `.arrange__fold { display: none }` and the folded button showed on a wide screen on top of "Travel outward". The test page loaded the sheets the other way round. Fixed twice: the rules in `arrange.css` now name `.arrange .arrange__fold` (two classes win in either order), and the test page now loads its sheets in the built page's order.
- A star with a light curve but no period yet (Proxima Centauri in the fixtures) is left out of How light changes and counted ("36 with no period measured yet"), not given a made-up place.

## Hand-offs

**F0 (`App.tsx`):** the four lines of "Wiring". Tried on a scratch copy of `web/` in `/tmp` (see "Checks"): with the lines in, the built app is 42.9 kB gzip, 28.6% of the budget (37.1 kB without F6). One F0 test then needs a change, because it assumed an empty slot: `e2e/F0/frame.spec.ts` "the pill and round buttons are at least 44 px high" injects one stand-in `.pill` into `.bottombar__start` and looks for exactly one `.pill`; with the bar mounted there are five (the real bar, the fold button, and the stand-in). Make it check every `.pill` (or drop the stand-in).

**F2 (`lib/render/**`, `components/map/**`).** These are not F6's files; each is needed for charts to be complete.

1. **The map's own positions must follow the blend** (`screenPosition` / `project` in `controller.ts`). Today they are always Around-us places. Effects: F3's picking, hover card and rings, and the arrow keys (F8), act on the wrong stars on a chart; names are placed for Around us. Fix: keep the array given to `setTargetPositions` and, when `blend > 0`, return `lerp(aroundPx, centre + target, blend)`. Then the names can appear beside chart stars too, and F6's CSS (`chart.css`) can stop hiding `.map__words`, `.pick__ring` and `.hover-card`, and the click shield in `ArrangeChart.tsx` can go.
2. **Dimming under labels must stop while `blend > 0`** (set `labelCount` to 0 in `render()`), or follow change 1. Until then a few stars on a chart are dimmed by invisible labels.
3. **A fade for stars with no position, and a "from" position.** The brief says stars with no place fade over the glide; the shader has no opacity per star, so F6 sends them far off the map (`NO_POSITION_PX`) and they fly away. A one-bit flag in `aInfo` ("hidden in the target") with `opacity *= 1.0 - uBlend` fixes it. Separately, a second position buffer ("from") would let two charts glide on the card, and F6's per-frame upload (`lerpPositions`) could be removed.

**F3 / F8:** on a phone the star panel is a fixed bottom sheet at `z-index: 20` over the whole stage, so it covers the arrangement button (the bottom bar is inside the stage). Close the panel first. F8: the keyboard path in `PickLayer` still picks by Around-us places on a chart until F2's change 1.

**F9:** `data-arrangement` on `.stage` and the arranger's `reducedMotion()` are the two places to hook. Under reduced motion F6 already jumps with no frame; F9 owns the 150 ms cross-fade and "Hold still".

**F10 ("How it works"):** needs one line that more arrangements arrive as the data allows (the sheet already says so), and a sentence on what each chart leaves out.

**Docs outside F6's files** that describe behaviour F6 adds: `docs/product/specs/sky-map.md` ("Not built yet" still lists the other arrangements), `docs/README.md` (capabilities table). Left for the orchestrator.

## Risks and how to undo

- **Risk:** the brightness range differs from the brief. Undo: change `ABS_MAG_AXIS.to` to 10 in `scales.ts` and the numbers in `scales.test.ts` and `place.test.ts` (0.5493 and 4.83's place).
- **Risk:** `ArrangeChart` hides some of F2's and F3's classes by name in `chart.css`. Undo: remove the block at the end of `chart.css` once F2's changes land.
- **Risk:** the chart-to-chart glide uploads 8 bytes a star each frame. At 120,000 stars (stage 1 in `MAP_DATA.md`) that is about 1 MB a frame; measure it before the catalogue grows, or take F2's change 3.
- **Undo F6 entirely:** delete the three owned folders' new files and restore the two placeholder `index.ts`; nothing else was touched.

## Outcome

Filled in when the plan is archived: what shipped, the commit, what was not verified.
