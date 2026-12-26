# Shapes and faces of galaxies

Fetched 2026-12-26. How wide a galaxy is, how it leans, what kind it is, and what its arms and bar look like. Built in this order into `web/public/data/space/`:

1. `python -m starsearch.mapdata.space` writes `shapes.bin` for the galaxies we have by name.
2. `python -m starsearch.mapdata.galaxyshapes --cache DIR` adds HyperLEDA's sizes for those and for points of the deep map.
3. `python -m starsearch.mapdata.galaxyfaces --cache DIR` adds the Siena Galaxy Atlas and the program Zoobot.

| Galaxies | How many | With a measured size and tilt | With a kind |
|---|---|---|---|
| By name (`galaxies.bin`) | 55,933 | 45,944 (29,106 before) | 34,201 (14,245 before) |
| Points of the deep map (`cosmos.bin`) | 499,706 | 96,375 (none before) | 57,213 |

## The files

Row by row, the files of one line are about the same galaxies.

| File | Per galaxy |
|---|---|
| `shapes.bin`, `faces.bin` | as many rows as `galaxies.bin` |
| `cosmos-who.bin`, `cosmos-shapes.bin`, `cosmos-faces.bin` | `who` has 8 bytes: u32 row in `cosmos.bin`, u32 PGC number (its name in HyperLEDA: "PGC 13179"; 0 where it has none) |

A shape is 5 bytes: axis x, y, z, radius, kind. A face is 11 bytes: flags, then for each of five questions the answer and how sure it is. `faces.json` says what each number means and holds the credits.

| Question | Answers | Asked of |
|---|---|---|
| `arms` | 1, 2, 3, 4, more | discs seen from above, with arms |
| `wound` | tight, medium, loose | the same |
| `bar` | none, weak, strong | discs seen from above |
| `bulge` | none, small, moderate, large, dominant | the same |
| `merging` | no, a little disturbed, much disturbed, merging | all |

0 means: not asked, or not sure.

## Where each thing comes from

- **HyperLEDA** ([VizieR VII/237](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=VII/237), Paturel and others 2003): width, flatness and direction of the long side of 939,544 galaxies.
- **Siena Galaxy Atlas 2020** ([paper](https://ui.adsabs.harvard.edu/abs/2023ApJS..269....3M/abstract), [Data Lab](https://datalab.noirlab.edu/sga.php)): the same for 383,620 large ones, measured anew on sharper pictures. Where it has a galaxy, its tilt is used. Its widths only fill gaps. They reach farther out, 1.6 times as far in the middle, so they are divided by that. It also lists kinds, which it took from a newer HyperLEDA.
- **Zoobot** (table `sga2020.zoobot`): a program that learned from the volunteers of Galaxy Zoo. It says what share of people would give each answer. The Data Lab's page names no paper for this table; the program's own is [Walmsley and others 2023](https://ui.adsabs.harvard.edu/abs/2023MNRAS.526.4768W/abstract).

**Who said which kind.** A kind in HyperLEDA's old list stays. Flag 2 marks a kind from the atlas's table (19,357 by name, 41,056 points). Flag 4 marks one that the program judged (450 and 4,355), and a card should say "a program judged this from a photograph".

## How far to trust the program

- An answer counts if more than half of people would give it. The share stands beside it.
- **Spirals:** we compared it with 66,422 galaxies whose kind is known. Of those it calls spirals with 70% or more, 90% are.
- **Round ones:** of 24,831 it calls smooth with 70% or more and that look round, 85% are ellipticals. Most others are discs without arms, seen from above.
- **How tightly arms are wound** does not follow the letter in "Sa" to "Sd", though textbooks say so. So we never guess that letter from it.
- Textbook galaxies come out right: two arms on a strong bar for NGC 1300 and NGC 1365, no bar in Messier 74, no answer for NGC 4565, which we see from its edge.

## What was left out

- **A match farther than 20 seconds of arc.** That is about the step in which our file stores a place. A wrong galaxy lies so close by chance about once in 500.
- **A flat galaxy whose long side has no direction in the list.** We would have to make up which way it leans.
- **A radius over 250,000 light years.** Hardly any galaxy is that wide, so it is a sign of a wrong match.
- **The farther of two points on one galaxy.**
- **A point within 40 seconds of arc of a galaxy we have by name.** Most are that same galaxy at another distance, because one distance was judged from the redshift and the other measured. With a shape on both it would stand in space twice. The named one has the shape; the point stays a point.

## How sure

- The width is where the galaxy fades to 25 magnitudes to a square second of arc. Its faint outskirts reach farther.
- A photograph cannot tell the near side of a disc from the far one. We pick one, always by the same rule, so about half of all discs are mirror images of the truth. In three we know it (flag 32, next part).

## Three discs whose near side is known

| Galaxy | Tilt | Nearer side | How we know |
|---|---|---|---|
| Andromeda | 80.0 | north-west | It turns from north to east (1,875 stars of Gaia DR4, 260 ± 15 km/s) and its north-east moves away from the middle (3,264 nebulae, 214 km/s) |
| Triangulum | 56.7 | north-west | It turns from north to west (4,330 stars, 88 ± 7 km/s) and its south moves away (140 nebulae, 83 km/s) |
| Large Magellanic Cloud | 28.5 | north-east | The paper's own plane. This side has long been known as the nearer one |

Tilts and long sides are those of [Gaia Collaboration, Jiménez-Arranz and others 2026](https://arxiv.org/abs/2612.04025). We read them off the places that Gaia DR4 gives for stars in the disc (`x_prime`, `y_prime` in `gaiadr4.m31_m33_members` and `lmc_smc_members`). Speeds of nebulae: [Merrett 2006](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=J/MNRAS/369/120) and [Ciardullo 2004](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=J/ApJ/614/167).

**A trap:** the plane behind Gaia's `x_prime` and `y_prime` has the south-east of Triangulum nearer. Both measurements above contradict that, so we use its tilt and not its near side. Whoever places Gaia's stars in our Triangulum must cross their lines of sight with our disc and not copy those two columns.
- Four in five points of the deep map still have no shape: they are too far and too small for both lists.

## Terms

VizieR: free for scientific use, cite the authors. The Siena Galaxy Atlas asks for its own sentence, which is in `faces.json`, and for that of the [DESI Legacy Imaging Surveys](https://www.legacysurvey.org/acknowledgment/), which is linked there.
