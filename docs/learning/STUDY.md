# Study notes

Concepts for this project, explained the way you would explain them to a friend. It
covers three things: the physics and astronomy behind the data, the algorithms the
project is built on, and the AWS services it uses (which are also the AWS Machine
Learning Engineer exam's material).

This file holds concepts. The study order for the code itself, and what is waiting
for review, is in `LEARNING_MAP.md` in this folder. Agents write the code; the CORE
parts come with a walkthrough in `walkthroughs/`.

This file grows as the project does. Nothing goes in until it has come up in the work.

## How to use it

- **When something new comes up,** add an entry using the template at the bottom.
- **Before each session,** open two old entries, cover the answers and try the
  "check yourself" questions from memory. Looking it up is fine; guessing first is the
  part that makes it stick.
- **When an entry turns out to be wrong or shallow,** fix it and say what changed in
  the review log.
- **When you are confused,** write the question in "Still fuzzy". A good question is
  half an entry.

Facts that change over time, such as AWS limits and prices, are marked *(check the
docs)*. Trust the official page over this file.

---

## Physics and astronomy

### Flux and the light curve

**In one line.** Flux is how much of a star's light lands on the detector each second;
a light curve is that number written down again and again.

**Picture it.** Hold a light meter up to a distant street lamp and note the reading
every two minutes for a month. The list of readings is the light curve. You never see
the lamp's shape, only how bright it is.

**Here.** Every tool starts from a light curve. TESS takes a reading every two minutes
for about 27 days, which gives roughly 20,000 points per star per sector.

**Check yourself.** Why roughly 20,000?

<details><summary>Answer</summary>
27 days × 24 hours × 30 readings an hour = 19,440.
</details>

### The inverse-square law

**In one line.** Move twice as far from a light and you receive a quarter of it.

**Picture it.** A star's light spreads out over an ever larger sphere. Double the
distance and the sphere's surface is four times bigger, so each patch of it, including
your detector, gets a quarter as much.

**Here.** It is why flux alone cannot tell you how powerful a star is: a dim nearby
star and a brilliant distant one can give the same reading. We compare the *shape* of
light curves, not their height, which is one reason we divide by the median.

**Check yourself.** A star moves three times farther away. What happens to its flux?

<details><summary>Answer</summary>
It drops to one ninth.
</details>

### Transit depth

**In one line.** When a planet crosses its star, the light drops by the fraction of the
star's disc that the planet covers.

**Picture it.** A coin sliding across a dinner plate. The fraction of the plate hidden
is the coin's area over the plate's area. Areas go with radius squared, so:

```
depth = (planet radius / star radius)²
```

**Here.** A Jupiter-sized planet crossing a Sun-sized star hides about 1% of the light.
An Earth-sized one hides about 0.008%. That is why we must remove slow drift carefully:
the thing we are looking for is tiny.

**Check yourself.** A planet has half Jupiter's radius. How deep is its transit
compared with Jupiter's?

<details><summary>Answer</summary>
A quarter as deep, about 0.25%. Half the radius means a quarter of the area.
</details>

### Kepler's third law

**In one line.** The farther a planet is from its star, the longer its year, in a fixed
ratio.

**Picture it.** Runners on a track where the outer lanes are both longer and slower.
For a star like the Sun, with the period in years and the distance in Earth-Sun
distances:

```
period² = distance³
```

**Here.** A light curve gives us the time between dips, which is the period. This law
turns that into how far the planet is from its star. It also explains a limit: a
sector lasts 27 days, so we can only see repeated dips from planets with short years.

**Check yourself.** A planet orbits a Sun-like star at four times Earth's distance.
How long is its year?

<details><summary>Answer</summary>
4³ = 64, and the square root of 64 is 8. Eight years.
</details>

### Why TESS watches in sectors

**In one line.** TESS stares at one strip of sky for about 27 days, then turns to the
next.

**Picture it.** A lighthouse keeper who watches one stretch of coast for a month
before turning the chair. The 27 days is two laps of the spacecraft's orbit around
Earth.

**Here.** Data arrives sector by sector, files are stored by sector, and a star may
appear in one sector or many. We start with a single sector.

**Check yourself.** A planet takes 20 days to orbit. How many transits could one
sector catch?

<details><summary>Answer</summary>
One or two, depending on when the first one falls.
</details>

### Parallax, and how sure a distance is

**In one line.** A nearby star seems to shift against the far background as the Earth
goes round the Sun; the smaller the shift, the farther the star, and a tiny shift is hard
to measure well.

**Picture it.** Hold a finger at arm's length and close one eye, then the other: the
finger jumps against the wall. A finger held far away jumps less. Distance in parsecs is
1 divided by the parallax in arcseconds (1 parsec = 3.26156 light years). What matters
for trust is the shift divided by its error: a shift you can barely tell from noise gives
a distance you cannot trust.

**Here.** `dist_class` in the star files. Wasim's rule: "sure" when the parallax is at
least 10 times its error, "rough" from 3 to 10, "unknown" below 3. `derive.ts` turns
`dist_pc` into light years and refuses to place an "unknown" star at any depth.

**Check yourself.** A star has parallax 2 mas with an error of 0.5 mas. Which class is
it, and about how far away is it?

<details><summary>Answer</summary>
2 / 0.5 = 4, so "rough". Distance is 1 / 0.002 arcseconds = 500 parsecs, about 1,630 light
years, give or take about a quarter of that.
</details>

### Galactic longitude, and the "Around us" map

**In one line.** Galactic longitude is a star's direction around the Milky Way's disc,
measured from the direction of the Galaxy's centre; the map draws each star at its true
distance in that direction.

**Picture it.** Stand in the middle of a round room and point at the door that leads
towards the Galaxy's centre: that is longitude 0, drawn straight up. Turning to the left
(counter-clockwise, seen from above the disc) raises the longitude: 90 degrees is the
direction the Sun travels in, drawn to the left, 180 is straight down. A star's height
above or below the disc is "folded in", so its distance from the middle of the screen is
its real distance. On screen, x = -d sin(l) and y = -d cos(l), with y counted downward.

**Here.** `web/src/lib/data/derive.ts`; checked in `derive.test.ts` against positions
worked out from RA and Dec.

**Check yourself.** Sirius is 8.6 light years away at longitude 227 degrees. Is it above
or below the Earth on the map, and to which side?

<details><summary>Answer</summary>
Below and to the right: 227 degrees is 47 past 180 (straight down) on the way to 270 (right).
x = +6.3 light years, y = +5.8 light years downward.
</details>

### Why the stars rise four minutes earlier each day

**In one line.** The Earth turns once against the stars in 23 hours 56 minutes, not in 24 hours.

**Picture it.** Walk round a lamp while you spin. To face the lamp again you must turn a little more than a full turn, because you have moved. The Sun is the lamp, and a day is measured by it. The stars are so far away that one full turn is enough.

**Here.** `sky.ts` finds where a star stands from two things: its fixed place among the stars, and how far the Earth has turned against them (sidereal time). Four minutes a day add up to two hours a month, which is why each thing has its season in the evening.

**Check yourself.** A star is highest at midnight today. When is it highest a month from now?

<details><summary>Answer</summary>
About 22:00. Thirty days times four minutes is two hours earlier.
</details>

### Magnitudes, and why a big galaxy is hard to see

**In one line.** Five magnitudes fainter means a hundred times less light, and a galaxy's light is spread over an area.

**Picture it.** A spoon of butter on a cracker is thick. The same spoon on a whole loaf can hardly be seen. A star is the cracker and a galaxy is the loaf.

**Here.** A star of magnitude 6 can be seen by eye on a dark night. The Triangulum Galaxy has about the same total and most people never see it. So `sky.ts` asks more of things that are wide than of stars before it says "with your own eyes".

**Check yourself.** How much fainter is a star of magnitude 11 than one of magnitude 1?

<details><summary>Answer</summary>
Ten magnitudes are two steps of five: 100 times 100, so 10,000 times.
</details>

---

## Algorithms

### Median and mean

**In one line.** The mean is the balance point; the median is the middle value once
you line everything up.

**Picture it.** Nine people earn ordinary wages and a billionaire walks in. The mean
wage leaps. The median barely moves, because the person in the middle of the line is
still ordinary.

**Here.** A flare or a glitch is the billionaire. We want a baseline that follows the
star's slow drift without being dragged around by spikes or by the dips we are
looking for, so we use the median.

**Check yourself.** What are the mean and median of 1, 2, 3, 4, 100?

<details><summary>Answer</summary>
Mean 22, median 3.
</details>

### Sliding window

**In one line.** Look at a small stretch of the data, compute something, slide one step
along, repeat.

**Picture it.** Reading a long ribbon through a card with a slot cut in it. When the
card moves one step, one value leaves on the left and one enters on the right.
Everything else in the slot is unchanged.

**Here.** The rolling median is a sliding window. The fast versions exploit that last
sentence: only two values change per step, so starting from scratch each time is
wasted work.

**Check yourself.** A window of 1,001 slides one step. How many of its values are the
same as before?

<details><summary>Answer</summary>
1,000.
</details>

### Counting the work (big-O)

**In one line.** A way to say how the work grows as the input grows, ignoring details
that do not change the shape of the growth.

**Picture it.** Finding a name in a phone book. Reading every page is work that grows
in step with the book, written O(n). Opening at the middle and halving each time
grows far more slowly, written O(log n): doubling the book adds one step.

**Here.** For `n` points and a window of `w`, sorting each window from scratch costs
about `n × w log w`. With 200,000 points and a window of 1,001, that is the
difference between waiting and not.

**Your turn.** After Exercise 3, write here, in your own words, what the first version
cost, what the improved one costs, and why.

### Binary search and a sorted window

**In one line.** In a list that is already in order, you can find where any value
belongs by halving the search each time, and a sliding window only needs one value taken
out and one put in per step.

**Picture it.** A shelf of books in alphabetical order. To shelve a new one you open the
middle, see whether it goes left or right, and halve again: about ten looks for a
thousand books. When the window slides, one book leaves and one arrives; you never
re-sort the shelf.

**Here.** `rolling_median` (CORE change C2) keeps the window sorted with Python's
`bisect` module: `bisect_left` finds the leaving value, `insort` places the arriving one,
and the median is read from the middle. 200,000 points took 0.14 seconds instead of
about 17 (measured 2026-12-14).

**Check yourself.** A sorted list holds 1,001 values. At most how many comparisons does
a binary search need to find where a new value goes?

<details><summary>Answer</summary>
Ten: 2^10 = 1,024 is the first power of two above 1,001, and each comparison halves what
is left.
</details>

### Removing drift: divide by a rolling median

**In one line.** Find the usual level of the light around every moment, and divide each
reading by it, so that what is left is the star's own variation around 1.0.

**Picture it.** A coast road that slowly climbs and falls, with waves breaking beside it.
To measure the waves, you measure each one from the road beside it, not from sea level.
The rolling median is the road; dividing by it leaves the waves.

```
result = flux / rolling median of flux
```

**Here.** `detrend` in `src/starsearch/algorithms/detrend.py` (CORE change C3). We divide
rather than subtract so that the result is relative: a 1% dip reads 0.99 on a bright
star and a faint one alike, which is what comparing stars needs.

**Check yourself.** A star's flux is 2,000 and its trend is 2,000, then a dip takes the
flux to 1,980 while the trend stays put. What does the result read?

<details><summary>Answer</summary>
1,980 / 2,000 = 0.99: a 1% dip. The flux units have cancelled out.
</details>

### The window decides what is drift

**In one line.** A rolling median of a window W keeps variation much faster than W,
removes variation much slower than W, and bends what lies in between.

**Picture it.** A sieve. Fine sand (fast flickers, short dips) falls through and stays in
the light curve; big stones (slow drift) are caught and taken away. Pebbles of about the
mesh size get stuck halfway, and come out a different shape.

**Here.** The default window is 2 days. Measured on 2026-12-16: a sine whose period is
at most a sixth of the window keeps 89% to 111% of its amplitude; a dip covering less
than half the window is kept whole; a sine four times slower than the window keeps about
8%. Near one period per window the result can even be larger than the real variation.
The window is an argument (`window_days`), and the period search (C4) must be chosen
with it in mind.

**Check yourself.** With a 2-day window, does a star that brightens and fades every
12 hours keep its amplitude? One that does so every 10 days?

<details><summary>Answer</summary>
12 hours is a quarter of the window, so the window holds four periods: the sine is
kept (four is a whole number, so in fact exactly; near four, within about 20%). 10 days
is five times the window: the median follows it as drift, and only a few per cent is
left.
</details>

### Never across a gap

**In one line.** Cut a light curve into pieces wherever the readings stop for a while,
and give each piece its own trend.

**Picture it.** Two recordings of the same singer made on different days, with different
microphones. Averaging the volume across the join would make the end of one and the
start of the other wrong. Treat each recording alone.

**Here.** `detrend` cuts the curve wherever one reading comes more than `max_gap_days`
(half a day by default) after the one before, then runs the rolling median on each piece.
TESS pauses near the middle of each sector to send its data home, and the light after
the pause often starts at a different level. The limit must be longer than the usual
step between readings, or every reading becomes a piece of its own.

**Check yourself.** Flux 1, 2, 3, then a gap, then 10, 20, 30, with a window of three
readings. What is the trend at the reading 3, inside its piece, and what would it be if
the window reached across the gap?

<details><summary>Answer</summary>
Inside its piece the window holds 2 and 3 (it is cut off at the gap), so the trend is
2.5. Across the gap it would hold 2, 3 and 10, and the trend would be 3.
</details>

### Columns of typed arrays, not a list of objects

**In one line.** Store each field of the catalogue as one block of plain numbers, so
11,756 stars are 37 blocks, not 11,756 little records.

**Picture it.** A spreadsheet kept as one long strip of numbers per column, against a
filing cabinet with one folder per star. To colour every star you read one strip from
start to end, and the strip can be handed to the graphics card as it is. A folder per star
means opening 11,756 folders, and the computer has to keep track of each one.

**Here.** `web/src/lib/data/catalogue.ts`. Measured at 4 times CPU slowdown (`e2e/F1`):
the same stars as objects used about 3.5 MB of JavaScript memory, against about 0.09 MB for
the columns (plus the 1.4 MB of file bytes, kept once). Only the five first-view columns
(about 0.2 MB) are fetched at the start.

**Check yourself.** Why must the loader check the byte length of a column file before
making a typed array of it?

<details><summary>Answer</summary>
A file that is too short or too long no longer matches the row count. The array would
read the wrong rows, or the browser would throw, so the file is refused first and the
error names the file.
</details>

### Check input at the boundary

**In one line.** Treat every file that comes in as untrusted until it has passed explicit
checks, and refuse (never repair) one that fails.

**Picture it.** A door with a person who checks tickets: the check happens once, at the
door, so nobody inside has to wonder. Checking only inside means one forged ticket can get
as far as the stage.

**Here.** `web/src/lib/data/schema.ts`: expected column names, types and byte lengths,
no infinite numbers, NaN only where a value may be missing, category codes that have a
label. A 19-digit Gaia ID is checked as text and never turned into a number (a
JavaScript number keeps 15 to 16 digits).

**Check yourself.** Why is a Gaia ID written as a JSON number refused, not repaired?

<details><summary>Answer</summary>
By the time JSON has been read into a number, the last digits are already rounded off,
and nothing can bring them back. Only a string can carry all 19 digits.
</details>

---

### Random numbers that follow a law

**In one line.** Turn "how likely is this value?" into "below which value does this share lie?", and feed that an even random number.

**Picture it.** Line up a thousand people by height. Point at a place in the line with your eyes shut. You hit average people often and giants rarely, though every place had the same chance.

**Here.** Where the stars of a cluster stand and how heavy they are (`web/src/lib/space/models/population.ts`, C12).

**Check yourself.** Why does this never throw a number away, and what do you need to know about the law to use it?

<details><summary>Answer</summary>
Every even number is turned into exactly one value. You must be able to work out the share below a value and turn that formula round.
</details>

### Adding light along a line of sight

**In one line.** What a pixel shows is all the light along one line, each bit dimmed by the dust in front of it.

**Picture it.** Street lamps in fog. The near ones are bright, the far ones faint, and past some distance there is only fog. Step along the line: add `light × clear`, then `clear` becomes `clear × e^(−dust)`.

**Here.** Galaxies from near (`gl/galaxy.ts`). The dark lanes are not painted: dust is thickest in the middle plane, so light from behind it is lost.

**Check yourself.** Why start the walk at the eye and not at the far end?

<details><summary>Answer</summary>
You can stop as soon as almost nothing gets through, and the rest cannot matter.
</details>

### Keeping the last picture

**In one line.** When you only turn your head, almost everything you will see was in the last picture, just somewhere else.

**Picture it.** Slide a photograph instead of painting it again, and paint only the strip that came in at the edge. For each pixel: which way does it look? Where was that direction in the last picture? Take the colour from there and mix in one new sample: `new = (old × n + sample) / (n + 1)`.

**Here.** The Milky Way, the cosmic web and galaxies up close (`gl/steady.ts`). Each picture works out only a part of the pixels, a little shifted every time, so after some pictures all are sharp.

**Check yourself.** Why does this go wrong for a thing right beside you when you walk, but not for the Moon?

<details><summary>Answer</summary>
A step shifts near things a lot and far things hardly at all. So old pictures are kept when you turn, and mostly dropped when your step is large beside the nearest thing.
</details>

### Loading only the stars you could see

**In one line.** Cut space into boxes, put the brightest stars in the big boxes, and fetch a box only if its brightest star could be seen from here.

**Picture it.** Lamps in a city at night. From a hill you see floodlights; to see bicycle lamps you must be in their street. A star of true brightness `M` can be seen to a distance of `10^((limit − M + 5) / 5)` parsecs, so for a box one sum with its brightest star and its nearest corner decides.

**Here.** `startiles.ts`. Each box has eight smaller boxes in it, and so on (an octree). Stars in a box are sorted from bright to faint, so of a box far off only the front part is drawn.

**Check yourself.** If a box is dark from here, why may we also skip all the boxes inside it?

<details><summary>Answer</summary>
They hold only fainter stars, and none of them is nearer than the box around them.
</details>

### Leave out what nobody would see

**In one line.** The graphics card works as hard on a star behind your back as on one in front of you, so do not send it.

**Picture it.** A theatre sells tickets only for seats with a view. For each thing: how far is it ahead (`deep`), and how far to the side? If the side is more than `deep × width of the view + its own size`, it is outside. That is a few sums, while drawing it takes hundreds.

**Here.** Stars in the cubes (`Tile.sift` in `startiles.ts`) and galaxies (`sift` in `gl/discs.ts`). With 134,000 galaxies loaded, about 8,000 are drawn, and the picking takes two milliseconds.

**Check yourself.** Why must the size of the thing be in the sum, and not only its middle?

<details><summary>Answer</summary>
A wide galaxy can have its middle outside the picture and its arm inside. Without its size it would vanish at the edge while you still see part of it.
</details>

### Empty, or not looked at

**In one line.** "None found" means something only beside "how many should I have found?".

**Picture it.** No fish in the net says a lot about a lake where you usually catch fifty, and nothing if the net was in the boat. So divide: `found / expected`. Near 1 is usual, 0.2 is a void. If `expected` is itself close to 0, there is no answer.

**Here.** `density.py`. A survey sees fewer galaxies the farther it looks, so what it should find at each distance is fitted first.

**Check yourself.** Five were expected and two found. Is that a void?

<details><summary>Answer</summary>
Not surely. With five expected, two or fewer turn up by chance about one time in eight. So we count over a wide enough neighbourhood, and pull small counts towards the usual.
</details>

### Why a black hole shows its far side

**In one line.** Light passing near is bent, so light from the gas behind it comes up over the top and reaches you.

**Picture it.** For light passing far off at a distance *b* the bend is 2 / *b*, with *b* counted in radii of the hole. At 100 radii it is just over one degree. Inside 2.6 radii light does not get out again, so the dark disc is wider than the hole.

**Here.** `gl/hole.ts` follows the light backwards from your eye. `models.test.ts` checks the bend against the formula.

**Check yourself.** Is the dark disc the black hole itself?

<details><summary>Answer</summary>
No. It is its shadow, 2.6 times wider: every line of sight that ends in the hole.
</details>

### Showing a range that no screen can hold

**In one line.** When the brightest thing is millions of times brighter than the faintest, let the scale follow what is in view.

**Picture it.** You walk from a dark cellar into the sun. Your eye never sees both at once: it sets itself anew for each. A picture you can zoom has to do the same.

**Here.** The disc round a feeding black hole (`dazzle` in `web/src/lib/space/models/recipe.ts`). Its true rim is a few thousand degrees and its middle millions. The colours are fixed to the distance of your eye, so the middle of the view is blue-white and its edge red, whether you see all of it or a hundredth.

**Check yourself.** What does a visitor lose by this?

<details><summary>Answer</summary>
The same place changes its colour as you come nearer, so a colour cannot be read as a temperature. That is why the card says so.
</details>

### Forward modelling: guess, work out, compare

**In one line.** When you cannot turn a sum round, guess the answer, do the sum forwards, and improve the guess until it matches what was measured.

**Picture it.** You hear a bell and want its shape. Nobody can work that out from the sound. But you can cast a small bell, strike it, listen, and cast a better one.

**Here.** Two stars from the light of one dot (`web/src/lib/space/models/pair.ts`, C13).

**Check yourself.** The match is perfect. Is the guess the truth?

<details><summary>Answer</summary>
No. Another guess may match as well. Ask what else would give the same curve, and what other knowledge rules it out.
</details>

### Try, and wait longer after each failure

**In one line.** If you cannot measure whether a step will work, take it, and after each failure wait twice as long before the next try.

**Picture it.** A friend does not answer the phone. You ring after a minute, then two, then four. You notice soon when they are back, and you do not ring all night.

**Here.** How sharp the 3D picture is (`web/src/lib/space/sharpness.ts`). A screen shows 60 pictures a second at most, so a device that is just able looks the same as one that is bored. Networks call this *exponential backoff*.

**Check yourself.** Why not try again after the same time, always?

<details><summary>Answer</summary>
A slow device would stutter again at every try, for ever. With doubling, ten minutes hold only a few tries.
</details>

### A tree of balls

**In one line.** Put a ball round things that stand together, and balls round balls. One question to a ball can rule out all that is in it.

**Picture it.** You look for a friend in a city. You do not ring at every door. You ask which district, then which street, then which house.

**Here.** Finding the star or galaxy under the pointer (`web/src/lib/space/tree.ts`, C14). It took up to 344 ms and takes 7 at most.

**Check yourself.** Each ball also keeps the brightness of its brightest star. What is that good for?

<details><summary>Answer</summary>
If even the brightest is too faint to be seen from here, none of the others can be seen. The whole ball is passed over, also when you point right at it.
</details>

### A little in each picture, the mouse first

**In one line.** Cut long work into slices of a few milliseconds, one slice for each picture, and let the person's hand go before all of them.

**Picture it.** A shopkeeper fills the shelves between customers, a box at a time. When someone comes to the till, the box waits.

**Here.** Picking out the visible stars takes 2 ms of each picture at most (`web/src/lib/space/gl/crowd.ts`), and long sorting happens on a second thread (`growing.worker.ts`). Until a cube of stars has had its turn, it is drawn as it was last picked out.

**Check yourself.** The work takes just as long in all, or a little longer. What has been won?

<details><summary>Answer</summary>
No single picture is late. A person does not feel the sum. They feel the longest wait between moving the mouse and seeing something happen.
</details>

## AWS

Each entry ends with where it sits in the exam. The exam covers four areas: preparing
data, developing models, deploying and orchestrating, and monitoring and security.
*(Check the current exam guide: a new version is rolling out.)*

### Region

**In one line.** A region is a city where Amazon keeps its computers, and almost
everything you create lives in exactly one.

**Picture it.** Warehouses in different cities. Moving goods inside one city is quick
and free; trucking them between cities costs time and money.

**Here.** The TESS data lives in `us-east-1` (Northern Virginia), so everything we
build goes there too.

**Exam area.** All four; it comes up in cost and latency questions.

**Check yourself.** Why not run our code in a Canadian region, closer to home?

<details><summary>Answer</summary>
The code talks to the data far more than it talks to you. Keeping it beside the data
avoids transfer charges and delay.
</details>

### S3: buckets, keys and prefixes

**In one line.** S3 is a giant dictionary: you give it a name (the key) and it gives
you back a file (the object).

**Picture it.** A coat check. You hand over a coat and get a ticket. There are no
rooms or shelves you can walk through, only tickets. A key such as
`tess/public/tid/s0001/…/file.fits` looks like a path, but the slashes are just
characters in the ticket. "Folders" are a convenience: you ask for every ticket that
*starts with* some text, which is called a prefix.

**Here.** `light_curve_prefix` builds the start of the ticket for one star. We list
what begins with it, then fetch the file that ends in `_lc.fits`.

**Exam area.** Preparing data.

**Check yourself.** Why can you not ask S3 for "all files that end in `_lc.fits`"?

<details><summary>Answer</summary>
S3 can only list by how a key starts. Finding by ending means listing a prefix and
filtering the results yourself.
</details>

### IAM and anonymous access

**In one line.** IAM decides who is allowed to do what; by default the answer is
nobody and nothing.

**Picture it.** A building where every door is locked and every person carries a list
of the doors they may open. A *role* is a lanyard that a program wears while it works.
A *policy* is the list on the lanyard.

**Here.** The TESS bucket is the rare door left open to the public, so we read it
without signing our requests. Our own Lambda function will wear a role that lets it
write to our bucket and nothing else.

**Exam area.** Monitoring and security. "Least privilege" is the phrase to know: give
each lanyard the shortest list that lets the job get done.

**Check yourself.** Our function only needs to read one bucket and write to another.
Why not give it full S3 access to keep things simple?

<details><summary>Answer</summary>
If the function is ever misused, it can do anything its role allows. A short list
limits the damage.
</details>

### Lambda

**In one line.** A function that is asleep until something calls it, runs, and goes
back to sleep, and you pay only for the time it is awake.

**Picture it.** A light with a motion sensor instead of a switch left on all night.
The first trigger after a long quiet spell takes a moment to warm up, which is called
a cold start.

**Here.** Our API runs on Lambda so it costs nothing while nobody is using it. One run
may last up to 15 minutes *(check the docs)*, which is plenty for one star and not
enough for a whole sector. That is why Tool 2 needs a queue.

**Exam area.** Deploying and orchestrating.

**Check yourself.** Our "done when" is five seconds. Name one thing that could push
the first request over it but not the second.

<details><summary>Answer</summary>
A cold start: the first request has to load the container and the libraries.
</details>

### One draw call for thousands of stars

**In one line.** The graphics card draws every star in one go, from lists it already holds.

**Picture it.** A stamp and an inkpad: you do not describe each star to the card one at a time. You hand it a sheet listing where every star goes, then say "stamp this shape once for each line".

**Here.** `web/src/lib/render/gl.ts`: one `drawArraysInstanced` call. Each star's place, colour and size sit in buffers on the card. The camera is just a few numbers (the centre and pixels per light year) sent before the call, so zooming moves no stars on the CPU.

**Check yourself.** Why does zooming cost almost nothing per star?

<details><summary>Answer</summary>
Only the camera numbers change. The star lists stay on the card and the card does the sums for every star at once.
</details>

### Level of detail: dust near the centre

**In one line.** Things too close together to tell apart are drawn as faint dust.

**Picture it.** A crowd seen from a plane is a smudge, not people.

**Here.** `lod.ts`: a star within 24 px of the Earth is dust unless it is labelled or chosen.

**Check yourself.** Why are unknown-distance stars never dust?

<details><summary>Answer</summary>
They sit on the outer ring, never near the centre, so they cannot crowd it.
</details>

### A scale bar and a ladder that agree with the camera

**In one line.** Every length on screen comes from one number: pixels per light year.

**Picture it.** A map ruler cut to the map's own scale.

**Here.** `scale.ts`: bar lengths are 1, 2 or 5 times a power of ten, between 60 and 150 px. The ladder is a log scale from 1 to 10,000 light years.

**Check yourself.** If you zoom in twice as far, what happens to the bar?

<details><summary>Answer</summary>
Its light-year number halves (to the next nice number) while its pixel length stays between 60 and 150.
</details>

### Placing labels so none overlap

**In one line.** Go down a ranked list; keep a label only if it fits.

**Picture it.** Seating guests in order of importance, skipping anyone whose chair is taken.

**Here.** `labels.ts`: brightest first, then name. Try right of the star, then left. Skip on any overlap, control or screen edge.

**Check yourself.** Why does the same catalogue always give the same labels?

<details><summary>Answer</summary>
The ranking is fixed (brightness, name, row) and the placement has no randomness.
</details>

### Losing the graphics context

**In one line.** The browser can take the graphics card away; the map must rebuild itself.

**Picture it.** A painter whose easel is removed mid-picture: keep the paint list so you can start again.

**Here.** `gl.ts` keeps the star arrays, prevents the default on `webglcontextlost`, and rebuilds on `webglcontextrestored`.

**Check yourself.** What must be kept on the CPU for this to work?

<details><summary>Answer</summary>
The arrays the buffers were filled from, so they can be uploaded again.
</details>

### Few samples, and still the right answer

**In one line.** To add up something along a line you may look at a few places only, as long as each place counts for the stretch it stands for, and the places move a little every time.

**Picture it.** You want to know how much rain falls along a road, but have 12 buckets and not 200. Put more buckets where it usually rains, and let each count for its own stretch: long stretches count more. Move all of them a little each day. One day's sum is rough, and the mean over many days is exact. As a formula: the integral of f(t) dt equals the mean of f(t(s)) times t'(s), with one random s in each of n equal parts. The slope t'(s) is the length of the stretch.

**Here.** `web/src/lib/space/gl/galaxy.ts`. The gas of a galaxy is a thin sheet, but we took 44 even steps through a box much thicker than that, so most of them met nothing. Now 12 to 22 steps crowd where the gas is. Measured in software drawing on Andromeda: a third of the time or less, the same grain in a single picture, and a mean within 0.1% of the sum with 200 steps. The old steps were off by up to 5% on other galaxies, because each sample counted for the stretch before it and not for its own.

**Check yourself.** Why must a sample in a crowded stretch count for less than one in a sparse stretch?

<details><summary>Answer</summary>
Because crowded samples stand for short stretches. If all counted the same, the crowded part would be counted too often and the sum would come out too high there.
</details>

### Why a heavier hole has a cooler disc

**In one line.** A bigger black hole eats more, but its disc has far more room, so each patch of gas gives off less heat and is cooler.

**Picture it.** Two campfires: one with ten times the wood, spread over a hundred times the ground. The big one gives more light in all, and is cooler to stand in. As a formula: what falls in grows with the weight M, the area of the disc with M squared, so the heat per area goes as 1/M. Glowing things give off heat as the fourth power of their temperature, so the temperature goes as M to the power of minus a quarter.

**Here.** `discKelvin` in `web/src/lib/space/models/recipe.ts`, with the law worked out from the start in `models.test.ts`. A hole of 100 million Suns has gas of about 73,000 kelvins at its hottest ring and a blue disc. One of 66 billion has 14,000 and a white one. How fast a hole eats is a guess: we take 5% of the most it could.

**Check yourself.** One hole weighs 10,000 times as much as another, and both eat the same share of what they could. How do the temperatures of their discs compare?

<details><summary>Answer</summary>
The fourth root of 10,000 is 10, so the disc of the heavy one is 10 times cooler.
</details>

### A world from dice

**In one line.** A place made of random numbers that come out the same each time, because the only thing they depend on is the place itself. Nothing is stored.

**Picture it.** A dice that knows its table. Throw it on the third table from the left and it shows a five, today and next year. Then you need no list of what every table shows: you walk up to one and throw.

**Here.** `models/invented.ts`. Space in another galaxy is cut into cubes. The numbers of a cube go into `dice`, and out come four numbers: three for where in the cube the star stands, one for whether there is a star at all. The graphics card does this for 13,824 cubes of each size in every picture, and the page does it again for the few cubes that lie under the pointer. Both get the same star, so what is drawn can be picked, although no list of it exists. It works because the dice use whole numbers only, which the card and the page add and multiply alike. With fractions the two would differ in the last digit, and a star would be here for one and gone for the other.

**Check yourself.** Why does the size of the cube go into the dice too, and not only its place?

<details><summary>Answer</summary>
Cube number (3, 1, 2) exists in every size. Without the size the big cubes and the small ones would all throw the same, and their stars would stand in the same pattern, once large and once small.
</details>

### Two widths tell a whole cluster

**In one line.** If you know the law, two measured lengths are enough to place every star of a cluster.

**Picture it.** Honey poured on a plate: say how high the middle is and how far half of it reaches, and you can guess where it ends. King's law for the light at distance R is (1/√(1 + (R/c)²) − 1/√(1 + (e/c)²))², with the core c and the edge e. We know c and the half-light width, and look for the e that makes both true.

**Here.** `web/src/lib/space/models/king.ts`. The edge has no formula, so we halve the range fifty times (bisection). That is safe because a wider edge always moves the half-light width outwards.

**Check yourself.** Messier 15 and NGC 288 have cores of 0.2 and 11.4 light years. Why can Plummer's law not tell them apart?

<details><summary>Answer</summary>
It has a single length. Its core is always about two thirds of its half-light width, so all clusters are one picture at different sizes.
</details>

### Depth from a flat photograph

**In one line.** One photograph cannot say how deep a cloud is, so we choose a depth and make sure that the view from the Earth stays the photograph.

**Picture it.** Sew two sheets of the cloud's outline together and blow air in: thick in the middle, thin at the rim. That is Poisson's equation, the same that gives a soap film its bulge. Then share the light of each pixel out along its line of sight. However it is shared, the sum along the line is the pixel again.

**Here.** `web/src/lib/space/models/worn.ts` (the cushion) and `gl/worn.ts` (the light along the line).

**Check yourself.** Why does the card call the side view a guess, though all its colours were measured?

<details><summary>Answer</summary>
The colours were measured along whole lines of sight. Where on its line each bit of light sits was not, and that is all the side view shows.
</details>

### Counting stars is measuring time

**In one line.** Of stars born together, a stage of life that lasts twice as long shows twice as many stars.

**Picture it.** Photograph a school at noon. If lunch takes 40 minutes and play takes 20, about twice as many children are eating as playing. Nobody had to follow a single child.

**Here.** `web/src/lib/space/models/helium.ts`. In old clusters there are about 1.5 stars that burn helium in their heart for each brighter giant. So that stage lasts 1.5 times as long as the time a giant spends above that brightness, and that is how long we make it.

**Check yourself.** A cluster has 300 such stars and 200 giants brighter than they are. Suppose a giant spends 65 million years up there. How long does the helium last?

<details><summary>Answer</summary>
300 / 200 = 1.5 times as long, so about 98 million years. Models of such stars say about 100 million.
</details>

### Looking inside without cutting: Abel's inversion

**In one line.** If a thing is round, one photograph of its shine tells how bright every layer inside it is.

**Picture it.** Hold a glass onion to the light. A line of sight that just grazes it passes through the outermost skin only, so what you see there is that skin. A little further in the line crosses the outer skin, which you know now, and one more. Take away what you know, and the rest is the new skin. Go on to the middle.

**Here.** `web/src/lib/space/models/turned.ts`, for the Butterfly Nebula and 26 others. A bright rim comes out as a hollow wall, and nobody had to say that the cloud is hollow.

**Why it is safe.** Real clouds are only nearly round, so the answer is wrong in places. We add the skins up again along each line and divide by that sum. From the Earth's side the picture is therefore the photograph, whatever the skins are.

**Check yourself.** Why does an error at the rim matter more than one near the middle?

<details><summary>Answer</summary>
Each line further in crosses the outer skins too, and takes away what we believed about them. So an error at the rim is carried into every skin inside it. That is why the skins are averaged with their neighbours at the end.
</details>

### Adding up light instead of drawing points: compute shaders

**In one line.** For a star smaller than a pixel, all the picture needs is one sum: this pixel gets that much more light.

**Picture it.** A room full of people drop coins into a wall of money boxes, one box for each pixel. Nobody waits for the others, except when two reach for the same slot at the same moment: then one goes after the other, and no coin is lost. On a graphics card that is an "atomic add".

**Here.** `web/src/lib/space/millions.ts` makes up to 48 million stars and draws them both ways: as ordinary points, which go the long road made for triangles, and as sums. The measuring page (`#measure`) runs it and says how long each took.

**The catch.** These boxes take whole coins only. So light is counted in 4,096ths, and a star that is worth half a coin puts in one or none, by a throw of dice that comes out the same in every picture. A million faint stars then keep their light together, and none of them twinkles. The other way has a catch too: ordinary points are added in small decimal numbers, and to a bright pixel a faint star adds nothing at all. With 17 million stars that lost up to 8% of the light.

**Check yourself.** Why do we time thirty pictures together, and not one?

<details><summary>Answer</summary>
The page only hands the work over and goes on. The card does it later. Only when it reports that everything handed over is done do we know the time, and with thirty the little waits at the start and the end count for less.
</details>

### When is a picture done? Fences

**In one line.** Handing work to the graphics card and the work being done are two moments, and a fence tells you the second.

**Picture it.** A kitchen takes orders on slips. The waiter puts a slip on the hook in a second, and believes the kitchen is quick. Ten slips later the guests wait for an hour. So the waiter puts a red slip after each order, and looks whether it is still on the hook before taking the next one.

**Here.** `web/src/lib/space/gl/queue.ts`. Until December 2026 browsers held the page up when the hook was full, so nobody noticed. Chrome 160 does not do that on a computer without a graphics card: our page answered nothing for seven seconds, and the rule that draws fewer pixels on slow machines never woke, because it saw 60 pictures a second handed over.

**The catch.** On a quick card the red slip is gone long before the next order, but the news takes a few refreshes to arrive. Whoever waits for the news each time halves the speed for nothing. So several pictures may be under way as long as the oldest is young.

**Check yourself.** A picture was under way for 48 ms, on a card that needs 14 for each. How can that be?

<details><summary>Answer</summary>
It waited behind two others. Its own cost begins when the one before it was done. That is why the queue remembers that moment.
</details>

### Still to add, as we reach them

- API Gateway: the front door with an address
- Container images and ECR: a box holding your code and everything it needs
- CloudWatch: logs, metrics and alarms
- Billing alarms and budgets
- Terraform: a written description of what should exist
- SQS and batch work (Tool 2)
- SageMaker: training, endpoints, pipelines, model registry (for the exam; Tool 4)
- Period search and phase folding (Tool 2)
- k-d trees, hashing and heaps (Tool 3); two heaps are the alternative to C2's sorted
  window, see its walkthrough

---

## Still fuzzy

Questions that are not answered yet. Move each one into an entry when it is.

- (add yours here)

## Review log

| Date | Reviewed | What was shaky |
| --- | --- | --- |
| 2026-12-12 | File created with 12 entries | Nothing reviewed yet |
| 2026-12-14 | Entry added: "Binary search and a sorted window" (with CORE C2) | Not yet reviewed |
| 2026-12-14 | Entries added with F2: "One draw call for thousands of stars", "Level of detail: dust near the centre", "A scale bar and a ladder that agree with the camera", "Placing labels so none overlap", "Losing the graphics context" | Not yet reviewed |
| 2026-12-14 | Entries added with F1: "Parallax, and how sure a distance is", "Galactic longitude, and the Around us map", "Columns of typed arrays, not a list of objects", "Check input at the boundary" | Not yet reviewed |
| 2026-12-16 | Entries added with CORE C3: "Removing drift: divide by a rolling median", "The window decides what is drift", "Never across a gap" | Not yet reviewed |
| 2026-12-25 | Entries added with CORE C12: "Random numbers that follow a law", "Adding light along a line of sight", "Why a black hole shows its far side" | Not yet reviewed |
| 2026-12-25 | Entries added with the guide: "Why the stars rise four minutes earlier each day", "Magnitudes, and why a big galaxy is hard to see" | Not yet reviewed |
| 2026-12-26 | Entries added with the renderer: "Keeping the last picture", "Loading only the stars you could see", "Leave out what nobody would see", "Empty, or not looked at" | Not yet reviewed |
| 2026-12-25 | Entries added with CORE C13: "Forward modelling: guess, work out, compare", "Try, and wait longer after each failure" | Not yet reviewed |
| 2026-12-26 | Entries added with CORE C14: "A tree of balls", "A little in each picture, the mouse first" | Not yet reviewed |
| 2026-12-26 | Entry added with the galaxies: "Few samples, and still the right answer" | Not yet reviewed |
| 2026-12-26 | Entry added with the discs of quasars: "Why a heavier hole has a cooler disc" | Not yet reviewed |
| 2026-12-26 | Entry added with the stars of other galaxies: "A world from dice" | Not yet reviewed |

## Entry template

```markdown
### Name of the concept

**In one line.** The idea with no jargon.

**Picture it.** An everyday comparison, plus the formula if there is one.

**Here.** Where it shows up in star-search.

**Exam area.** (AWS entries only.)

**Check yourself.** One question you should be able to answer from memory.

<details><summary>Answer</summary>
The answer.
</details>
```
