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

---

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
