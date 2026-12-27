# The stars round the Milky Way's black hole

Read and fetched 2026-12-27. Built by `python -m starsearch.mapdata.heart` into `web/public/data/space/heart.json` (39 stars, 7 kB). They are drawn on the way to the black hole, from about 30 light years on.

Two teams have watched these stars since the 1990s. The stars go round something that gives almost no light and weighs about 4 million Suns.

| Number | From |
|---|---|
| Orbits, kinds and brightness | Gillessen and others 2017, ApJ 837, 30, table 3 (VizieR `J/ApJ/837/30/table3`) |
| Place of the black hole on the sky | Reid and Brunthaler 2004, ApJ 616, 872 |
| Its distance | The one number our map has for it, 26,996 light years |

## Rules

- **Only orbits that close.** S111 flies past and never comes back, so it is left out. 39 of 40 stay.
- **An orbit whose period is off by more than a tenth is drawn faint.** These stars were seen for a small part of one turn.

## How sure

- **S2 stands where telescopes saw it.** The paper's table 5 lists 145 sightings from 1992 to 2016. The middle gap between them and our place for S2 is 0.001 seconds of arc, and 24 km a second for 44 speeds. Nine of the sightings are in `tests/test_heart.py`.
- **S2 passed the hole in 2018 as foretold.** Our orbit gives 120 times the distance from the Earth to the Sun, as the GRAVITY Collaboration measured (2018, A&A 615, L15).
- **All 39 ask for the same weight.** By Kepler's law each orbit gives the weight of our hole to within 6%.
- **The orbits stand still here.** In truth S2's turns by 0.2 degrees each time round.
