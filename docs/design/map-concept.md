# Star Search map: concept, version 2

Written 2026-12-13 by the map designer, after Wasim's direction on version 1 ("I
absolutely love the design choices"). Version 1 is kept unchanged in
`MAP_CONCEPT-v1.md` and in its own section of the canvas.

- **Canvas:** "Star Search: map concept", https://claude.ai/artifact/EQRQTfUopN2VM1znCrW6ek.
  Section "Version 2 · Earth at the centre": twelve boards.
- **Pictures:** `docs/design/concept/screens/v2/`.
- **Source:** `docs/design/concept/project/V2-*.dc.html`, written by
  `docs/design/concept/source/build-concept-v2.mjs`.

Every star, number and curve on the boards is **illustrative**. The drawn stars are
generated from a seed, but since 2026-12-14 each distance shell holds the real base
catalogue's count and its real mix of sure, rough and unknown distances
(`docs/data/MAP_DATA.md`, observed). Named stars use rounded textbook values. The
pictures Wasim accepted on 2026-12-13 are kept in `concept/screens/v2.0-accepted/`.

**The front end is built from `build-notes.md`**, which turns this concept into
packages.

## Decided

| Date | Question | Decision |
| --- | --- | --- |
| 2026-12-13 | Version 2 | Accepted by Wasim |
| 2026-12-13 | Near first or bright first | Near stars first, as drawn |
| 2026-12-13 | Portraits | Drawn by the fixed rule below, not by a model |
| 2026-12-13 | First three arrangements | Around us; Colour and brightness; How light changes |
| 2026-12-13 | Distance classes | Sure when the parallax is at least 10 times its error; rough at 3 to 10; unknown below 3. Replaces this concept's 10% and 50% cut-offs |
| 2026-12-13 | Agent access | After the first public map |
| 2026-12-13 | Commercial | Never; Satoshi cleared for use |
| 2026-12-14 | First "How light changes" view | Each star's period against the size of its brightness change; no 2-D projection |
| 2026-12-14 | Hosting | Vercel, as static files; first public map planned for early January 2027 |
| 2026-12-14 | Unknown distances (designer's decision) | Never placed at a distance: shown as faint dots on an outer "direction only" ring, and listed |
| 2026-12-14 | Size and Motion (designer's decision) | Left out of the first release's arrangement bar, not shown greyed out (see "The first release") |

## The first release

Planned for early January 2027. The boards in the canvas section were revised on
2026-12-14 to show exactly this.

**In it:**

- **Around us**, over the base catalogue's 11,756 stars: every star within 100 light
  years, and every star brighter than magnitude 6.5 beyond. Zoom steps at 12, 50,
  1,000 and 10,000 light years. The 100-light-year ring is labelled as the
  catalogue's edge ("every catalogued star inside; beyond, only stars you can see by
  eye"), because the map visibly thins there.
- **Distance classes**, three marks: sure is a filled dot; rough is a hollow mark, with
  its likely range drawn along the line of sight on a labelled or pointed-at star;
  unknown (392 stars) is a faint dot on the outer ring, by direction only, and in the
  list.
- **Colour and brightness**: temperature across, **absolute magnitude** up (the data
  has absolute magnitude, not luminosity). Rough stars are hollow. The chart says what
  it leaves out: 392 stars without a reliable distance and 586 without a temperature.
- **How light changes**: period across, amplitude up, both measured from each star's
  TESS light curve; only stars with a light curve appear, and the chart says how many.
  Region names come from VSX labels. Periods longer than about 13.5 days are shaded
  "too slow to measure in one 27-day sector".
- **One star's panel**, with a portrait by the rule (an outline where the width is not
  yet known, which is most stars), the light curve if there is one, and a source beside
  every figure. A star with no light curve says so plainly and offers no matching.
- **Find stars like this**, among stars with a light curve, with threads around us.
- **Credits and data**, as `MAP_DATA.md` requires.

**Not in it**, and why:

- **Size and Motion.** There is no radius or luminosity in the base catalogue, and
  Motion is not in the first three. They are **removed from the bar, not shown greyed
  out**. A disabled control promises something the data cannot yet keep, adds weight to
  the one bar every visitor uses, and is awkward for keyboard and screen-reader users
  (focusable or not, it must be explained). The phone's arrangement sheet and "How it
  works" each say in one line that more arrangements arrive as the data allows.
- **In our sky.** Not in the first three.
- **The deeper zoom.** Beyond 100 light years only naked-eye stars, so the 10,000-light-
  year view holds only giants, and says so.
- **Portrait glow and disc size** for most stars, until radius and luminosity are added.
- **Agent tools and the model-written description.** Agent access comes after the first
  public map; the description waits for the same review.

## What changed, and why

| Version 1 | Version 2 | Why |
| --- | --- | --- |
| Two arrangements: Sky and Light | Six, opening on **Around us**, with Earth at the centre | Wasim: "the center to be the earth", and filters for "everything we possibly get from our datasets" |
| The sky as seen from Earth | A map of space: every star at its true distance, zooming out in steps of ten | "Moving outwards… almost like an infinite zoom" |
| A curious ten-year-old first | Amateur astronomers and students first; researchers and agents in mind | His answer (7) |
| Stars as points | Each star also has a **portrait** drawn in characters from its data | His answer (8), and the character-drawn galaxy on wasimb.com |
| Figures in a panel | Every figure has its **source** beside it | Researchers will check; agents will cite |

**Kept, because he loved them:** the colours, the two faces and how they are used; one
map with panels over it; the gold that means "chosen"; stars coloured truthfully by
temperature; the light curve with a playhead in step with the star; "Find stars like
this" as the one strong button; threads to the ten matches; "Illustrative" tags; the
photosensitivity limits; quiet type over a dark field.

## The one idea, version 2

You start at home, among the nearest stars, and travel outward through space one
power of ten at a time, meeting the stars you know on the way. At any point you can
rearrange the same stars by what they are (colour, size, motion, how their light
changes) and every star can show you its own portrait, drawn from its measurements.

## Earth at the centre, told truthfully

**The map.** It is seen from above the Milky Way's disc. Each star sits at its true
distance from us, in its direction around the Galaxy, with the Galaxy's centre straight
up ("Towards the centre of the Milky Way ↑"). How far a star is above or below the disc
is folded in, so distance from the centre of the screen is always the real distance. A
student can measure it with the scale bar.

**"The brightest being the closest" is not true, and the map shows it.** How bright a
star looks depends on both its true brightness and its distance. Sirius is near and
bright. Rigel and Betelgeuse look about as bright, yet they are 60 to 100 times
farther away (Rigel 863 light years, Betelgeuse 498, from the base catalogue). The design keeps the feeling Wasim wants (start with what is familiar
and near, then travel out) and lets the truth be the discovery:

- **Arriving (board 1):** the nearest dozen stars, mostly small red ones too faint to
  see without a telescope, with a bright few (Alpha Centauri, Sirius, Procyon).
- **Step 1, 50 light years:** the first bright stars of our sky appear (Vega,
  Arcturus, Altair).
- **Step 2, 1,000 light years:** "Bright is not near": Rigel and Betelgeuse, far out
  and still among the brightest dots.
- **Step 3, 10,000 light years:** "Far out, stars thin", and distances grow unsure.

Dot size means "how bright it looks from Earth", and a soft glow means "you could see
it without a telescope", so big glowing dots far from the centre teach the point
without a sentence.

**The scale.** Distances run from 4 light years to many thousands. Each frame is drawn
to a true linear scale, with an ordinary scale bar ("200 light years"), and the zoom
moves between frames by powers of ten. Three things keep a student oriented:

1. **The ladder**, on the right: 1, 10, 100, 1,000, 10,000 light years, with a dot at
   "This view: 1,000 light years out" and "Each step is ten times farther".
2. **The last view**, drawn as a small circle at the centre with "the last view fits in
   here". Inside it, stars fold into quiet dust, so each step reads clearly.
3. **Light-travel wording** in the step notes and the star panel (a star 1,000 light
   years away is seen by light that left it 1,000 years ago).

**Uncertainty, without clutter** (revised 2026-12-14 for Wasim's classes). The legend
names three marks. **Sure** (parallax at least 10 times its error) is a filled dot.
**Rough** (3 to 10 times) is a hollow mark; a labelled or pointed-at rough star also
shows its likely range as a line along its line of sight ("1,100 to 1,900 light years"
for Deneb). Drawing every rough range at once was tried and rejected: at ±30% the
lines turned the far views into a starburst. **Unknown** (below 3) is never given a
false depth: it is a faint dot on an outer "direction only" ring and an entry in the
list. The same marks carry into every
arrangement that depends on distance: true brightness inherits distance's uncertainty,
so Betelgeuse is hollow on the colour-and-brightness chart too. Very bright stars are
often less sure than fainter ones (Gaia saturates on them), and the map shows that
honestly.

## Arrangements: the filters

The same stars, the same colours, rearranged. Switching glides each star from one
place to the other (a cross-fade under reduced motion).

| Arrangement | What decides a star's place | Data it needs |
| --- | --- | --- |
| **Around us** (home) | True distance and direction | Parallax-based distance, position |
| **In our sky** | Where it appears at night (version 1's Sky) | Position |
| **Colour and brightness** | Temperature across, true brightness up: the Hertzsprung–Russell diagram. In the first release, true brightness is absolute magnitude | Temperature, absolute magnitude |
| **Size** | Calculated width, from smallest to largest | Radius (derived) |
| **Motion** | Where each star is heading, shown as a short trail of the next 10,000 years | Proper motion, radial velocity where known |
| **How light changes** | Star Search's own. First release: period across, amplitude up. Later: a projection of the whole fingerprint | Light curve, fingerprint |

**How light changes stays first among equals.** It sits after a divider with its own
mark, and it is the only arrangement where "Find stars like this" is born, although
the results can then be shown in any arrangement (board 5 shows them around us).
**More** holds any further measure in the data (chemistry, age, variability class from
Gaia DR4, known planets). An arrangement is added only if it is a measured or derived
quantity with a named source and an uncertainty, drawn with labelled axes.

Desktop shows the switcher as one row along the bottom. When a panel is open, it folds
to "Arranged: Around us ▾". On a phone it is always that button, opening a sheet with
one line per arrangement (board 3, phone).

## One map, panels over it

**Always on screen:** the name, search, the switcher, "Hold still", zoom, and in Around
us the ladder and scale bar. **Opened on request:** the star panel, the matches panel,
hover cards, the legend and the arrangement sheet. Panels are solid ground with a
hairline edge, never glass, and the map stays live beside them.

**The star panel (board 4)**, top to bottom:

1. Kind and distance.
2. The portrait, with the name and pronunciation beside it.
3. The light curve, with its source ("TESS, sector [n], one dot every 2 minutes").
4. A table of figures, each row with its source in a quiet right-hand column:
   Hipparcos, TIC, derived, Star Search, AT-HYG.
5. The model-written description, clearly tagged.
6. "Find stars like this" and "Listen".
7. "Open the raw data" and "Copy as data, with sources".

## The portrait

**It is drawn by a fixed rule, not generated.** Wasim suggested "potential A.I
generated ascii representations". I propose that the drawing is a function of the
star's measured figures: the same figures always give the same picture, a researcher
can check it, and nothing invented can pass for a measurement. A model may add words,
never pixels. Board 6 shows the rule on five stars.

| In the drawing | Driven by | Scale | When the figure is missing |
| --- | --- | --- | --- |
| Colour of every character | Temperature | Glowing-body colour, the map's ramp | Neutral grey, "temperature unknown" |
| Size of the disc | Width (radius) | Logarithmic: 3.8 + 1.6 × log₁₀(radius in Suns) rows | An open ring of `·` at the middle size, "width unknown" |
| Reach of the soft glow | True brightness (luminosity) | 0.35 + 0.45 × log₁₀(luminosity + 1) rows | No glow |
| Brightness over time | The measured light curve | The whole portrait dims with the star, in step with the map and playhead | Still |
| Shading toward the edge | A drawing convention (limb darkening) | Fixed for every star | Same |
| Grain of the texture | Nothing measured | Decorative, seeded by the catalogue number | Same |

The characters are the home page galaxy's, ` .·:+*`, faintest to brightest, in the
system's monospace font. The "when missing" column is specified here but not drawn on
the boards. The reference implementation is `portrait()` in
`build-concept-v2.mjs`. The portrait has alternative text built from the same figures
("Portrait of Algol drawn in characters from its temperature, width and true
brightness").

**Where a model's words sit.** Under the figures, never above them, behind a tag
"Written by a model", with the model's name and the date, and "from the figures above
only". It may not introduce a number that is not in the table. It is generated once,
stored, reviewable, and can be turned off. On a phone it is folded behind "Read its
description".

## Stars like this one, around us

Board 5 keeps version 1's threads, now at true distances. The panel lists the ten,
closest in light first, with each one's distance from us. A match beyond the frame
gets a dashed line to the edge, labelled with its distance ("10 · 2,400 ly"). Stars
without a light curve cannot be matched, so they are dimmed while matches are shown,
and the panel says so. "How light changes" in the panel regroups the same ten by
behaviour, version 1's movement.

## Truth and artistry: what is new

| On screen | Real or artistic | How a visitor can tell |
| --- | --- | --- |
| Distance from the centre | Real, from parallax | Scale bar, ladder, rings labelled in light years |
| Direction around the Galaxy | Real (galactic longitude); height above the disc is folded in | "How it works"; the Galaxy's centre is marked |
| Filled or hollow mark | Real: distance uncertainty under or over 10% | Legend |
| Dust inside "the last view" | Real stars, simplified for legibility | Caption on the circle |
| Portrait colour, size, glow, dimming | Real, by the rule above | The rule is one link away; "drawn by rule" under the name |
| Portrait grain and edge shading | Artistic | Listed in the rule |
| Model-written description | Written by a model | Tagged, named, dated |

## Audience and access for agents

**Amateurs and students first.** That is why each figure shows its source and the raw
data is one link away. **For researchers:** every view is reproducible from its address
(arrangement, zoom, filters, chosen star), every table exports with sources and
catalogue releases, and the portrait and the light-map projection are deterministic.

**For agents, the same data through the same door.** "Copy as data, with sources"
gives the panel's figures as JSON: value, uncertainty, unit, source, release and
date. A read-only interface (an API, or an MCP server) offers the same calls the map
uses: find a star, get its figures, get its light curve, get its matches with the
method's version, and list stars in a view. The design rule is that an agent and a
person always see the same number from the same source.

## Accessibility: what is new

- The ladder and scale bar have text equivalents ("This view reaches 1,000 light
  years").
- Filled and hollow marks differ in shape, not colour, and the panel states the
  uncertainty in words.
- The portrait does not dim under reduced motion.
- Version 1's limits all still hold: at most one cycle every two seconds, never in
  step, nothing saturated red, 44 px targets, and contrast measured against the sky
  (text 16.4:1, muted 8.0:1, faint 4.7:1).

## For the people who will build it

### What the design needs from the data (assumptions until `MAP_DATA.md` exists)

| Field | Used for | Likely source (`docs/data/SOURCES.md`) |
| --- | --- | --- |
| Star identifier, and cross-identifiers | Joining everything | TIC, Gaia DR3, HIP (cross-match not confirmed) |
| Position (RA, Dec), converted to galactic longitude | Direction | AT-HYG, Gaia |
| Distance with an uncertainty | Around us, hollow marks, true brightness | Gaia DR3 parallax; Hipparcos for the brightest stars. Whether to invert parallaxes or use published distance estimates is a data decision |
| Apparent magnitude | Dot size, glow | AT-HYG |
| Temperature | Colour, portrait | TIC, or Gaia |
| Radius and luminosity, with uncertainties | Size arrangement, portrait, colour and brightness | TIC or Gaia (derived); not confirmed |
| Proper motion, radial velocity | Motion | AT-HYG, Gaia |
| Light curve, fingerprint, ten matches | Pulse, chart, Light, matches | TESS and Star Search's own tools |
| Variability label | Region names, testing | VSX, Gaia DR4 |
| Name and pronunciation | Labels | AT-HYG proper names; pronunciations written by hand |

Every field needs its source and release stored beside it, because the panel shows
them.

### What the design needs from the renderer

- **One buffer of stars with a position per arrangement**, blended on the GPU: version
  1's two positions become six.
- **A zoom across five decades** with linear frames, folding everything inside the
  last view into dust (level of detail), and stable picking at every scale.
- **Labels as HTML over the map**, with collision avoidance and a cap per frame (about
  12 on a phone).
- **Filled and hollow marks**, dotted range lines, threads that clip to the frame with
  a distance label.
- **The portrait as text in the page**, not a picture, so it is accessible and exactly
  reproducible.
- **Version 1's budget**: at most about 3,000 stars drawn and 300 animated on a
  mid-range phone.

### The three hardest things to build

1. **Distances that stay honest at scale.** Joining TESS, Gaia, Hipparcos and AT-HYG
   for the same star; choosing a distance estimate; carrying its uncertainty into
   luminosity and radius; handling bright stars Gaia measures poorly. Every hollow
   mark depends on this.
2. **The zoom.** Five decades with smooth transitions, level of detail, label
   collisions and stable picking, at 60 frames a second on a phone. The board shows
   three frozen frames; the movement between them is the hard part.
3. **The Light arrangement.** A two-dimensional projection of fingerprints that stays
   stable when new data arrives, and whose distortion is explained on screen (version
   1's honesty note). It is CORE work under `AGENTS.md`.

## Questions for Wasim (all answered 2026-12-13; see "Decided")

1. **Near first, or bright first?** The concept starts with the nearest stars and lets
   the bright ones appear on the way out. Is that the feeling you meant, or do you also
   want a tour of the twenty brightest stars of our sky, laid out at their true
   distances?
2. **Portrait by rule, or by a model?** I propose a fixed rule (repeatable and
   checkable), with optional model-written words. A model-drawn portrait could not be
   reproduced exactly or checked against the data.
3. **Which arrangements first?** I propose Around us, Colour and brightness, and How
   light changes, with Size, Motion and In our sky next.
4. **Agents from day one?** Open the read-only data interface with the first public
   map, or after it?
