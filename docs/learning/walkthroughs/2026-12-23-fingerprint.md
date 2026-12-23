# Walkthrough C5 and C6: a fingerprint for a star's light, and the ten nearest

CORE changes C5 and C6, written 2026-12-23 by an agent, **not yet reviewed by Wasim**. Read C4's
walkthrough first: this starts from its period.
Code: `src/starsearch/algorithms/fingerprint.py`: `wave`, `fingerprint` (C5), `same_footing`, `nearest` (C6).
Tests: `tests/test_fingerprint.py`, with the slow references `reference_harmonics` and `reference_nearest`.

## What changed and why

"Find stars like this" needs a meaning for "like". Here it is: the same kind of repeat. Each star that
repeats becomes six numbers, and the ten stars whose numbers are nearest are its matches.

| Number | Says |
| --- | --- |
| log₁₀ of the period | how long |
| log₁₀ of the amplitude | how strong |
| second wave, across and up | the shape, first part |
| third wave, across and up | the shape, second part |

## Read the code in this order

1. The docstring, "What to understand".
2. `wave`: one number for one wave (a complex number: a size and an angle).
3. `fingerprint`: three waves, then the turning back, then the division.
4. `test_when_we_started_looking_does_not_matter`: the property the turning back buys.
5. `same_footing`: why the six can be compared at all.
6. `nearest`: every star against every other, a block at a time.

## The idea in plain words

A note on a violin and the same note on a flute have the same pitch and can be equally loud. What
differs is the overtones. A star is the same: period is pitch, amplitude is loudness, and the second and
third waves are the overtones. A smooth pulsator has almost none. A pair with sharp eclipses has many.

## The mathematics

The k-th wave of a curve with period P is

  w_k = (2/n) Σⱼ (yⱼ − ȳ) · e^(2πi k tⱼ / P).

**Why starting later does not matter.** Shift the clock by τ and every w_k is multiplied by
e^(2πi k τ / P): the first wave turns by an angle θ, the second by 2θ, the third by 3θ. Let u be the
first wave's direction turned backwards, u = w̄₁ / |w₁|. It turns by −θ. So w₂u² turns by 2θ − 2θ = 0
and w₃u³ by 3θ − 3θ = 0. Neither depends on τ.

**Why divide by the size of all three.** s = √(|w₁|² + |w₂|² + |w₃|²) is never near zero for a star that
varies. |w₁| can be: in a pair with nearly equal eclipses almost everything is in the second wave.

**Distance.** Divide each column by the width of its middle half, then d(a, b) = √Σᵢ (aᵢ − bᵢ)².

## A worked example on paper

Four stars and one number each: 0, 1, −1, 5. The nearest two to the first are the second and the third,
both at distance 1. They tie, and the one listed first wins, so the answer is the same on every run.

A twin at distance 0 is a match. The star itself, also at distance 0, is not: its own distance is set to
infinity before sorting.

## What it costs

n stars, d numbers: O(n²(d + log n)) time. For n = 4,926 that is 24 million distances, a few seconds.
Memory would be n² numbers for all at once (190 MB), so `step` stars are done at a time, and
`test_nearest_agrees_with_the_slow_way_for_any_size_of_step` proves the step changes nothing.

## How well it does (2026-12-23)

774 stars with a fingerprint have a known type, in eight families. For each, how many of its ten
nearest among them are of its own family?

| | Share |
| --- | --- |
| By chance | 15% |
| Period and amplitude only | 40% |
| All six numbers | **43%** |

By family: Delta Scuti 71% (chance 21%), eclipsing pairs 59% (16%), magnetic stars 44% (22%), Gamma
Doradus 35% (5%), hot slow pulsators 23% (10%), Beta Cephei 20% (7%), stretched pairs 18% (9%), spotted
stars 14% (9%).

**Read it honestly.** Shape adds only a little to period and size. A stretched pair, a spotted star and a
magnetic star can all make the same plain wave at the same period, so no fingerprint of the light alone
can part them; colour or true brightness could, and that is the first thing to try next. Halving the
weight of the shape numbers raised 43% to 44%. That was left alone: a gain that small, chosen on the same
stars it is measured on, is as likely luck as truth.

## One trap outside this file

TESS sees about 21 arcseconds a pixel, so two close stars share their light and match perfectly. The
pipeline (`mapdata/light.py`) leaves out matches within two arcminutes.

## Questions

The five under "Check yourself" in the module. Then: what would you add as a seventh number, and how
would you show that it helps?
