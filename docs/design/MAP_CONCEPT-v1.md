# Star Search map: concept

Written 2026-12-13 by the design lead for Wasim's first checkpoint. Phase 1 asked for a
static visual concept. Nothing here is decided: it is something specific to react to.

- **Drawn concept:** the design canvas "Star Search: map concept",
  https://claude.ai/artifact/EQRQTfUopN2VM1znCrW6ek. Four screens, each at 1440 by 900
  and 390 by 844.
- **The same screens as pictures:** `docs/design/concept/screens/`.
- **Canvas files:** `docs/design/concept/project/`, written by
  `docs/design/concept/source/build-concept.mjs`, which draws the sky from a fixed seed.

Every star, number and curve on the screens is **illustrative** (see "Truth and
artistry").

## The one idea

Every star on the map keeps its own time: its light rises and falls on screen the way
its measured light does, sped up so you can watch it. Ask for "stars like this one" and
the sky rearranges itself by **how** each star's light changes instead of **where** it
is, so stars from opposite sides of the sky glide together as neighbours.

A planetarium arranges stars by place. This map has two arrangements of the same stars,
**Sky** and **Light**, and the movement between them is the search. A child can say it
back: "they're far apart in the sky, but they blink the same way."

## Who it is for

| Visitor | First thirty seconds, without instructions | What they leave with |
| --- | --- | --- |
| A curious ten-year-old | Sees one star already dipping, ringed and named. Taps it, presses "Find stars like this", watches stars fly together | "Some stars are two stars hiding each other" |
| Their parent | Reads the headline and the footnote "1,000 stars from one patch of sky, watched for 27 days by NASA's TESS telescope" | Trust: it says where the data comes from |
| A student | Opens a star: a light curve with axes, one dot per measurement, and a folded "One repeat" view | What a light curve is, and why folding shows a period |
| An amateur astronomer | Searches a TIC number, reads the catalogue line, opens the raw data, checks the ten matches | Whether the matching is any good |

Words come in two layers: the first for the child, the second (grey sub-labels, the
catalogue line) for the astronomer.

## How the map and the search engine are one thing

**The pulse is the light curve.** Each star with a TESS light curve follows its own
curve on the map, compressed in time (default: one second on screen is twelve hours).
Algol stays steady, then dips hard. A pulsating star swells fast and fades slowly. A
flare star is still, then jumps. In the star's panel a gold playhead runs along the
chart in step with the star on the map, so the dot and the line are visibly one thing.

**Listening, on request.** "Listen" plays a soft tone whose loudness follows brightness;
the pitch is artistic, and says so. Phones that can vibrate may tap at each dip (not
on iPhone Safari: not confirmed today).

**"Find stars like this" is a movement.** The chosen star stays put. Every other star
glides, over about a second, from its place in the sky to its place on the light map.
The ten closest matches gather round, joined by fine gold threads and numbered. "Switch
to Sky" glides everything back, and the threads stretch across the whole field:
neighbours in light, strangers in the sky.

**What the light map is, honestly.** The engine compares fingerprints (Tool 2), many
numbers per star. The light map flattens them onto a page with a projection such as
PCA or UMAP, computed offline. Flattening distorts, so a true match can land farther
away than a star that is not one. The threads therefore come from the engine's real top
ten, not the nearest dots, and the map says so ("The lines are the true list"). Screen
4 shows two matches deliberately far out. An astronomer will look for exactly this.

**Stars without a light curve.** `docs/data/SOURCES.md` proposes AT-HYG (about 120,000
stars) for the sky. Most have no TESS light curve. In Sky they are faint, still context.
They cannot be placed by light they were never measured in, so in Light they fade out.
The drawn screens show only measured stars: 1,000, the size of the first dataset.

## Three key moments, and a fourth screen

**1. Arriving.** The sky is already alive. One star, Algol, is ringed with a dotted line
and labelled "Its light dips every few days". On the left, one sentence in Newsreader,
"Every star's light changes. Find the ones that change alike.", three plain sentences,
and one button, "Look at Algol". The first tap is never a guess.

**2. The sandbox.** Switch to Light and the stars regroup into loose regions labelled in
spaced serif capitals like an atlas (Pulsing, Eclipsing pairs, Flaring, Spotted and
spinning, Steady), each with its technical name beneath. A faint lattice of dots
replaces the sky's coordinate arcs, so you always know which arrangement you are in. A
legend says what place, colour and size mean. Hovering a star opens a card with a tiny
curve and one sentence. "Surprise me" picks a star; "The oddest stars" (Tool 4) rings
the strangest.

**3. One star in focus.** A panel (a sheet on a phone): the name with its
pronunciation, "(al-gol)", as the home page gives "(wa-seem)"; one paragraph a
ten-year-old can read; a week of light as dots, with a "One repeat" view; five facts in
the site's gutter layout; one strong button, "Find stars like this".

**4. Stars like this one.** Moment 3's button pressed: the light map with threads to
the ten, and a panel with one repeat of Algol's light laid over match 1's, a small sky
showing the ten scattered, and the ranked list.

## Interaction model

**Always on screen:** the name (home), search, the Sky and Light toggle, "Hold still",
and zoom on desktop. **On request:** the star panel, hover cards, the legend (shown on
the first visit to Light, then folded), sound, and the time scale's detail.

| Action | Touch | Mouse | Keyboard |
| --- | --- | --- | --- |
| Look around | Drag; pinch | Drag; scroll | Arrows pan when the map has focus; + and − zoom |
| Choose a star | Tap; the target is at least 44 px whatever the star's size | Hover for a card, click to open | Tab into the map; arrows move to the nearest star that way; Enter opens |
| Find stars like this | Button in the sheet | Button in the panel | Same button, next in tab order after the chart |
| Stop all motion | "Hold still" | "Hold still" | "Hold still", or Space in the map |
| Close | Swipe the sheet down | Close button | Escape, and focus returns to the star |

No single-letter shortcuts outside the map, so screen-reader keys are never captured.

## Visual language

**Tokens.** wasimb.com's six colours carry over unchanged: `--ground` `#11110f`
(panels), `--text` `#edebe6` (names, values), `--muted` `#a9a59d` (body, region
names), `--faint` `#807c75` (labels), `--line` `#3a3935` (hairlines, outlines, the
lattice) and `--accent` `#e3c58a`. On the site the accent is for hover, focus and
selection only; here it means **chosen**: the chosen star's ring, its threads, the
playhead, focus. New for the map: `--sky` `#0c0c0b` (one step below the ground, still
warm), `--veil` `rgba(17,17,15,.88)` (controls on the sky), `--selected` `#2a2925`
(the chosen segment or row), and the star ramp `--star-3000` to `--star-20000`.

**Type.** The home page uses Newsreader for one thing, a name. Here it is for names too:
star names, the headline, region names in spaced capitals. Everything else is Satoshi,
500 weight for emphasis, with `--faint` labels in a gutter beside their values, as in
the home page's sections. Sizes follow the site: 17 px body on a 28 px line, 15 px
labels, 12 px tags.

**Colour that tells the truth.** A star is drawn in the colour of a glowing body at its
catalogued temperature (approximate sRGB, D65 white): about `#ffb46b` at 3,000 K, white
near 6,500 K, `#a8c5ff` at 20,000 K. Real stars are pale, so the map is pale: no green,
purple or saturated red stars, because there are none. Temperature comes from the TIC
where it exists, otherwise from a catalogue colour index. A star with none is neutral
grey, and its card says "temperature unknown". The interface itself has one colour, the
accent.

**Motion.** One meaning each. Pulsing is measured light. Gliding is rearranging.
Nothing else moves: no drifting background, no parallax, and no twinkling, which comes
from Earth's air and would say something false about the star.

**Depth.** None faked: brightness and a soft halo only. Panels are solid `--ground` with
a hairline edge: no glass, blur or glow.

**Text over the sky.** The sky makes room for words: stars near text fade almost to
nothing, so type sits on clean dark ground with no scrim or card. Measured against
`--sky`: text 16.4:1, muted 8.0:1, faint 4.7:1.

**The same hand.** The same colours and two faces used the same way; the gutter label
grid; outline buttons the height of a line of text; one strong button per view; the
round icon button from the site's "back to top"; the small tag pill (here,
"Illustrative"); and the light map's lattice, which is the faintest glyph of the home
page's character galaxy, "·", laid out as a grid.

## Truth and artistry

| On screen | Real or artistic | How a visitor can tell |
| --- | --- | --- |
| Positions in Sky | Real: catalogue coordinates, projected | It is the sky; coordinate arcs are drawn |
| Positions in Light | Computed from data, approximate | Dot lattice, the "Arranged by how their light changes" caption, the note on distances |
| Threads and the ten | Real: the engine's top ten | Numbered; they match the panel's list |
| Colour | Real temperature, approximate colour scale | Legend; the card gives kelvin and words |
| Size | Real apparent brightness, compressed | Legend: "How bright it looks from here" |
| Pulse timing | Real shape, time compressed | "1 second here is 12 hours there" beside "Hold still" |
| Pulse depth | Real above 5%; smaller changes amplified so they can be seen | The card says "Dimming shown 20 times larger than it is" |
| Region names | Human labels from known examples (VSX) | Technical name beneath |
| Halos, lattice, sound pitch | Artistic | Listed in "How it works" |

Every star card ends with its source, "TESS, sector [n], TIC [number]", linked to the
archive. Screens 2 and 4 drop the time-scale line for space; a build must not.

**Limits of the data, shown.** One sector is about 27 days, so periods longer than about
13 days are poorly measured (`docs/data/sources/tess.md`). Such a star says "We have not
watched long enough to see this star repeat" instead of inventing a rhythm. The
2-minute targets are chosen by proposers, so "How we measure this" says the sample is
not a fair cross-section of stars.

**About this concept.** The sky is generated from a seed. Algol, RR Lyrae, Delta Cephei
and Proxima Centauri are real stars placed for the drawing, with rounded textbook
values; they could never share one TESS field. TIC numbers and sectors are shown as
`[number]` and `[n]` on purpose.

## Accessibility

**Reduced motion.** No star pulses; each is drawn at its usual brightness and the chart
carries the change. Rearranging becomes a 150 ms cross-fade. "Hold still" does the same
for anyone, any time (WCAG 2.2.2).

**Photosensitivity: the limits held.**

1. No star completes more than one cycle every two seconds (0.5 Hz), six times slower
   than WCAG's three flashes a second. Faster stars are slowed further, and their card
   says by how much.
2. Stars never pulse in step. Real phases differ, and the design never syncs them.
3. The area changing at any moment stays far below WCAG's small-area limit (a quarter of
   a 10-degree field). Star cores are at most about 8 px; the largest moving thing is a
   1 px line.
4. A flare's rise takes at least 300 ms on screen, at most once in three seconds per
   star.
5. Nothing flashes saturated red.

The canvas's own loop keeps to these: Algol dips about once every six seconds.

**Colour blindness.** Colour never carries meaning alone: temperature is also in words,
kinds of star are told apart by place and label, and the accent always comes with a
shape (ring, thread, line). The orange-to-blue star ramp holds for red-green colour
blindness; for blue-yellow, the words carry it.

**Screen readers and keyboard.** The map is one focusable region with an equivalent
"List" view: a sortable table of the same stars with the same actions. A focused star
is announced as "Algol, eclipsing pair, dips about every 2.9 days". A live region says
"Rearranged by light. Ten matches." Sound is a second, non-visual way to read a curve.

**Reading level.** First-layer sentences: one idea, at most 15 everyday words.
Technical terms come second. A readability check is for Phase 2 (not run). Every
control is at least 44 px.

## Performance budget (mid-range phone)

Estimates, to measure on a real device in Phase 2.

- First view in under 2.5 s on 4G; the map shell at most 150 KB of JavaScript, gzipped.
- Star file for one sector under 400 KB: about 20,000 stars × (ID, sky and light-map
  positions, magnitude, temperature, kind), packed.
- Light curves load on demand, downsampled to about 2,000 points (about 16 KB); the full
  file sits behind "Open the raw data".
- On a phone at once: at most about 3,000 measured stars drawn, 300 pulsing (the
  brightest on screen), 12 names; 60 frames a second while gliding, 30 at rest. Context
  stars are a still layer, drawn once per zoom level.
- Animation stops when the tab is hidden and after two minutes without input.

## Technology options (provisional)

| Option | Good | Costs | Fit |
| --- | --- | --- | --- |
| Canvas 2D with a small projection library | Simple; full control of the look | A few thousand animated points on a phone | A first sector |
| WebGL points (regl, PixiJS or deck.gl) | 100,000+ points; the glide is cheap, since each star holds two positions and the GPU blends them | More code to own; phones can lose the WebGL context | Best fit for both arrangements |
| Aladin Lite (CDS) | Real sky photographs (HiPS), correct projections, trusted by astronomers | An astronomer's viewer; its logo must stay; no Light arrangement; tiles from CDS servers | A "Photograph" layer under Sky, not the map |
| A 3D engine (three.js) | Spectacular | Many distances are uncertain; motion sickness; looks like every space website | Not recommended |

**Provisional:** WebGL points, with text and controls as plain HTML on top. Aladin Lite
only as an optional photograph layer. The Light projection is computed offline; under
`CLAUDE.md` it is at least SUPPORTING, arguably CORE.

## Two alternative directions

**A photographic sky.** Real imagery through Aladin Lite, measured stars ringed, matches
lighting up in place. The most literal, and the closest to Option A as written in
`docs/plan/FOCUS_OPTIONS.md`. Not the lead because the matching idea shrinks to a
scatter of highlights on a busy picture, photographs fight the type, and it looks like
every planetarium app.

**A sound board of stars.** No sky: a grid of stars, each a looping waveform, sorted by
likeness, played like keys. The purest expression of matching. Not the lead because it
gives up the sky, where the wonder is, and slides towards Option B's curated families.

**Why this one:** it keeps the sky and makes the engine visible as one movement.

## Questions for Wasim

1. **Two arrangements, or one?** Is the Light arrangement the idea, or should matches
   light up in place on the sky? The boldest choice here, and it adds a projection to
   build.
2. **Photographs or a drawn sky?** The data lead proposes a HiPS photographic survey:
   default, optional layer, or none?
3. **Child or astronomer first?** When they conflict, which wins the first layer of a
   star's panel: the plain sentence, or the numbers?
4. **One clock or many?** One time scale makes comparison honest; slowing each star to a
   comfortable pace feels better but hides real speed.
5. **Sound:** opt-in (proposed), or on after the first tap?
6. **Where does it live?** At wasimb.com with your name in the corner, or standalone?
   The plan says no logo until Tool 3 works; the concept uses only the name, in
   Newsreader.
