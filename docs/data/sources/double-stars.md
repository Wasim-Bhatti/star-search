# Double stars that circle

Built on 2026-12-27 by `python -m starsearch.mapdata.doubles` ([doubles.py](../../../src/starsearch/mapdata/doubles.py)). Run it after `mapdata.build` and `mapdata.starheat`. It writes `web/public/data/map/doubles.json` (64 kB) and mends the places of 24 stars in the packed star table. Running it twice gives the same files.

## Why

Nearly half of the stars like the Sun have a partner ([Raghavan and others 2010](https://doi.org/10.1088/0067-0049/190/1/1) count 44%), and our map drew each as a star alone. Three pairs even stood on one spot, because the census of near stars gives some second stars the exact place of the first: Alula Australis (truly 13 to 31 times as far apart as the Earth is from the Sun), Gliese 667 A and B, and LTT 1445. For others the two distances had been measured one by one, and the error in depth was larger than the orbit.

## Source

| Source | What it gives |
|---|---|
| [Sixth Catalog of Orbits of Visual Binary Stars](https://crf.usno.navy.mil/wds-orb6), US Naval Observatory, read 2026-12-27 | The orbit of about 4,000 pairs: how long a round takes, how wide, how stretched and how tilted it is. Each has a grade from 1 (definitive) to 5 (a guess) and names its paper |
| Gaia DR3, sources 5153091836072107136 and 5153091836072107008 | Where LTT 1445 B stands on the sky. How deep is not known |
| [Bond and others 2017](https://doi.org/10.3847/1538-4357/aa6af8), [2015](https://doi.org/10.1088/0004-637X/813/2/106) | Heat and width of the white dwarfs beside Sirius and Procyon |
| [Evans and others 2008](https://doi.org/10.1088/0004-6256/136/3/1137) | What kind of star circles Polaris: type F6 |

The catalogue is a work of the US government. It asks for this line: "This research has made use of the Washington Double Star Catalog maintained at the U.S. Naval Observatory."

## Rules

- Orbits of grades 1 to 3, and 61 Cygni (grade 4), whose round of about 660 years nobody can know better yet.
- One partner for each star, the brightest one with a measured orbit. Alula Australis is five stars, Castor six: the closer ones are left out, and their cards tell of them.
- A size on the sky becomes a size in space with our own distance. Kepler's third law then gives the weight of the pair. Pairs that come out under 0.3 or over 150 Suns are left out, and pairs in which the second star alone would usually weigh more than both. 478 remain, and the middle one weighs 3.2 Suns.
- A second star that is not on our map gets its heat and width from its brightness, by Mamajek's table of ordinary stars. One about as bright as the first gets the first one's heat.

## Two pairs that touch the other list

Mizar and Menkalinan are in the catalogue too, without the brightness of the second star. They are so close (20.5 and 4.0 days) that both stars fill the view, so they are drawn like Spica and Capella, from `KNOWN_PAIRS` in `web/src/lib/space/living.ts`:

- **Menkalinan:** widths, weights, heat, distance, tilt and time of a round from [Southworth and others 2007](https://arxiv.org/abs/astro-ph/0703634).
- **Mizar:** weights, speeds, stretch and time of a round from [Behr and others 2011](https://arxiv.org/abs/1104.1447). The distance (52 Suns' half widths) follows from the speeds and the tilt, and agrees with Kepler's third law. Tilt, widths and heat are from Hummel and others 1998 ([doi](https://doi.org/10.1086/300602)). We could not open that paper: the tilt is as Behr quotes it, the widths and heat as Wikipedia does.

## Checked

`tests/test_doubles.py` asks where our drawn orbits put a pair on the sky and compares that with what people measured: Alula Australis and Gliese 667 in 2025, Rigil Kentaurus in 2000, Sirius in 2025 and Porrima at its closest in 2005 all agree within 3%, or 0.12 seconds of arc.

## Not known

- Which end of an orbit is nearer to us. The mirror image fits what is seen just as well. The catalogue marks the answer for seven orbits only.
- The page shows a round in 14 seconds, starting from today. The strip under the card says so.
- While you are at one star of a pair, the other moves on its orbit from as far away as the two can be
  told apart. The place on the map, where it stands still, is only for a look from elsewhere.
