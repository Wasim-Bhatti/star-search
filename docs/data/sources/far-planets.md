# Planets of far stars

Fetched 2026-12-26. 5,567 confirmed planets of 4,222 stars, in `web/public/data/space/systems.json` (1.7 MB, 330 kB as it is sent). Built in two steps, after the star tiles, because both look up each star there:

1. `python -m starsearch.mapdata.systems --cache DIR` reads a few large papers whose sizes all rest on Gaia's distances: 2,169 planets.
2. `python -m starsearch.mapdata.nasaplanets --cache DIR` adds every other planet of [NASA's Exoplanet Archive](nasa-exoplanet-archive.md), one paper per planet.

The map's own list (`data/map/planets.json`) has the 683 planets of 441 stars near us. This file has those farther out: 90 to 27,200 light years.

## What NASA's list adds and decides

- **3,398 planets that the first step lacks**, 1,663 papers in all, each planet with its own.
- **The year of every planet's discovery**, also for those of the first step.
- **Names, where the first step has only a number.** Where it has a name, that stays, because the archive says KOI-351 where people say Kepler-90. A star with only a survey's number takes the name of its planets if one has a better one. Three usual names were put in by hand: Kepler-13, Kepler-70 and YSES 1.
- **Whether it is a planet.** What the archive no longer lists would go. On 26 December that was none.
- **Gaps of the first step**, mostly weights. Where the first step has a number, that number stays.

Marks on a row, there only when true:

| Mark | Means |
|---|---|
| `atLeast` | `massEarth` is the least it can weigh. From a star's wobble alone one learns no more (503 planets) |
| `doubt` | The archive says that a published paper questions this planet (33) |
| `warmSeen` | `warmK` was seen in the planet's own glow, not worked out (41) |
| `lyOff` (star) | The distance may be off by this many percent. Given where it is over 10 (197 stars) |
| `guess` (star) | Nobody has seen this star, only weighed it: `M` or `heat` is the usual one for its weight, read off the archive's other stars (180 stars, most found by the bending of light) |
| `dead` (star) | `pulsar` (2) or `white dwarf` (1, UCAC4 328-061594). Nobody has seen the pulsars shine: their `M` and `heat` are what a ball of 12 km at a guessed 100,000 K would have. The white dwarf's heat and width are from [Gentile Fusillo and others 2021](https://doi.org/10.1093/mnras/stab2672). Other white dwarfs with planets have measured numbers and no mark |

**Left empty:** numbers that the archive filled in by a rule. It says so itself ("Calculated Value", "M-R relationship"), for about half of all weights and a quarter of all widths. In our near list, `data/map/planets.json`, such numbers stay but are marked (`radius_by_rule`, `mass_by_rule`, `mass_at_least`): 517 of its 683 widths are of this kind.

**A limit is no weight.** For 229 planets the archive's weight is only an upper limit, "not heavier than", and only the column `pl_bmasselim` says so. Until 27 December 2026 we showed those as weights: HD 7924 b had 2,058 Earths and truly has about 8. `python -m starsearch.mapdata.planetlimits` now runs last. It takes the newest paper that measured the weight to better than half of itself, and otherwise leaves the weight empty: 42 were replaced and 185 emptied, in this file and the near list together.

**Too heavy to be true.** 16 more weights, nearly all from a study of planets that tug at each other (Hadden and Lithwick 2014), would make a planet over 2.5 times as heavy as a ball of iron of its width: Kepler-203 c would be 2.4 times as wide as the Earth and 750 times as heavy. They have no weight in our file any more. A ball of iron as heavy as the Earth is 0.79 Earths wide ([Fortney and others 2007](https://arxiv.org/abs/astro-ph/0612671), equation 8), and heavier ones we let grow like rock (power 1/3.7). The factor of 2.5 is ours.

**At most this wide** (`atMost`): K2-22 b, Kepler-1520 b and PSR J1719-1438 b. See [planet-faces.md](planet-faces.md).

**Left out:** 233 planets whose star has no distance good to 30%, or no stated error, or no known light; and two round a star of our own list, under a name that list does not have.

## Where each thing of the first step comes from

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

- A width known worse than 30%, a width of an orbit that breaks Kepler's third law, and a weight nobody measured (most of Kepler's planets were never weighed).

## Left out

- **"Planets" that turned out to be something else.** The lists of 2016 to 2020 still have them. NASA's page of [targets excluded from its archive](https://exoplanetarchive.ipac.caltech.edu/docs/removed_targets.html) names those that later papers refuted, and two it doubts. Kepler-747 b is out too, because [Niraula and others 2022](https://arxiv.org/abs/2203.07312) call it a small star. We noticed this because Kepler-854 b came out ten times as wide as Jupiter.
- **Stars without a sure distance**: Gaia must know it to better than a tenth (30% in the second step). 35 planets fell to this or had no star.
- **Stars of our own list**, which have their planets already: one, HD 189733.
- **A planet that both lists have** appears once, with the weighed numbers of Bonomo.
- **A star whose distance in Gaia and in the paper differ by a fifth** would be the wrong star. There was none.

## Checked

The length of a planet's year and its distance from the star come from different papers. Kepler's third law ties them together. Of 2,106 planets, 2,102 kept to it within 1%. In the other four, the papers mean years of another length (one is half or a third of the other), so their year is left empty.

## Terms

NASA asks for the sentence that is in `credits`: "This research has made use of the NASA Exoplanet Archive, ...". VizieR: free for scientific use, cite the authors. Gaia: CC BY-NC 3.0 IGO.
