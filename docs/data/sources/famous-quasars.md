# Famous quasars and blazars

Made 2026-12-26 by `python -m starsearch.mapdata.famousquasars` into `web/public/data/space/famous-quasars.json` (18 KB, 4 seconds, no network). The list itself is written by hand in [`quasarnames.py`](../../../src/starsearch/mapdata/quasarnames.py).

The cubes know a quasar only by its number in a survey. This list gives 29 of them their names, so that a search for "3C 273" can find it.

## How a name is matched

By place and distance, never by name. A point of our cubes is taken for the quasar only if it lies within 25 seconds of arc of the published place and within 5% of the distance that the published redshift gives. All 30 points lie within 12 seconds of arc. Of their distances 27 agree within 1%; the largest difference is 4% (Markarian 231, which is near, so its own motion counts). If a quasar matches no point, or more points than it should, the build stops.

Places and redshifts are those of Milliquas v8 (Flesch 2023, OJAp 6, 49), from NASA's HEASARC. The redshifts were compared with Véron-Cetty and Véron 2010 (VizieR VII/258) where that list has the object.

## The file

`quasars` is a list. Each entry has:

| Field | What it holds |
|---|---|
| `name`, `also` | The name to show, and other names to search by |
| `redshift` | As published. The map's own distance may differ a little |
| `kind` | `quasar` or `blazar` (its jet points nearly at us) |
| `what`, `story`, `source` | A short line, two or three sentences, and a list of links |
| `hole` | The weight of its black hole, or null |
| `listed` | `list`, `number` and `way`, as `find` in `galaxytiles.ts` takes them. One entry; two for the Twin Quasar, whose two pictures are two points of our map |

`hole` has `suns`, `to` (the upper end where the source gives a range, or null), `how`, `source`, and `doubt` with `doubt_source` where a study disagrees (both empty where none was found). `measured` means from how gas near the hole moves and how far out that gas is. `estimated` means by a rule of thumb, from its light, one line of its spectrum or its galaxy. **Show a weight only together with `how`, and with `doubt` where there is one.**

`way` starts with the cube that holds the quasar now. If the cubes are built anew, build this list again: a test compares the two.

## Who is in it

| Name | Kind | Redshift | Weight in Suns |
|---|---|---|---|
| 3C 273 | quasar | 0.158 | 300 million, measured |
| TON 618 | quasar | 2.22 | 66 billion, estimated |
| 3C 48 | quasar | 0.367 |  |
| 3C 279 | blazar | 0.538 | 800 million, estimated |
| 3C 454.3 | blazar | 0.859 |  |
| BL Lacertae | blazar | 0.069 | 400 million to 600 million, estimated, doubted |
| OJ 287 | blazar | 0.306 | 100 million, estimated, doubted |
| Twin Quasar | quasar | 1.416 |  |
| APM 08279+5255 | quasar | 3.911 | 10 billion, measured, doubted |
| TXS 0506+056 | blazar | 0.336 |  |
| J0529-4351 | quasar | 3.962 | 800 million, measured, doubted |
| S5 0014+81 | blazar | 3.387 | 40 billion, estimated, doubted |
| Cloverleaf | quasar | 2.551 |  |
| PG 1115+080 | quasar | 1.736 |  |
| HE 0435-1223 | quasar | 1.689 |  |
| RX J1131-1231 | quasar | 0.654 |  |
| 3C 186 | quasar | 1.069 |  |
| 3C 9 | quasar | 2.019 |  |
| CTA 102 | blazar | 1.037 |  |
| PKS 2155-304 | blazar | 0.116 |  |
| PKS 0637-752 | quasar | 0.651 |  |
| PG 1302-102 | quasar | 0.286 |  |
| PG 1553+113 | blazar | 0.36 |  |
| PKS 2000-330 | quasar | 3.783 |  |
| OQ 172 | quasar | 3.541 |  |
| H1821+643 | quasar | 0.297 | 1.6 billion to 32 billion, estimated |
| Markarian 421 | blazar | 0.031 |  |
| Markarian 501 | blazar | 0.033 |  |
| Markarian 231 | quasar | 0.041 |  |

## Weights that are often told differently

- **J0529-4351**: the news of 2024 said 17 billion Suns. In 2025 the motion of its gas was measured and gave 0.8 billion ([GRAVITY+ 2025](https://arxiv.org/abs/2509.13911)).
- **OJ 287**: a model with two black holes needs more than 10 billion. The flare that this model foretold for October 2022 did not come, and the weight is now put at 0.1 billion ([Komossa and others 2023](https://arxiv.org/abs/2302.11646)).
- **TON 618**: 66 billion is an estimate from one spectrum ([Shemmer and others 2004](https://arxiv.org/abs/astro-ph/0406559)), not a measurement.

## Not in it

- Not in our cubes: PDS 456, PHL 1811, SMSS J2157-3602, SDSS J0100+2802, AO 0235+164. Of the Einstein Cross we have only the galaxy in front. PDS 456 and PHL 1811 are missing because Milliquas files them as galaxies with a bright core (its type A), and the cubes take only its quasars and blazars.
- At a wrong distance on our map, for the same reason: Markarian 205 (redshift 0.07, drawn at 2.15) and 3C 249.1 (0.31, drawn at 0.39). For these we have only Quaia's guess from their colours, which it marks as unsure by 30% and 44%.
- S5 0716+71: its distance is disputed.
- PKS 1510-08 is on the map at the right distance, but a galaxy of the 6dF survey stands on the same spot at redshift 0.007, which looks like a mistake of that survey.
