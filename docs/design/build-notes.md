# Build notes for the map's first release

Written 2026-12-14 by the map designer, for the front-end workers who start on 15
December. The design is `map-concept.md` and the canvas section "Version 2" (pictures in
`concept/screens/v2/`). The data is `docs/data/MAP_DATA.md`. The plan is
`docs/product/roadmap.md` (packages F1 to F4 there are split more finely here).

Where this page names a data field that does not exist yet, it is marked **proposed**:
confirm the name with the data lead before building on it.

## The rendering decision

**Draw the stars with plain WebGL2: one instanced point shader, no rendering library.
Put every word, control and panel in ordinary HTML over it.** Keep Next.js, as in
`docs/architecture/stack.md`, exported as static files and served by Vercel; the map is
one client-side component. Recording this in `stack.md` is the data lead's call.

Why:

1. **The core trick is cheap on the GPU and expensive anywhere else.** Each star holds
   one position per arrangement (Around us, Colour and brightness, How light changes).
   Switching arrangement is a single number going from 0 to 1 that the vertex shader
   uses to blend two positions. That is the same cost for 12,000 stars or 500,000. On the
   CPU (Canvas 2D), redrawing 12,000 moving points every frame on a mid-range phone is
   unlikely to hold 60 frames a second (not measured; measure it in F2 if in doubt), and
   the catalogue is meant to grow to 120,000 (stage 1 in `MAP_DATA.md`).
2. **Our marks are simple.** Filled dots, hollow rings, a soft glow and tiny dust are a
   few lines in a fragment shader. A library would add weight without adding anything
   we need. The shader code is about 300 lines of PLUMBING that we own and can test.
3. **Text must be real text.** Star names, the ladder, panels and the portrait stay in
   the page, so they are selectable, translatable, readable by screen readers and
   rendered in our fonts. Nothing typographic is drawn on the GPU.
4. **Static hosting suits it.** The data is binary columns read straight into typed
   arrays and handed to WebGL with no parsing step.

**Rejected:** Canvas 2D as the main renderer (CPU-bound animation, see 1); three.js
(a 3D engine for a 2D projection, and more weight than the whole budget allows; not
measured); deck.gl and PixiJS (general-purpose and larger than the problem; not
measured); Aladin Lite (an astronomer's sky viewer: it cannot draw Around us or the
charts).

**Fallback:** where WebGL2 is not available, draw a still frame with Canvas 2D (no
glide, no pulse), which also satisfies reduced motion. Say so in "How it works".

**Growing past 12,000 stars:** the same buffers, loaded tile by tile as `MAP_DATA.md`
describes (stage 2 onwards). Nothing in this design changes; the level-of-detail rule
in F2 already thins the centre.

## Shared rules

- **Breakpoints.** Wide (1200 px and above): panel at the right, 480 to 500 px wide;
  the arrangement bar in full. Medium (900 to 1199 px): panel at the right, 400 px; the
  bar folds to the "Arranged: Around us" button while a panel is open. Narrow (below 900
  px): panels become a bottom sheet; the bar is always the button. Smallest (360 px and
  below): the button drops the word "Arranged"; the ladder shrinks to one line.
- **Widths to check in every package:** 1440, 768, 390 and 320 px wide. At 768 the
  layout is "narrow".
- **Fixtures until the data exists.** Every package works from a `fixtures/` folder
  first: 50 stars (with Algol, Sirius, Proxima Centauri, Rigel, Betelgeuse and Deneb),
  three light curves, period and amplitude for those three, and one matches file. While
  fixtures are loaded, the interface shows the "Illustrative" tag in its top bar. Real
  files replace them without code changes.
- **Tests run without a network.** Pure logic is tested with Vitest in Node. Layout,
  keyboard paths and pictures are tested with Playwright against a local static build.
- **The device for budgets.** "Mid-range phone" means a real Android phone of about
  2022 to 2023 mid-tier class, checked before release. During development, use Chrome
  DevTools with 4× CPU slowdown and "Fast 4G" as a stand-in, and say which was used.
- **Whole-map budget** (from version 1, kept): map route JavaScript at most 150 KB
  gzipped; first view within 2.5 seconds on Fast 4G; at most about 3,000 stars drawn
  and 300 animated at once on a phone; 60 frames a second while moving, 30 at rest.

## The packages

| # | Package | Can start | Needs CORE? |
| --- | --- | --- | --- |
| F0 | Tokens and frame | 15 Dec, first | No |
| F1 | Data adapter | 15 Dec, with F0 | No |
| F2 | Star renderer, camera and the scale ladder | After F0 and F1 | No |
| F3 | Picking and the star panel | After F2 (panel can start on F0 alone) | Only the "Dims to" figure (C5) |
| F4 | Portrait generator | 15 Dec, alone | No |
| F5 | Light curve display | 15 Dec, alone, on fixtures | No (uses D2 files) |
| F6 | Arrangement switch and its animation | After F2 | How light changes needs C4 and C5 |
| F7 | Stars like this | After F2 and F3 | Needs C1 to C6 (through D5) |
| F8 | Keyboard and screen-reader paths | After F2 and F3 | No |
| F9 | Reduced motion and photosensitivity limits | After F2, F5 and F6 | No |
| F10 | Credits and data | After F0 | No |

**At once:** F0, F1, F4 and F5 on day one; F2 and F10 next; then F3, F6 and F8 side by
side; F9 and F7 last. **Waiting on CORE:** only the How-light-changes positions in F6,
the "Dims to" figure in F3, and the real matches in F7. All three build and ship to
`phase-2` on fixtures, and switch to real data when D5 lands.

### F0. Tokens and frame

**Draws:** the page ground, the top bar (name, search, "How it works", "About the
data"), the bottom bar's slots, the panel and sheet containers, the tag pill, the pill
and round buttons, and focus rings. No map.

**Tokens** (CSS custom properties, values from `map-concept.md`): `--ground #11110f`,
`--text #edebe6`, `--muted #a9a59d`, `--faint #807c75`, `--line #3a3935`, `--accent
#e3c58a`, `--sky #0c0c0b`, `--veil rgba(17,17,15,.88)`, `--selected #2a2925`, and the
star ramp `--star-3000` to `--star-20000` (the 13 values in `build-concept-v2.mjs`,
`BLACKBODY`). Fonts: Satoshi and Newsreader as self-hosted variable WOFF2 (from
wasimb.com's `app/fonts/`); the portrait's monospace is the system's, single-quoted in
CSS.

**Data:** none.

**At each width:** 1440, the top bar on one line with search centred. 768, search moves
to a round button. 390, as the phone boards. 320, the name and two round buttons still
fit on one line; nothing scrolls sideways.

**Budget:** CSS at most 15 KB gzipped; Satoshi preloaded, Newsreader not; no
third-party request. Measure with the build output and the network panel.

**Test:** Playwright screenshots at four widths; a contrast script checks text tokens
against `--sky` and `--ground` (expected: text 16.4:1, muted 8.0:1, faint 4.7:1; faint
on `--selected` fails at 3.5:1, so never put faint text on a selected row).

### F1. Data adapter

**Draws:** nothing. It loads the map files built by D3 and returns typed arrays and
lookups.

**Data, by name** (base catalogue, `src/starsearch/mapdata/base_catalogue.py`):
`athyg_id`, `name`, `proper`, `hip`, `hd`, `gaia_dr3`, `tyc`, `ra_deg`, `dec_deg`,
`glon_deg`, `glat_deg`, `dist_pc`, `dist_lo_pc`, `dist_hi_pc`, `plx_over_err`,
`dist_class`, `dist_source`, `mag`, `mag_band`, `abs_mag`, `abs_mag_err`, `teff_k`,
`teff_source`, `pm_ra_mas_yr`, `pm_dec_mas_yr`, `rv_km_s`, `spect`, `near`,
`naked_eye`, `vsx_type`, `vsx_period_d`, plus `manifest.json` and `NOTICE.txt`.
**Proposed** (D4, D2, D5): `radius_rsun`, `radius_source`, `lum_lsun`, `lum_source`,
`tic_id`, `has_light_curve`, `period_d`, `amplitude`, `fingerprint_version`.

**Derived here, once at load:** distance in light years (`dist_pc` × 3.2616); the Around
us position (x = −d·sin(glon), y = −d·cos(glon), the Galaxy's centre up, height folded
in); the colour from `teff_k` through the star ramp (grey where missing); dot size from
`mag`.

**At each width:** not applicable.

**Budget:** the base catalogue decoded in under 50 ms on the stand-in phone; stage 0
(about 8,000 stars) under 0.25 MB on the wire (`MAP_DATA.md`).

**Test:** Vitest on a fixture file: Sirius and Proxima read back exactly; a Gaia ID with
19 digits survives (the data lead's trap); RA in degrees; unknown classes keep a null
distance.

### F2. Star renderer, camera and the scale ladder

**Draws:** the stars in Around us; the rings with their labels; the "Towards the centre
of the Milky Way ↑" caption; the outer "direction only" ring with unknown stars as
faint dots; the 100-light-year edge note; the ladder (1 to 10,000 light years, "This
view") and the scale bar; star names, at most 12 on a phone and 24 on a wide screen.

**Marks by `dist_class`:** sure, a filled dot; rough, a hollow ring (its range line only
when labelled, pointed at or chosen); unknown, a dot on the outer ring at its direction
(`glon_deg`), never at a distance. Size from `mag`; a soft glow where `mag` ≤ 6 ("you
can see it by eye").

**Camera:** Earth fixed at the centre of the map area. Zoom changes one number, pixels
per light year, smoothly and exponentially (pinch, wheel, + and −, "Travel outward" steps
by ×10). Each frame is linear, so the scale bar is true. **Level of detail:** a star
closer to the centre than 24 px on screen becomes dust (0.5 px, 40% opacity), unless it
is labelled or chosen; this is the boards' "the last view fits in here".

**Labels:** HTML over the canvas, placed greedily by priority (chosen, then proper names
by brightness), skipping any that would overlap a placed label or a control. Stars
under a label are dimmed in the shader (pass the label rectangles in as a small
uniform array or a mask texture).

**Data:** `glon_deg`, `dist_pc`, `dist_lo_pc`, `dist_hi_pc`, `dist_class`, `mag`,
`teff_k`, `proper`, `name`, `naked_eye`.

**At each width:** 1440, ladder at the right, legend at the bottom left. 768 and 390,
ladder becomes one line at the top ("This view reaches 12 light years. Each zoom: ten
times farther."), legend behind "How it works". 320, ring labels show the outer ring
only.

**Budget:** first frame within 1.5 s of the script running; 60 frames a second while
zooming, with 12,000 stars at 4× CPU slowdown; at most 4 ms of JavaScript per frame
(label placement included). Measure with a development-only frame timer, and a Chrome
performance trace attached to the pull request.

**Test:** Vitest for the projection (Sirius at 8.6 light years and galactic longitude
227° lands where expected), label collision (no two placed labels intersect), and the
level-of-detail rule. Playwright screenshots of the four zoom steps at four widths,
compared with `concept/screens/v2/2a` to `2c` by eye in review.

### F3. Picking and the star panel

**Draws:** the hover card (wide screens) and the star panel or sheet. The panel holds
the kind and distance; the portrait (from F4) beside the name; the light curve (from
F5) or the "No light curve yet" block; the figures table with a source on every row;
"Find stars like this" (only when the star has a light curve) and "Listen" (later);
"Open the raw data" and "Copy as data, with sources".

**Picking:** on the CPU, from a uniform grid of screen positions rebuilt when the
camera stops; nearest star within 22 px of the pointer (a 44 px target). Unknown stars
are picked on the outer ring.

**Figures and their sources:** distance (`dist_pc`, rounded to two significant figures,
with "sure", "rough" or "unknown" and `dist_source`); temperature (`teff_k`,
`teff_source`); width (`radius_rsun`, proposed, else "not yet known"); true brightness
(`abs_mag` with `abs_mag_err`, "Derived"); variable type (`vsx_type`,
`vsx_period_d`, "VSX"); "Dims to" (`amplitude`, proposed, from C5); looks like (`mag`,
`mag_band`, "AT-HYG"). Bright close binaries get a line saying their stated distance
error is too small (`MAP_DATA.md`, pitfalls).

**At each width:** 1440, panel 500 px at the right, map still live. 768 and 390, a
bottom sheet at half height, dragged up to full. 320, the portrait sits above the name,
not beside it, and the figures table stacks label over value.

**Budget:** picking under 2 ms per pointer move with 120,000 points (benchmark in Node);
panel painted within 100 ms of the click.

**Test:** Vitest for the picker on random points against a brute-force search; Playwright
opens Algol, a star with no light curve, and a star with an unknown distance, at four
widths, and checks that every figure row has a source cell.

### F4. Portrait generator

**Draws:** the portrait as text in a `<pre>`, in one colour, with alternative text. It
is a pure function, `portrait({ teff, radius, luminosity, id }, { cols, rows })` →
`{ text, colour, form }`, and the reference is `portrait()` in
`concept/source/build-concept-v2.mjs`. Port it as it is.

**The rule (decided):** colour from temperature (the star ramp; grey where unknown);
disc radius 3.8 + 1.6 × log₁₀(radius in Suns) rows; glow 0.35 + 0.45 ×
log₁₀(luminosity + 1) rows; limb shading fixed; grain from the identifier only. Forms:
**full**, **glow unknown** (disc, no glow), **width unknown** (an outline at the Sun's
size, which is most stars in the first release), and grey for temperature unknown. Glyphs
` .·:+*`, faintest to brightest.

**Data:** `teff_k`, `radius_rsun` (proposed), `lum_lsun` (proposed), `athyg_id` as the
grain seed.

**At each width:** 14 px characters on wide screens, 12 px on phones, 10 px at 320; the
grid stays 21 by 11 in panels.

**Budget:** under 1 ms per portrait (Node benchmark).

**Test:** golden strings for Proxima Centauri, the Sun, Algol, Arcturus, Betelgeuse
and the three missing-figure forms, generated from the reference script; the same input
twice gives identical output; a change in temperature changes only the colour.

### F5. Light curve display

**Draws:** a week of measurements as dots (one per measurement, about 2,000 per curve),
axes "100%" and "50%" of the usual brightness, days along the bottom, the source line
("TESS, sector [n], one dot every 2 minutes"), and a gold playhead in step with the
star's pulse on the map. A "One repeat" (folded) view comes later.

**Data:** the D2 display file. **Proposed fields:** `time_d` (days from the first
measurement), `flux_rel` (flux divided by its median), `sector`, `tic_id`,
`cadence_s`, `downsample_method`, `source_release`. Before D2, the 52 KB sample from P3
(`tests/data/`) is the fixture.

**At each width:** 1440, 424 by 96 px; 390, 350 by 96; 320, 288 by 88, with every other
day tick.

**Budget:** dots drawn on a small Canvas 2D in under 8 ms; axes and labels in HTML or
SVG; the playhead moves by CSS transform only.

**Test:** Vitest for the scales; a Playwright picture of the fixture curve; the playhead
and the map pulse share one clock (both read the same time value).

### F6. Arrangement switch and its animation

**Draws:** the bar (Around us, Colour and brightness, a divider, How light changes) and
the two charts. **Colour and brightness:** temperature across on a log scale, hot on
the left; absolute magnitude up, −10 to +10; the Sun marked; rough stars hollow; unknown
distances and unknown temperatures left out, with the counts said on screen. **How light
changes:** period across (log, 1 hour to 27 days), amplitude up (log, 0.01% to 100%);
periods over 13.5 days shaded "too slow to measure in one 27-day sector"; only stars
with a light curve; region names from `vsx_type`.

**The glide:** stars move from one arrangement to the next over about 800 ms, eased;
stars with no position in the next arrangement fade out over the same time.

**Data:** `teff_k`, `abs_mag`, `abs_mag_err`, `dist_class`, `vsx_type`, and for How
light changes `period_d` and `amplitude` (proposed; from C4 and C5 through D5).

**At each width:** 1440, the full bar. Below 1200 with a panel open, and always below
900, the "Arranged" button opens a sheet listing the three, with one line saying more
arrive as the data allows. Charts keep their axis labels at 320 by dropping alternate
ticks.

**Budget:** the glide at 60 frames a second with 12,000 stars at 4× CPU slowdown; under
1 ms of JavaScript per frame during the glide.

**Test:** Vitest for both chart scales (the Sun at 5,772 K and absolute magnitude 4.83;
Algol at 2.87 days); Playwright pictures of each arrangement at four widths; a check
that no Size, Motion or In our sky control exists in the first release.

### F7. Stars like this

**Draws:** gold threads from the chosen star to its ten matches in the current
arrangement; matches beyond the frame get a dashed line to the edge labelled with their
distance ("10 · 2,400 ly"); stars without a light curve dimmed to 30%; the matches panel
(closest in light first, each with its distance from us); a button to show the same ten
in How light changes.

**Data:** the D5 matches file. **Proposed fields:** `tic_id`, `matches` (ten
`tic_id`s in order), `distances` (fingerprint distances), `method_version`,
`built_at`. Plus each match's `dist_pc` and `dist_class` from the catalogue.

**At each width:** 1440, panel at the right with six rows and "Show all ten". 390 and
320, the sheet shows four rows.

**Budget:** threads redrawn within one frame on every camera move.

**Test:** Vitest for edge clipping (a thread to a star outside the frame ends on the
frame with the right label); Playwright picture on the fixture matches; a check that a
star without a light curve never shows the button.

### F8. Keyboard and screen-reader paths

**Does:** Tab order: search, map, arrangement bar, motion and zoom controls, panel. In
the map, arrow keys move focus to the nearest star in that direction, Enter opens it,
Escape closes the panel and returns focus to the star, + and − zoom, Space holds still.
No single-letter shortcuts outside the map. A "List" view gives the same stars as a
sortable table with the same actions. Live region messages: "Arranged by colour and
brightness", "Ten matches for Algol". The ladder and scale bar have text equivalents.
Unknown distances are announced as "distance unknown, direction only".

**Data:** as F1.

**At each width:** the same paths at every width; at 390 and 320 the sheet traps focus
while open and returns it on close.

**Budget:** none beyond F2's.

**Test:** axe-core with no violations at four widths; Playwright keyboard scripts for:
open Algol and close it; switch to each arrangement; reach a match from the list.

### F9. Reduced motion and photosensitivity limits

**Does:** under `prefers-reduced-motion`, no pulse, no playhead movement, no glide (a
150 ms cross-fade instead), and portraits do not dim. "Hold still" does the same for
anyone. The limits from version 1 are enforced in code, not only in design: no star
completes more than one brightness cycle in two seconds (slow fast stars down further,
and say so in the panel); stars never pulse in step; nothing flashes saturated red; the
largest moving thing is a 1 px line or an 8 px star.

**Data:** the light curves (F5) and the time scale.

**At each width:** the same.

**Budget:** none.

**Test:** Vitest on the pulse scheduler (no period under 2 s; phases differ); Playwright
with reduced motion set checks that `document.getAnimations()` is empty and that the
shader's time uniform does not advance.

### F10. Credits and data

**Draws:** the "Credits and data" panel required by `MAP_DATA.md`: AT-HYG (CC BY-SA 4.0,
astronexus), Gaia (CC BY-NC 3.0 IGO, ESA/Gaia/DPAC), TESS and MAST, VSX, with the
manifest's source versions and build date, and the licence text from `NOTICE.txt`.

**Data:** `manifest.json`, `NOTICE.txt`.

**At each width:** a page-like panel; readable at 320 with no sideways scroll.

**Test:** Playwright checks that every source in `manifest.json` appears in the panel.

## The three hardest things to build (from the concept, now with owners)

1. **Honest distances at scale:** the data lead (D3, D4).
2. **The zoom with level of detail and stable labels:** F2.
3. **Stable "How light changes" positions:** C4 and C5, then F6. The first release's
   period-against-amplitude view removes the projection from the critical path.

## What the front end needs from the data lead

1. **Names and units** for the proposed fields above (`radius_rsun`, `lum_lsun`,
   `tic_id`, `has_light_curve`, `period_d`, `amplitude`, and the D2 and D5 file
   fields). In particular, is `amplitude` a fraction of the usual brightness, peak to
   trough? The chart assumes so.
2. **The D3 file layout:** one binary file per column or interleaved, byte order, and
   how a null is written (the design needs nulls for distance, temperature and
   magnitude).
3. **A fixtures folder** cut from the real build (the 50 stars above), so the workers
   test against real values from day one.
4. **The count of base stars with a TESS light curve** (D1), so the How light changes
   chart can say "[n] of the 11,756".
5. **Sirius's temperature** from its spectral type (D4), with its source, before the
   arrival screen ships: it is the one bright neighbour on the first screen.
