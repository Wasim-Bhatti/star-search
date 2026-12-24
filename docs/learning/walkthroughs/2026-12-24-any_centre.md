# Walkthrough: any centre

CORE, written 2026-12-24 by an agent, **not yet reviewed by Wasim**.
Code: `web/src/lib/space/frame.ts` (about 50 lines without comments).
Tests: `web/src/lib/space/space.test.ts`, "places". The outside answers in `truth.json` come from Astropy, through `src/starsearch/truth/space.py`.

## What it does

The flat map can only be drawn from the Sun, because it keeps a direction and a distance. This file turns those into a point in space. Once every star is a point, "the view from Vega" is one subtraction.

## Read the code in this order

1. `place`: longitude, latitude and distance to x, y, z.
2. `minus`, then `seenFrom`: the way back, from any eye.
3. `magnitudeAt`: the change in brightness with distance.
4. `directionError`: what our own errors do to somebody else's sky.

## The idea in plain words

Stand in a field and point at a tree 100 steps away. "North-east, 100 steps" is only true from where you stand. "70 steps east and 70 north of the gate" is true for everybody. The first is a catalogue and the second is a map.

## The mathematics

With longitude l, latitude b and distance d:

  x = d cos b cos l,  y = d cos b sin l,  z = d sin b

From an eye at **e**, a star at **s** lies along **s** − **e**. Its distance is the length of that vector, and its angles come from `atan2`. We use `atan2(z, √(x² + y²))` for the latitude and not `asin(z / d)`. Near a pole the sine is flat (sin 89.9° and sin 90° agree in the first five digits), so going backwards from it throws digits away.

Light spreads over a sphere, so brightness falls as 1/d². A magnitude is −2.5 log₁₀ of brightness, and −2.5 log₁₀(1/d²) = 5 log₁₀ d. Moving from d to e adds 5 log₁₀(e/d).

## A worked example on paper

Alpha Centauri is at l = 315.7°, b = −0.7°, 4.34 light years. From there the Sun is exactly the other way: l = 135.7°, b = +0.7°. That is near Cassiopeia.

How bright? The Sun has magnitude 4.83 at 32.6 light years. So 4.83 + 5 log₁₀(4.34 / 32.6) = 4.83 − 4.38 = **0.45**. It would be one of the ten or so brightest stars in that sky.

## The part most people miss

A distance from the Sun can be wrong, and from the Sun you cannot tell: the star only slides along your line of sight. Somebody off to the side sees that slide as a *wrong direction*. Take a star at 200 light years, give or take 20, and an eye 100 light years to the side of it. The slide is 20 across a distance of 100, so the star may be atan(20/100) = 11° from where we draw it.

So the sky from another star is less certain than ours, and least certain for the far stars. `directionError` works this out. The page does not show it yet: it should be part of the Science view.

## Check yourself

1. Which stars would look *identical* from Alpha Centauri and from here? (Those very far away, and the two on the line through both.)
2. Why must the page subtract the eye in 64-bit numbers before it hands anything to the graphics card? (A planet beside a star 1,000 light years off is 0.00001 light years from it: digit eight. The card has seven.)
3. Swap `atan2` for `asin` in `seenFrom`. Which test fails, and for which star?
