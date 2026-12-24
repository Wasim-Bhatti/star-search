# The 3D view (`/space`)

What it does, how it decides, and what is not there yet. Built 2026-12-24.

## In one paragraph

One camera that always circles something: a planet, a star, a galaxy or the whole. Everything stands at its measured place in space. Zooming runs from a planet's surface to the oldest light, seventeen powers of ten, with no loading screen and no switch between modes. Any star or world can be the place you stand, and one press ("Home") brings you back to the Earth.

## Rules

1. **Places are measured.** A star whose distance nobody knows is not in the 3D view. It is on the flat map's outer ring.
2. **One law for brightness.** Light falls with the square of distance, and the exposure is set for how far away the thing you look at is. Layers are not switched on by hand, with three exceptions written down in `engine.ts`: Gaia's picture of the sky gives way to the model of the Milky Way, named galaxies give way to the survey points, and hot stars fade before our choice of them can look like a burst round the Sun.
3. **Every card ends with what is measured and what is drawn.** A test holds this.
4. **Fixed sentences are listed as claims** (`docs/quality/claims.json`). Sentences that can be counted are tested as numbers (`shipped.test.ts`).
5. **An impression looks like one.** Planets of other stars say "Artist's impression" on their card.

## What is real, layer by layer

| Layer | Measured | Drawn by us |
|---|---|---|
| Stars | place, brightness, colour, width | the pattern on the surface; the faint outer gas |
| Worlds of the Solar System | place today, size, tilt, spin, side in daylight, surface (photographs) | parts nobody has photographed (plain colour); the haze of Venus, Titan, Uranus and Neptune |
| Planets of other stars | size, distance from their star | the face, the tilt of the orbit, where on it they are today |
| Sky glow near the Sun | Gaia's colour map | its strength |
| Milky Way from outside | the arms on our side, the bar's size and angle, the disc's thickness | the far side, the clouds |
| Named galaxies (29,000) | place, size, tilt, type | the arms, the colours, which edge is nearer |
| Cosmic web (half a million) and quasars (160,000) | place, from the redshift with our own motion taken out | nothing |
| The oldest light | Planck's map | its colours |

## Steering

Drag or arrow keys turn, wheel, pinch, plus and minus zoom, a click or tap goes to what is under it. "Reduce motion" on the device turns flights into jumps and stops the stars boiling. What you look at is in the address after `#`.

## Data

`python -m starsearch.mapdata.space` (5.5 MB) and `python -m starsearch.mapdata.pictures` (6 MB, fetched one at a time when you come near). See their docstrings and [`../../data/MAP_DATA.md`](../../data/MAP_DATA.md).

## Not built yet

- How sure a direction is when seen from elsewhere, in the Science view.
- A clock: stars moving over 100,000 years, planets over a year, pulsating stars at their real beat.
- Pairs of stars circling. Saturn's flattening. Today's place for the other moons.
- The black hole at the centre, close up. Spacecraft (NASA's own models, made light in Blender).
- Measuring between two things. Filters from the flat map in 3D.
