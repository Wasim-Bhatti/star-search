# The 3D view (the front page, `/`)

What it does, how it decides, and what is not there yet. Built 2026-12-24; made the front page, with free steering, insides, the deep field and visitors' own tables, the same day. Galaxies, clusters and black holes as solid models, facts with sources, the first new catalogues (black holes near us, measured weights and widths), stars that change, clouds of gas, and the guide with its logbook, 2026-12-25. The flat map is at `/map`.

## In one paragraph

One eye that you steer freely: round a planet, a star or a galaxy, or out until everything fits. Everything stands at its measured place in space. Zooming runs from a planet's surface to the oldest light, seventeen powers of ten, with no loading screen and no switch between modes. Long trips are hyperdrive jumps. Any star or world can be the place you stand, and one press ("Home") brings you back to the Earth.

## Rules

1. **Places are measured.** A star whose distance nobody knows is not in the 3D view. It is on the flat map's outer ring.
2. **One law for brightness.** Light falls with the square of distance, and the exposure is set for how far away the thing you look at is. Close to a galaxy, a cluster or a black hole the exposure is set by the light really in view, as an eye does by squinting. Layers are not switched on by hand, with three exceptions written down in `engine.ts`: Gaia's picture of the sky gives way to the model of the Milky Way, named galaxies give way to the survey points, and the layer of hot stars fades where Gaia's stars come in pieces, or before our choice of them can look like a burst round the Sun.
3. **Every card ends with what is measured and what is drawn.** A test holds this.
4. **Fixed sentences are listed as claims** (`docs/quality/claims.json`). Sentences that can be counted are tested as numbers (`shipped.test.ts`).
5. **An impression looks like one.** Planets of other stars say "Artist's impression" on their card. A galaxy that wears another galaxy's photograph says "borrowed".
6. **One thing is always locked.** The view circles it, and zooming goes straight at it and back out along the same line, wherever the pointer is. The pointer lights up what is under it. A tap locks that instead: the view turns to it and the eye stays where it is. "Fly there", or a second tap, takes you to it. Close to a world or star a tap only picks, so a slip never costs you what you were looking at. Sliding the view or flying by hand lets go, and a button (or F) takes hold again. With a whole scene in view and nothing locked, a zoom holds still whatever is under the pointer. Where several things with a name lie under one finger, a short list asks which.
   **If you can see it, you can tap it.** That holds for every point of light, also for the 1.6 million galaxies and quasars without a name. Where nobody measured the size, tilt or type of one, we draw those of another galaxy as bright and of the same colour, and the card says which parts are borrowed. Their address holds the number that a survey gave them, since our rows move when the files are made anew. A number we do not have gets an answer and no endless wait. So that no card is bare, each tells two things that follow from what is measured: how many Suns give as much light, and what the Earth was like when its light set out (`EARTH_THEN` in `facts.ts`, with a museum or survey behind each line). Zooming at an empty place goes as deep as the nearest thing beside the pointer. A tap on nothing is answered in words.
7. **3D first.** The flat map is one press away (2D) and keeps the star you were looking at. Old links to stars on the flat map still work.

8. **Empty is told apart from unknown.** Black space has two reasons: nothing is there, or nobody has looked. The view never lets one pass for the other. See "Voids".

## The page

Since 2026-12-26. The picture is the page; what lies over it keeps to the edges.

| Part | What it is for |
|---|---|
| The welcome | A first visit opens at the Earth, with one question: go to the edge, or look around |
| The card (lower left) | The name in the thing's own colour, one sentence, two or three numbers, one surprise with its source, at most two things to do, and "More about it" for the rest |
| The rail (right; along the bottom on a phone) | How far from home you are, in eight steps from the Earth to everything. It is also the way there |
| "Next wonder" | The one next step: the nearest wonder outward that you have not found and that is clearly farther than here |
| The Atlas | Everything one looks up, not flies past: Wonders, Journeys, Happening now, Logbook |
| The menu | Science view, the flat map, your own table, the text pages |

**Colour.** `aura.ts` takes it from what was measured or photographed: a star's heat, a world's photograph, the light a nebula gives off, a galaxy's type. It colours the name, the marks and the numbers, never a button, because a button has to look the same everywhere.

**Numbers.** `readings.ts` picks at most three for each kind of thing, compares them with something known (Suns, Earths, Milky Ways) and says of each whether it was measured, worked out or guessed.

**Journeys.** On a journey the page shows only the picture, one thought and the way on. The stops are the stars of a small constellation that is drawn as you go. The title and the end are steps of their own.

**Wonders.** 73, in six chapters from the Sun to the edge. Each one not found yet shows a fact and not its name. Found ones light up on a chart, joined in the order you found them.

**Voids.** 809 of them can be visited (`#void-1`). The 23 with a name are in the search; the others say on their card that they are only a number in a list. The card says how many galaxies are left in them, counted on our own map ([`../../data/sources/voids.md`](../../data/sources/voids.md)). The journey "Full and empty" goes from a crowd through two of them.

**Planets of far stars.** `#host-12` is a star with planets that is not in our own list of stars, `#host-12-0` its first planet. Each number on their cards names its paper. A star with planets opens with their orbits round it, seen slantwise from above; a planet more than 40 times as far out as the innermost one is left for those who back away. A planet too small to see has a ring with a spot of the colour we give it, and answers a tap. Among the near stars a fine ring stands round every star with known planets, and fades beyond about 100 light years, where the rings would lie over each other.

**Sound.** Off until somebody turns it on, in the menu or on a journey. It is made on the spot from three numbers (`voice.ts`): farther from home is lower, blue is brighter than red, and each bell is a neighbour, so a void falls nearly still. The menu says that space is silent.

**Happening now.** Coming eclipses and meteor showers ([`../../data/sources/events.md`](../../data/sources/events.md)), then what is up over your own place tonight.

## What is real, layer by layer

| Layer | Measured | Drawn by us |
|---|---|---|
| Stars | place, brightness, colour, width | the pattern on the surface; the faint outer gas |
| A star's glare, and how far the sky behind it steps back | the visible light that reaches the eye there, from the star's light and distance | how strong both are in all, since no screen is as bright as a sun. In truth no other star would be seen beside one. A pulsar gets a small glare as well, though its light is too faint for an eye |
| Stars that change | why (their type in the Variable Star Index), the length of a repeat, and the curve of their light (TESS) | patches, breathing and waves are drawn stronger than they are, and faster: one repeat takes 14 seconds. The strip under the star says by how much the light really changes |
| Supernova 1987A | how wide the three rings are, how they lean and where they hang in space, how fast the wreck flies apart (so it grows with the clock) | the knots in the rings and the lumps in the wreck; how thick the rings are; how bright all of it is |
| The shell round M31N 2008-12a | its length, width, thickness and direction, and where the star is in it | how deep it is; its threads; how bright it is |
| Three pairs in the Clouds of Magellan: VFTS 352, Melnick 34, HD 5980 | widths, weights, heat, time of a round, tilt (`FAR_PAIRS` in `living.ts` names each paper) | the pattern on their surfaces; the tilt of Melnick 34, which only makes two ways of weighing agree; the heat of the second star of HD 5980; which way each orbit lies on the sky |
| Pairs that hide each other | the curve; for Algol, Spica, Capella, Menkalinan and Mizar also sizes, heat, distance and tilt | the cooler star is drawn brighter beside its partner than it is, or nobody would see it; the threads in a stream of gas; for the others the shape is our own fit to one curve, and another pair could give nearly the same. How far apart they are rests on a guess of their weight |
| The farthest galaxy, MoM-z14 | place, width, that it is four times longer than wide, its blue colour (Naidu and others 2025) | where its bright patches lie; that it is a disc seen from its side and not a cigar. It is shown as from beside it, before space stretched its light to infrared |
| Clouds of gas (1,047) | place, width, kind, type of shell, heat of the star that lights them, where listed ([`../../data/sources/nebulae.md`](../../data/sources/nebulae.md)) | every lump, thread and lane of dust; which way they are turned; colours as cameras record them, where an eye sees pale grey |
| The Sun | its spots, from a magnetic map of October and November 2026; its darker edge | the grain of its surface; the ultraviolet view is coloured in from the same magnetic map |
| Worlds of the Solar System | place today, size, tilt, spin, flattening, side in daylight, surface (photographs), hills (Moon, Mars, Mercury) | parts nobody has photographed (plain colour); the haze of Venus, Titan, Uranus and Neptune |
| The Earth | ground, clouds of 20 March 2026, city lights; the blue of the air from how air scatters light | city lights are much brighter than they would look |
| Insides | the borders of the layers ([`../../data/INTERIORS.md`](../../data/INTERIORS.md)) | their colours; thin layers are drawn thicker, and the card says by how much |
| Planets of other stars, those of 4,222 far ones included | size, distance from their star | the face, the tilt of the orbit, where on it they are today |
| Gaia's stars, in pieces | place, brightness; heat from the colour | nothing, but for stars whose colour nobody measured, which are white. Dust makes far ones look a little cooler than they are |
| Sky glow near the Sun | Gaia's colour map | its strength |
| Milky Way, from inside and outside | the arms on our side, the bar's size and angle, the disc's thickness; the dust within 9,800 light years of us ([`../../data/sources/dust.md`](../../data/sources/dust.md), and within 4,000 in finer steps, [`../../data/sources/dust-near.md`](../../data/sources/dust-near.md)) | the far side, the dust there, every clump |
| Voids and crowds | how many galaxies there are beside the usual number, and where no survey has looked ([`../../data/sources/density.md`](../../data/sources/density.md)) | the glow, which stands for a number of galaxies and not for light; the colours |
| Eight famous galaxies | place, size, tilt, their own photographs | which edge is nearer, but for Andromeda, Triangulum and the Large Magellanic Cloud |
| 248 more that look wide in our sky | the same (`photos/photos.json` names the survey behind each) | the stars of our own galaxy before them are painted over. One seen from its edge, or a round one, shows its photograph from our side only, and a model from all others |
| Other named galaxies (29,000) | place, size, tilt, type | the face: from far off a photograph of another galaxy of the same type, from near a model |
| 56 dwarf galaxies near us, and some thirty more we had | place, size, type | which stars; they are drawn much brighter than an eye would see them |
| Any galaxy from near | place, size, tilt, type | arms, dust, clouds and every star: see "Models" |
| The heart of a quasar | how bright it is beside a galaxy of that size; the colour of its glare, from the weight of its hole where one is known | the size of the galaxy round it, in most cases; the glare, and how far the galaxy is dimmed so that both can be seen |
| 18 famous quasars and blazars, and Messier 87 ([`../../data/sources/quasar-looks.md`](../../data/sources/quasar-looks.md)) | the way and length of four long jets, the speed and angle of ten beams, the pictures of six that are seen several times, the dust before Markarian 231 | how wide the jets are, their knots and their colour; how faint a blazar is from beside its beam, which follows from its speed |
| Star clusters from near | place; width, age and weight where listed (not the age of globular clusters); for balls of old stars also the core (156 of 161) and how flat they look (31) | which stars, and where each one stands; how deep a flattened one is |
| 50 glowing clouds and wrecks from near | place and width; from the Earth's side their own photograph, its stars painted over | how deep each is, and so all it shows from any other side |
| Clouds, wrecks and star clusters inside other galaxies | direction, width, age and weight where a paper gives them | how deep in its galaxy each one lies; the lumps of the clouds; which stars |
| Black holes of galaxies | that one is there; its mass for about 120 (and none in Triangulum) | the mass of the others, judged from the galaxy (none is guessed in a dwarf); the gas round it |
| 39 stars round the Milky Way's black hole | their orbits, their kind and their infrared brightness (Gillessen and others 2017) | their colour, which follows from the kind only. The dust that hides them from our eyes is left out |
| 26 sleeping black holes near us | place, mass, and the orbit of the star beside each | the star's size and colour, worked out from its light. For most, the orbit could be the mirror image, front to back |
| 21 black holes that feed on a star, Cygnus X-1 first | place, mass, tilt and length of the orbit; the star's weight, heat and width | the disc and the falling gas, always as in a feast; which way the orbit is turned on the sky, and where the star is on it today |
| The deep field (8,456 pieces) | each galaxy's shape and colours (Hubble's own picture), and its distance: from lines in its light for 152, judged from its colours for the rest | everything is stretched 1,900 times sideways, or the field would be a thread too thin to see |
| Single stars of Andromeda, Triangulum and both Magellanic Clouds (565,000), in cubes ([`../../data/sources/far-stars.md`](../../data/sources/far-stars.md)) | direction, brightness, colour; for 4,109 beating stars of the Small Cloud the distance too | how deep in its galaxy each other star stands; its size and surface. Fainter stars between them are invented, never brighter ones |
| Galaxies of the cosmic web (1.5 million) and quasars (173,000), in cubes ([`../../data/sources/galaxy-cubes.md`](../../data/sources/galaxy-cubes.md)) | place, from the redshift; brightness; colour. For about a third size and tilt, for one in seven the type | the rest, borrowed from a galaxy like it and marked on the card. The colours of the web stand for crowds and not for light |
| The oldest light | Planck's map | its colours |

## Models

A photograph has only as much detail as it was taken with. So what you come near becomes a model, worked out from numbers, that gains detail as you approach. Six models, each with a few handles (`web/src/lib/space/models/`):

| Model | Handles | Where they come from |
|---|---|---|
| Galaxy | size, tilt, type | catalogues, where they list it |
| | share and width of the ball of old stars; how far the arms open; dust and young stars | published averages for the type (named in `recipe.ts`); dust and young stars by eye |
| | where the arms start, which cloud is where | a number tied to the galaxy, so it is the same on every visit |
| Star cluster | width, age, number of stars | catalogues, the last one worked out from weight and age; the usual values where none is listed (`measured.ts`) |
| | places and masses of its stars | laws of Plummer and Kroupa (`population.ts`, CORE C12); King's law where the core is measured (`king.ts`); blue and orange helium-burning stars as they were counted (`helium.ts`) |
| Photographed cloud | depth | its outline blown up like a cushion, then a skin or a filled body by its kind (`worn.ts`). 27 that are nearly round about a line or a point: the photograph peeled skin by skin (Abel's inversion, `turned.ts`) |
| Black hole | mass | measured where somebody has; otherwise 0.49% of the ball of old stars, good to ten times either way |
| | how much gas falls in | none for a sleeping one near us; plenty for one of the 20 that feed on a star. For a galaxy's, by judgement: a galaxy we have no word on has a bright middle one time in ten, tied to its number |
| Pair of stars | widths, tilt, heat, squash of the orbit | found from the light curve (`pair.ts`, CORE C13), or published numbers for three famous ones |
| | shape | the pull of both stars on each other (Roche): round, a teardrop or touching |
| Cloud of gas | width, kind, type of shell, heat of its star | catalogues |
| | where green-blue gives way to red | the heat of its star: oxygen needs one hotter than about 35,000 degrees |
| | build: hollow, shell, waist | its kind; seven famous ones by hand (`clouds.ts`) |

Rules: a measured number is never overwritten by a guess. The card says which is which. A model appears when the thing is over 26 pixels wide and has replaced its picture by 60, whatever was clicked. While you move it is drawn from fewer pixels and joined with the picture before (`steady.ts`), or roughly for a black hole (`patient.ts`); when you stop it sharpens. The black hole bends light by Einstein's equations for one that does not spin. A hole that feeds well has a thin, sharp disc, a starving one a thick haze. In the middle of a galaxy that disc has the colour of its heat, which follows from the hole's weight and a usual rate of eating: blue, and white round the heaviest. Behind the holes near us, Gaia's picture of the sky is bent; the single stars in it are invented.

"Go to its black hole" on a galaxy's card takes you to its middle. A galaxy known to have none offers none.

A black hole that feeds on a star shows both: the star pulled into a drop, a stream or a wind, and the disc. The disc is one picture from its rim, millions of kilometres out, down to the hole: `gl/pair.ts` draws the outer part and `gl/hole.ts` the part where light bends, and the colours go by what is in view.

On the way to the Milky Way's black hole one stops among the stars that go round it. There the clock starts in 2010, when the star S2 begins to fall, and runs a year a second, unless the visitor has set it or asks for little motion. It goes back to now when one leaves.

Beside a sleeping black hole the star moves as the clock runs, on the orbit Gaia measured. The view opens above the plane of the orbit, or half of them would look like a line.

## Stars in pieces

The stars of `stars/` are in memory from the start. Gaia's others come in cubes (`startiles.ts`): the largest holds the truly brightest stars, and each of its eight parts the next brightest there. So near the Sun we fetch small cubes full of faint stars, and from far off only the few large ones, since a faint star cannot be seen from there. A cube is asked for when its brightest star could be seen from where the eye is. Of the stars in the cubes only one in five can be seen near the Sun, and one in a hundred farther out, so the processor picks them out as the eye moves, and the graphics card draws those alone. Hundreds of cubes arrive one after another; the picture is drawn again now and then, not for each. At most 300 cubes stay in the graphics card's memory, 90 on a phone. Those that add least to the view make way first.

Each star is dimmed by the dust between it and the eye, not between it and us. A tap on any of them locks it, and a flight there shows a ball of its heat and size.

### Two million stars and one screen

A screen has a million pixels, so two million stars on it are white noise. The picture adapts as an eye does (`adaptTo` in `galactic.ts`): the stars may light 6% of it. Where they would light more, the faint ones fade first, and then all of them grow dimmer. So a star may look fainter in a crowded view than in an empty one. The order never changes: of two stars, the brighter one always looks brighter. It also saves work, because what is too faint to see is not drawn.

## Voids

Between the stars and between the galaxies the page knows how crowded the place is where the eye is (`Report.around`): beside the Sun's surroundings for stars, by a smooth law, and beside the usual number for galaxies, by counting. Under 0.35 of the usual is a void, over 3 a crowd.

In the cosmic web the galaxies take their colour from that: blue where they are alone, violet for the usual, gold in a crowd, grey where nobody can say. Slanted lines cover the sky no survey has looked at. The colours are ours; the key on the page says so. `showAround(true)` also fills the voids with blue.

One can fly to a void (`#void-1`). The list gives it as a ball, although real ones are crooked, so the edge is a dashed line. The blue inside follows the measured numbers and leaves out what holds galaxies after all. Only the galaxies within a few radii are shown, or those far behind would seem to stand in it. The eye arrives on the side with the fewest galaxies in the way. A place is named after a void only where our own map finds fewer galaxies than usual: two of the balls in the list reach over our own group.

## How wide galaxies are drawn

The spaces between galaxies are some 20 times their size, so from a few million light years true ones are specks. So each galaxy, our own included, is as wide as it is measured up to a million light years from you, and beyond that it is drawn wider the farther it is: about 2 times at 3 million, 5 times at 10 million, and never more than 24 times. One rule holds for the light, the model and the photograph, and on the way to a galaxy it never shrinks in the picture. Beside a galaxy (nearer than 250,000 light years) all others keep their true width (`drawnWidth` in `gl/discs.ts`). Their places are never moved.

A galaxy near us without a listed size is drawn as a dwarf. The lists hold nearly all galaxies that look wider than 2 minutes of arc, so a giant that nobody noticed is not a fair guess. Until 2026-12-26 five such rows stood beside the Andromeda Galaxy as big spirals.

Every galaxy and quasar of the web can be visited. As you fly up to one, its point becomes a disc and then a model, and you can stop there. For about a third the size and tilt are measured ([`../../data/sources/galaxy-shapes.md`](../../data/sources/galaxy-shapes.md)); the others borrow theirs, and their card says so. An address holds the number a survey gave (`#pgc-14993`, or `#desi-NUMBER-WAY`, where the way says in which part of space to look), which stays when our files are made anew. If the galaxy has a name with us, its number leads to it under that name (`#pgc-12412` is NGC 1300). The files come in cubes, once you are far enough out to see what is in them. Search finds 463,752 of them by their PGC number.

The model of a galaxy shows what its own photograph shows, where that was judged: how many arms and how tightly wound, a bar or none, how big the middle, and whether a neighbour has pulled it out of shape (`models/faces.ts`). The judge is a program, Zoobot, that learned from the volunteers of Galaxy Zoo. Only what is missing is guessed from the type. Where exactly an arm starts and each cloud in it stay invented.

## Stars that change

Come near a star whose light goes up and down, and a strip under it shows the measured curve with a line at the moment you see. Drag the line, or hold it still. The strip says what happens, how long it really takes and what is drawn. It appears only where the catalogue gives a type we have a picture for and TESS saw a change large enough (`LEAST` in `living.ts`). "Reduce motion" holds it still from the start.

A star listed as a pair says so on its card: two stars, how long a round takes, and whether one hides the other from here (`pairs.ts`, 270 stars). The width in our table was worked out as if there were one, so the card leaves it out. "Perhaps" stands where the Variable Star Index doubts the type.

## Facts

73 well-known things carry 194 facts, each with the Wikipedia article, the date it was read, and the sentence it rests on ([`../../data/sources/wikipedia.md`](../../data/sources/wikipedia.md)). "Next wonder" takes you to one you have not found, and the card counts those you have found, in this browser only. Everything else says how it ranks among the things on our own map, when it stands out.

## The guide

"More about it" on a card has four parts, and Science view has the last three under its figures. All of it is fetched after the first picture.

| Part | What it says | How it is known |
|---|---|---|
| Story | The wonder, if it is one, and the opening of its Wikipedia article in quotation marks, with who found it and when | [`../../data/sources/guide.md`](../../data/sources/guide.md) |
| In your sky | Its constellation, the months it is up in the evening, what you need to see it, and when and where it stands tonight | Worked out in `sky.ts`, held to Astropy by `sky.test.ts` |
| Nearby | The things nearest to it in space, each one press away | The places on the map |
| Sources | Each number with its paper. Copy the lot as text or as BibTeX | `cite.ts` |

Nebulae have all four parts too, and the search finds them by every name they go by (M42, NGC 1976, Orion Nebula). So do the 21 black holes that feed on a star; 16 of those have an article. Beside them "Nearby" lists other black holes, because our list of stars has nothing near them.

**Tonight** (in the Atlas, under "Happening now") lists the worlds, clusters, galaxies, six nebulae and the bright stars that are up in the coming night, over your own place. The place is guessed from the device's time zone, so nobody is asked where they are. It can be changed to any city of the list or to two numbers. It stays in the browser.

**Logbook** (in the Atlas) holds the game. The reward is something to know. There are no points and no clock.

- *Missions:* thirteen things to find or do, from the star next door to an eclipse. A mission is done when you are there, however you got there. What there is to learn comes then, with its source.
- *Field guide:* 27 kinds of things. A kind counts as seen when its measured numbers say so. "Show me" takes you to one.
- *Which one?* Two things and one question. It is asked only when the measurements leave no doubt: the two must differ by half, and by three times their joint error.

**Rules**

1. A quotation is word for word and links to the exact version it was read in.
2. A star whose width was guessed never counts for a mission, a kind or a question.
3. A place in the sky is good to half a degree, and to about a degree for the Moon. Times are given to ten minutes and say so.
4. What a visitor has done stays in their browser (`star-search-logbook`, `star-search-place`, `star-search-found`, `star-search-trips`).

## Steering

Drag or arrow keys turn; wheel, pinch, plus and minus zoom on what is locked; a tap locks; a double tap goes. Turning slows down near a surface, in step with your height above it, so the ground moves with your finger. Any touch stops a flight. "Reduce motion" on the device turns flights into cuts and stops the stars boiling. What you look at is in the address after `#`.

Whatever can be seen can be pointed at: the search under the pointer uses the exposure of the picture on the screen (`pointing.ts`, and `tree.ts`, CORE C14). The mouse is looked at once for each picture, before any other work, and pointing draws only names and rings again.

`#measure` in the address opens a page that visits eleven places, turns, moves the mouse, and says as text how long the pictures took. At the end it makes up to 48 million stars on the card and says how long a picture of them takes in three ways (`millions.ts`, only with WebGPU). It starts when you press, takes about three minutes, and sends nothing (`measure.ts`).

Four other galaxies have real stars as well. As you come near Andromeda, Triangulum or a Magellanic Cloud, the stars that we invent for every galaxy make way for those that Gaia saw there, and each can be tapped and visited. Its card says whose distance it has, since that is seldom measured for a single star. Twenty carry their name and a story, Hubble's star V1 among them; three of those give no light now, and the page shows only their place. An address holds Gaia's number and the way to its cube (`#m33-NUMBER-WAY`), or for a famous one its number or name alone (`#lmc-r136a1`).

**Inside any galaxy there is somewhere to go.** All other stars in other galaxies are invented, since no telescope can list them, and since 2026-12-26 each that is drawn can be tapped and visited as well (`models/invented.ts`). Dice place them, weighted by what is known of the galaxy: its shape, arms and young stars. Each stands in the same spot on every visit, and its address says which galaxy and which roll of the dice (`#invented-9951-8-67-8-m3`). The card is titled "An imagined star" and says that we made it up. They stand about as close together as stars do round the Sun, and closer in a galaxy's heart. A galaxy that fills the view is the scene: a tap there means what lies in it. Its light then crosses the sky as a band, as the Milky Way does here, and the faint far galaxies behind it are left out. None of this depends on what is picked, so a tap never changes the light.

A long trip is a jump: turn, one straight dash with the stars drawn out into lines, and a stop. How fast it may go at each moment is worked out from what is near (`jump.ts`, CORE C10), so it takes a few seconds whether you go to the Moon or to a quasar.

## Time

The clock sets the day (1900 to 2050) and how fast time runs, from a minute to a year each second, either way. Worlds move, turn and throw shadows on each other from their true places, so eclipses happen when and where they do. "Now" goes back to this moment. Time stands still during a flight. Not moved by the clock: stars, clouds, the storms of Jupiter.

## Two renderers

`gl/` is our own, on WebGL2, and draws everything. `three/` is Three.js on WebGPU. It is fetched after the first picture, on computers with WebGPU, and then draws Mercury, the Earth, the Moon, Mars, Jupiter and its four large moons, Pluto and Charon on a canvas of its own. A world being cut open, a phone, and a browser without WebGPU all get the first renderer.

## Your own tables

Menu, "Open your own table": CSV, TSV, VOTable or FITS, up to 300 MB and two million rows. The page guesses which columns are the place and the distance, shows its guess, and lets it be changed. It says how many rows it left out and why. The file is read in the browser and sent nowhere.

This is the first step towards an engine for other people's data. The parts stand like this:

| Part | Knows about | Does not know about |
|---|---|---|
| `gl/` | triangles, points, textures, light | stars, React |
| `pilot.ts`, `camera.ts`, `jump.ts`, `input.ts`, `labels.ts` | places, sizes and fingers | what the things are |
| `open/` | tables and units | the page |
| `engine.ts` | our own catalogues | React |
| `components/space/` | words, buttons and cards | WebGL |

`engine.ts` is the part that is still tied to our own catalogues. To use the engine for other data, its layers must become a list that the caller hands in. That waits until there is a second real use to shape it.

## Data

`python -m starsearch.mapdata.space` (stars, galaxies, web), `python -m starsearch.mapdata.pictures` (worlds, sky), `python -m starsearch.mapdata.galaxyphotos`, `python -m starsearch.mapdata.deepfield`, `python -m starsearch.mapdata.measured` (weights, widths, ages and black holes), `python -m starsearch.mapdata.guide` (articles, nicknames, borders), `python -m starsearch.mapdata.dust`, `python -m starsearch.mapdata.density`, `python -m starsearch.mapdata.startiles` (Gaia's stars in pieces). About 50 MB together, before the full set of Gaia's stars, fetched one file at a time when you come near. On a phone a visitor who only opens the map gets some 5 to 6 MB: the first picture and the twelve best cubes. In the cosmic web the first galaxies show after 2.7 MB. The rest, some 12 MB, comes once somebody touches the page or has looked for ten seconds (`stay.ts`). See their docstrings and [`../../data/MAP_DATA.md`](../../data/MAP_DATA.md).

## Not built yet

- How sure a direction is when seen from elsewhere, in the Science view.
- The clock for stars: moving over 100,000 years. Pairs and pulsating stars run on a beat of their own, not on the clock. Today's clouds.
- Pairs of stars far apart circling (close pairs that hide each other do, and a star beside a sleeping black hole).
- Spacecraft (NASA's own models).
- Models of neutron stars and quasars. Clouds that only reflect light, and dark ones. The jets of galaxies. Black holes that spin.
- The catalogues in [`../../data/sources/next-catalogues.md`](../../data/sources/next-catalogues.md).
- Measuring between two things. Filters from the flat map in 3D.
- For your own tables: colour and size from a column, more than one table at once, saving a view.
- Measured colours for the half-million galaxies of the cosmic web.
