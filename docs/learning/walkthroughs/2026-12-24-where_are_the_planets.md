# Walkthrough: where are the planets?

CORE, written 2026-12-24 by an agent, **not yet reviewed by Wasim**.
Code: `web/src/lib/space/planets.ts` (about 70 lines without comments, 10 of them a table).
Tests: `web/src/lib/space/space.test.ts`, "the planets", against Astropy on five days from 1850 to 2049.

## What it does

Give it a planet and a day, and it returns where the planet is in space.

## Read the code in this order

1. `ELEMENTS`: six numbers for each planet and how each drifts.
2. `elementsOn`: the six on a given day.
3. `eccentricAnomaly`: Kepler's equation.
4. `pointOn`: from a place on the ellipse to a place in space.
5. `toGalaxy`: one fixed turn into the page's axes.

## The idea in plain words

An orbit is a slightly squashed circle with the Sun a little off its middle. A planet hurries when it is near the Sun and dawdles when it is far. If you know the shape, the tilt and *when* it was last nearest, you can work out where it is. The one hard step is turning "a fifth of its year has passed" into "it has gone this far round", because of the hurrying.

## The mathematics

Kepler found that the line from the Sun to the planet sweeps equal areas in equal times. Written with the angle E measured from the ellipse's *middle*, that is

  M = E − e sin E

M grows evenly with time; E says where the planet is. We know M and want E. No finite combination of ordinary functions gives it, so we use **Newton's method**. To solve f(E) = 0, take a guess, and move to where the tangent crosses zero:

  E ← E − f(E) / f′(E),  with f(E) = E − e sin E − M and f′(E) = 1 − e cos E

Each round roughly doubles the number of right digits. This is the same idea as gradient descent, which follows the slope with a step size you pick. Newton's method works out the step from the slope itself, which is why it needs three rounds and not three hundred.

## A worked example on paper

Mercury, e = 0.2056, a quarter of a year after its closest point: M = 90° = 1.5708.
Start: E = M + e sin M = 1.7764.
f = 1.7764 − 0.2056 × sin(1.7764) − 1.5708 = 1.7764 − 0.2013 − 1.5708 = 0.0043.
f′ = 1 − 0.2056 × cos(1.7764) = 1 + 0.0420 = 1.0420.
E = 1.7764 − 0.0043 / 1.0420 = **1.7723**, or 101.5°. Another round changes the sixth digit.

So a quarter of the time has taken Mercury *more* than a quarter of the way round. An even circle would miss it by over 20° by the time you measure from the Sun.

## What went wrong while writing it

The table that turns ecliptic axes into galactic ones was first typed from memory, with three signs wrong. Every planet's distance from the Sun was still right, and every orbit still looked like an orbit. Only comparing with Astropy showed it. A picture that looks right proves nothing: this is the reason `truth.json` exists.

## Check yourself

1. Why does the file refuse the year 2060? (The drifts are straight lines fitted to 1800 to 2050. Outside, they may be wrong and nothing would tell you.)
2. For which e could Newton's method go astray from our starting guess? (Near 1, for a comet, close to its nearest point. The test goes up to 0.97.)
3. "Earth" in the table is not the Earth. What is it, and how far off is that? (The balance point of Earth and Moon, up to 4,700 km from the Earth's middle.)
