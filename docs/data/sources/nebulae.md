# Clouds between the stars

Read and fetched 2026-12-25, from VizieR's Harvard mirror. Built by `python -m starsearch.mapdata.nebulae` into `web/public/data/space/nebulae.json` (1,047 clouds, 31 kB when sent).

## What is in it

| Kind | How many | Distance from | Size from |
|---|---|---|---|
| Gas made to glow by hot young stars (`hii`) | 411 | [Shen and others 2025](https://arxiv.org/abs/2503.01551), J/A+A/696/A67: Gaia parallaxes of each cloud's own stars. Six of the famous ones: Zucker and others 2020, J/A+A/633/A51, or [Mendez-Delgado and others 2022](https://arxiv.org/abs/2112.12600) | The famous ones on photographs: Sharpless 1959, VII/20, and Rodgers and others 1960, VII/216. The rest in the infrared: Anderson and others 2014, J/ApJS/212/1 |
| What exploded stars left behind (`remnant`) | 131 | [Ranasinghe and Leahy 2022](https://arxiv.org/abs/2209.04570), J/ApJ/940/63. The Crab: [Lin and others 2023](https://arxiv.org/abs/2306.01617) | Green 2025, VII/297 |
| Shells of dying stars (`planetary`) | 505 | Chornay and Walton 2021, J/A+A/656/A110: Gaia's parallax of the star in the middle | the HASH database, in the same table |

Every number in the file names its source by its place in the list `sources`. What nobody measured is null.

## Rules

- **No good distance, no place.** A cloud whose distance may be wrong by more than 30% is left out, and so is one with "nearer than" or "2 to 5" for a distance. That leaves out 84 of the 215 remnants and most of the 2,117 dying stars.
- **Two distances for one remnant:** the one with the smaller error.
- **A famous cloud is one thing.** The lists count its bright parts one by one. A part inside its outline, at a distance within a quarter of its own, is dropped.
- **The order is fixed.** The page's links count on it. New famous ones go at the end of their table in `nebulae.py`.

## How sure

| Check | Ours | Somebody else's |
|---|---|---|
| Orion Nebula | 1,272 light years | 1,266 (radio parallaxes, [Kounkel and others 2017](https://arxiv.org/abs/1609.04041)) |
| Crab Nebula | 6,197 | 6,500, give or take 1,600 (Kaplan and others 2008) |
| Crab Nebula, width | 12.6 light years | 11 to 13 ([Wikipedia](https://en.wikipedia.org/wiki/Crab_Nebula)) |
| Cassiopeia A | 10,860 | about 11,000 ([Wikipedia](https://en.wikipedia.org/wiki/Cassiopeia_A)) |
| Helix Nebula | 649 | 655, give or take 13 (Gaia's second release) |

`tests/test_nebulae.py` holds the file to these.

## Limits

- Distances of far remnants mostly come from how fast gas moves round the Galaxy. Their errors are the authors' own.
- The size on a photograph is where the light faded into the sky for the eye in 1959. The size in the infrared is often smaller.
- The Bubble Nebula's size is that of the whole cloud it lies in, Sharpless 162. The bubble itself is about a tenth of that.
- NGC 7027 comes out at 1,751 light years, with an error of 20%. Other methods put it nearly twice as far.
- Ages: only where somebody saw the explosion, and for Cassiopeia A and the Veil Nebula, where the age was worked out from its motion.
- 3C 58 has no age. Green's list still ties it to the explosion seen in the year 1181, but [Ritter and others 2021](https://arxiv.org/abs/2105.12384) call that link doubtful and give the year to another cloud, Pa 30.
- A star's temperature is the usual one for its type, not measured for that star.

## Terms

VizieR's tables are free for scientific use with a citation. Gaia's part is non-commercial, like the rest of the site.
