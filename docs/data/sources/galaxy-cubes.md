# Galaxies and quasars in cubes

Built 2026-12-27 with `python -m starsearch.mapdata.galaxytiles --cache DIR` (2.5 minutes once everything is downloaded, about 1 GB). It needs `galaxies.bin`, `shapes.bin` and `faces.bin` ([galaxy-shapes.md](galaxy-shapes.md)). The 3D page draws all far galaxies and quasars from them (`web/src/lib/space/galaxies.ts`). They took the place of `cosmos.bin` and `quasars.bin`, which are gone.

**1,482,760 galaxies and 173,189 quasars**, each once, with its survey's own number, who measured its distance, and how sure that is. 46.4 MB in 581 cubes, fetched only where somebody looks.

## Where they come from

| List | Galaxies here by its distance | What it adds | Terms |
|---|---|---|---|
| Our named galaxies (Cosmicflows-4, near dwarfs, HECATE) | 60,769 | Distances that do not rest on redshift | [neighbours.md](neighbours.md), [more-galaxies.md](more-galaxies.md) |
| [2MRS](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=J/ApJS/199/26) and its [part behind the Milky Way](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=J/ApJS/245/6) | 30,075 | The only list of the whole sky. All of it is kept | VizieR: science use, cite |
| [DESI Data Release 1](https://data.desi.lbl.gov/doc/releases/dr1/), Bright Galaxy Survey | 534,141 | North and middle, deep | CC BY 4.0 |
| [SDSS Data Release 18](https://skyserver.sdss.org/dr18) | 700,545 | North, very deep | [SDSS's terms](https://www.sdss.org/collaboration/citing-sdss/), cite |
| [6dF Galaxy Survey](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=VII/259) | 84,224 | The whole south | VizieR |
| [2dF Galaxy Redshift Survey](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=VII/250) | 70,379 | Two deep strips, one far south | VizieR |
| GAMA ([redshifts](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=J/MNRAS/474/3875), [light](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=J/MNRAS/452/2087)) | 1,793 | Little: DESI and SDSS have most of it | VizieR |
| [HIZOA](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=J/AJ/151/52) | 834 | Behind the Milky Way, by radio | VizieR |
| [Quaia](https://doi.org/10.5281/zenodo.10403370) | 172,376 quasars | The whole sky evenly | CC BY 4.0 |
| [Milliquas](https://heasarc.gsfc.nasa.gov/w3browse/all/milliquas.html) version 8, from NASA's HEASARC | 813 more quasars and blazars brighter than magnitude 17.5 | Famous ones that Quaia lacks: 3C 273, 3C 279, BL Lacertae, PDS 456 | cite |

Not used: GLADE+ (its terms are not stated), HIPASS (its places are too rough to tell known galaxies from new ones), DESI's red galaxies (its file does not say how bright they are).

## What was decided

- **One galaxy, one row.** Within 6 seconds of arc and at about the same redshift, two rows are one galaxy; within 2 seconds, whatever the redshifts say. Round a big near galaxy we look as far as its own radius, since surveys list knots in its arms as galaxies. In order of trust: named, 2MRS, DESI, SDSS, GAMA, 6dFGS, 2dFGRS.
- **One rule for who is sent.** A galaxy must be truly brighter than a limit that slides with distance: magnitude -17.5 at 0.3 billion light years, -21.25 at 1.5, -22.4 at 3, -24.2 at 9. No step, so no false shell. Named galaxies, 2MRS and HIZOA are kept whole.
- **True brightness** is in red light at 617 nm (AB), corrected for the stretching of light by reading the survey's bands at the stretched wavelength. Not corrected: galaxies were a little brighter when they were young. For 2MRS it comes from infrared light with one shift for all, so a very blue galaxy such as Triangulum comes out up to a magnitude too faint.
- **Quasars at their true distance.** Quaia guesses distances from colours, and some are far off: 3C 454.3 came out at less than half. Where DESI, SDSS or Milliquas has the same quasar with a proper spectrum, theirs is used. That holds for 61,344 of them. Milliquas's own guesses (one decimal) are left out.
- **A bright core counts as a quasar where it shines like one.** Milliquas files a quasar whose galaxy shows round it as a galaxy with a bright core (type A). Its distance is used for all of those; it stands here as a quasar only if the core, by Gaia's brightness, passes magnitude -23. Without that, PDS 456 and PHL 1811 were missing and Markarian 205 stood at redshift 2.15.
- **One false galaxy is left out by hand:** 171337 of 6dF, redshift 0.007, which is the quasar PKS 1510-08.
- **A quasar or its galaxy, not both.** Twelve quasars, 3C 273 among them, stood in the list as galaxies. They moved to the quasars. One with a PGC number keeps it. Where a galaxy has a name, or its nucleus is fainter than magnitude -23, or is a blazar in a galaxy that we have, the galaxy stays.
- **What nobody photographed is borrowed and flagged.** Size and tilt are measured for 31% of the galaxies, the kind is known for 15%. The rest borrow from a galaxy with a known look and the same brightness and colour. A missing colour comes from one of the same sort and brightness, since round galaxies are red and spirals bluer. A card must say "typical" where a flag stands.

## The files

`web/public/data/space/galaxies/galaxies.json` is the index: for each cube its name, how many, the true brightness of the brightest and the faintest, and the widest radius in light years. Names are those of the star cubes ([star-tiles.md](star-tiles.md)). Quasars have their own tree: its cubes begin with `q` instead of `r`.

| File | Bytes a galaxy | Holds |
|---|---|---|
| `KEY.bin` | 8 | u16 galactic longitude, u16 latitude, u16 log distance (10^4 to 10^11 light years), u8 true brightness (-30 to -5), u8 colour as the heat of a glowing body (2,000 to 50,000 K, log) |
| `KEY.look.bin` | 8 | i8 axis x, y, z; u8 radius (100 x 10^(n/20) light years, never 0); u8 kind as in `shapes.bin`; u8 flags; u8 arms + 16 x bar; u8 bulge + 16 x merging, as in `faces.json` |
| `KEY.who.bin` | 12 | u64 number; u8 list of the number + 16 x list of the distance (`lists` in the index); u8 distance error in percent (255: that or more); u16 row in `galaxies.bin`, or 65535 |

`pgc/0.bin`, `pgc/1.bin` and so on lead from a PGC number to its galaxy: u32 number, u16 place of the cube in `nodes`, u16 row in the cube, sorted by number, 8,192 to a file (3.7 MB together). `pgc` in the index has the first number of each file.

Flags: 1 size typical, 2 tilt typical, 4 kind typical, 8 quasar, 16 near side known, 32 colour typical, 64 brightness typical, 128 distance less sure than 3%.

**Numbers.** `pgc` where HyperLEDA has the galaxy, so that addresses such as `#pgc-14993` go on working. Otherwise the survey's own. They have up to 20 digits, more than a number in JavaScript holds: read them as BigInt. For 2MRS it is the 2MASS name without its sign, and 10^16 more in the south. For Quaia it is the star number of Gaia DR3.

## How well the sky is covered

Share of 3,072 equal patches of sky with five objects or more, galaxies and quasars together. In brackets: today's map.

| Billion light years | Whole sky | South of -30 degrees |
|---|---|---|
| 0 to 0.3 | 68% (59) | 68% (46) |
| 0.3 to 0.6 | 79% (59) | 79% (41) |
| 0.6 to 1.5 | 77% (43) | 83% (13) |
| 1.5 to 3 | 65% (38) | 63% (0) |
| 3 to 6 | 80% (23) | 79% (0) |
| over 6 | 85% (30) | 84% (0) |

The south stays thinner: covered, but with few galaxies to a patch beyond 1.5 billion light years. From 3 on it has quasars only. The band of the Milky Way stays mostly empty.

## Known gaps

- About 100 bright quasars of Milliquas are still missing, since Gaia shows nothing within a second of arc of their place.
- Two galaxies closer than 20 seconds of arc can fall on one spot: that is the step of a place in the file, about 100,000 light years at a distance of one billion.
- 1.8% have no measured colour and 0.3% no measured brightness. Both are flagged.
