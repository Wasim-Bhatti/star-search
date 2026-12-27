# Clouds between the stars

Read and fetched 2026-12-25, from VizieR's Harvard mirror. Built by `python -m starsearch.mapdata.nebulae` into `web/public/data/space/nebulae.json` (1,047 clouds). `python -m starsearch.mapdata.moreclouds` then puts 27 more at its end (2026-12-27), 1,074 in all.

## What is in it

| Kind | How many | Distance from | Size from |
|---|---|---|---|
| Gas made to glow by hot young stars (`hii`) | 411 | [Shen and others 2025](https://arxiv.org/abs/2503.01551), J/A+A/696/A67: Gaia parallaxes of each cloud's own stars. Six of the famous ones: Zucker and others 2020, J/A+A/633/A51, or [Mendez-Delgado and others 2022](https://arxiv.org/abs/2112.12600) | The famous ones on photographs: Sharpless 1959, VII/20, and Rodgers and others 1960, VII/216. The rest in the infrared: Anderson and others 2014, J/ApJS/212/1 |
| What exploded stars left behind (`remnant`) | 131 | [Ranasinghe and Leahy 2022](https://arxiv.org/abs/2209.04570), J/ApJ/940/63. The Crab: [Lin and others 2023](https://arxiv.org/abs/2306.01617) | Green 2025, VII/297 |
| Shells of dying stars (`planetary`) | 505 | Chornay and Walton 2021, J/A+A/656/A110: Gaia's parallax of the star in the middle | the HASH database, in the same table |

## Famous ones that no list has

Dust hides many of the best known sights from Gaia, and a list of glowing gas does not count cold dust. `moreclouds.py` holds 27 of them one by one:

| Distance from | Clouds |
|---|---|
| [Frew and others 2016](https://arxiv.org/abs/1504.01534): how bright a dying star's shell is for its size, and older ways it was tuned with | Butterfly, Red Spider, NGC 2440, Little Ghost, Hubble 5 |
| [Vickers and others 2015](https://arxiv.org/abs/1403.7230): all the light of a dying star, against how much such a star gives | Ant, Red Rectangle, Westbrook |
| Corradi and others 2011: a pattern of light that turns in it | Twin Jet |
| Ueta and others 2006: how fast it grows on the sky. The authors printed a correction in 2012; they gave the same distance again [in 2013](https://arxiv.org/abs/1306.1843) | Egg |
| Choi and others 2012: radio parallax | Calabash |
| [Smith 2006](https://arxiv.org/abs/astro-ph/0602464): its growth on the sky against its speed | Homunculus |
| [Marchenko and others 2010](https://arxiv.org/abs/1011.0785): the same | M1-67 |
| [Göppl and Preibisch 2022](https://arxiv.org/abs/2201.09097): Gaia parallaxes of its stars | Cosmic Cliffs |
| [Vargas Álvarez and others 2013](https://arxiv.org/abs/1302.0863): the light of its hot stars | Westerlund 2 |
| Zucker and others 2020: from where on the dust dims the stars behind it, on the nearest line they looked along | Horsehead, Iris, Messier 78, NGC 1999, Rho Ophiuchi, NGC 1333, Hubble's Variable, Serpens, Celestial Snow Angel, L1527, HH 211 |
| The Eagle Nebula's, in which they stand | Pillars of Creation |

Three new kinds: cold dust (`dust`), a star being born (`birth`) and what a very heavy star has thrown off (`shed`). Widths are Frew's for three; for the others we measured them on the picture they wear, and each card says so. The Boomerang Nebula is left out: papers put it at 1,500 and at 7,800 parsecs.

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
