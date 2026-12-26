# The dust between the stars

Read and fetched 2026-12-26, from VizieR's Harvard mirror. Built by `python -m starsearch.mapdata.dust` into `web/public/data/space/dust.bin` (1.6 MB as sent, 3.7 MB once unpacked).

## What is in it

[Vergely, Lallement and Cox 2022](https://doi.org/10.1051/0004-6361/202243319), A&A 664, A174 (VizieR J/A+A/664/A174, table `cube_ext`). They measured how much redder 40 million stars look than they should, and worked out where the dust is that does it. The numbers are magnitudes of dimming for every parsec, at 5,500 angstroms.

| | Theirs | Ours |
|---|---|---|
| Size | 6,000 by 6,000 by 800 parsecs round the Sun | the same: 19,600 light years across, 2,600 high |
| Step | 5 parsecs | 20 parsecs (65 light years) |
| Finest thing it can show | about 10 parsecs near the Sun, 25 to 50 far off | 20 |
| Places | 232 million | 3.7 million |

## What it is for

- **Dark lanes** in the Milky Way, seen from anywhere inside or outside it.
- **Dimming each Gaia star rightly.** A star's brightness in our files still has the dust on our side in it. When you fly round a dark cloud, the page takes that dust out and puts in what lies between the star and where you are.

## How sure

| Check | Ours | Somebody else's |
|---|---|---|
| Taurus clouds | thickest within 45 parsecs of 145 | 130 to 160 parsecs ([Galli and others 2019](https://doi.org/10.1051/0004-6361/201935928)) |
| Rho Ophiuchi | the same of 139 | 139 (Ortiz-León and others 2018) |
| Orion A | the same of 400 | 390 to 470 (Großschedl and others 2018) |
| Straight up out of the disc | less than 0.25 magnitudes | the poles of the Galaxy are nearly clear |

`tests/test_dust.py` holds the file to these.

## Limits

- Outside the block nobody has such a map. There the model draws dust by a smooth law with the spiral arms in it, and the picture says that the far side is a guess.
- A cloud thinner than 65 light years is smeared out. Its middle is darker in truth.
- Far clouds are stretched along our line of sight, as the stars' distances get less sure.
- Two places denser than 0.032 magnitudes for each parsec are cut to that.

## Asking VizieR for it

It is served as a table of 232 million rows, not as a cube. One plane of equal height at a time, with the list of steps sent as a form, takes about a minute. An answer with a row missing is refused and asked for again.

## Terms

VizieR's tables are free for scientific use with a citation. The map rests on Gaia and 2MASS; Gaia's part is non-commercial, like the rest of the site.
