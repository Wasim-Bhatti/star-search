# Planets of far stars

Fetched 2026-12-26. Built by `python -m starsearch.mapdata.systems --cache DIR` into `web/public/data/space/systems.json` (2,169 planets of 1,579 stars, 596 kB). Run it after the star tiles, because it looks up each star there.

The map's own list (`data/map/planets.json`) has the 683 planets of 441 stars near us. This file has those farther out: 123 to 8,746 light years.

## Where each thing comes from

| What | From |
|---|---|
| Which planets, their width, distance from the star and light received | [Berger and others 2020](https://doi.org/10.3847/1538-3881/aba18a), VizieR J/AJ/160/108, for the Kepler telescope. Only rows it calls CONFIRMED: its 1,878 candidates stay out |
| 231 giants, weighed as well as measured | [Bonomo and others 2017](https://doi.org/10.1051/0004-6361/201629882), VizieR J/A+A/602/A107 |
| Weight, width and heat of Kepler's stars | Berger and others 2020, VizieR J/AJ/159/280 |
| Names ("Kepler-10 b") and length of the year | Rowe and others 2014, VizieR J/ApJ/784/45; Morton and others 2016, VizieR J/ApJ/822/86; more names from Weiss and others 2018, VizieR J/AJ/155/48 |
| 32 usual names that none of these has, such as Kepler-22 b and Kepler-186 f | Looked up one by one: the star's number or the planet's year had to agree with Wikipedia's article, or the star with Marcy and others 2014, VizieR J/ApJS/210/20 |
| Distance, brightness and place of the star | Gaia's third release, VizieR I/355 |

Every star and planet has `from`: which entries of `sources` it rests on. The first is the paper of the size.

## Worked out by us, not measured

- **`warmK`**: how warm a dark ball without air would be there. Real planets have clouds and air, and can be hundreds of degrees off. Venus is 500 degrees warmer than this would say.
- **`M`**: the star's true brightness, from Gaia's brightness, colour and distance, as in [star-tiles.md](star-tiles.md).

## Left empty

- A width known worse than 30%, and a weight nobody measured (most of Kepler's planets were never weighed).
- `year`, the year of the paper that confirmed a planet, where our papers do not say: for Bonomo's giants, and for those known before the two big papers of 2014 and 2016.
- `name`: 20 planets keep the telescope's own number, such as KOI-367.01, because we could not confirm their usual name.

## Left out

- **"Planets" that turned out to be something else.** The lists of 2016 to 2020 still have them. NASA's page of [targets excluded from its archive](https://exoplanetarchive.ipac.caltech.edu/docs/removed_targets.html) names those that later papers refuted, and two it doubts. Kepler-747 b is out too, because [Niraula and others 2022](https://arxiv.org/abs/2203.07312) call it a small star. We noticed this because Kepler-854 b came out ten times as wide as Jupiter.
- **Stars without a sure distance**: Gaia must know it to better than a tenth. 35 planets fell to this or had no star.
- **Stars of our own list**, which have their planets already: one, HD 189733.
- **A planet that both lists have** appears once, with the weighed numbers of Bonomo.
- **A star whose distance in Gaia and in the paper differ by a fifth** would be the wrong star. There was none.

## Checked

The length of a planet's year and its distance from the star come from different papers. Kepler's third law ties them together. Of 2,106 planets, 2,102 kept to it within 1%. In the other four, the papers mean years of another length (one is half or a third of the other), so their year is left empty.

## What is still missing

Planets found since 2018 by TESS and from the ground, most planets found by a star's wobble, and those seen as a point of light: together some 3,000. NASA's Exoplanet Archive has them all, but this workspace may not open that site yet. `systems.py` reads each paper into the same plain rows, so that list needs one more reading function.

## Terms

VizieR: free for scientific use, cite the authors. Gaia: CC BY-NC 3.0 IGO.
