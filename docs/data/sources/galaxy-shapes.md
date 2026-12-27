# Shapes and faces of galaxies

Fetched 2026-12-26. How wide a galaxy is, how it leans, what kind it is, and what its arms and bar look like. Built in this order into `web/public/data/space/`:

1. `python -m starsearch.mapdata.space` writes `shapes.bin` for the galaxies we have by name.
2. `python -m starsearch.mapdata.galaxyshapes --cache DIR` adds HyperLEDA's sizes where the first step found none.
3. `python -m starsearch.mapdata.galaxyfaces --cache DIR` adds the Siena Galaxy Atlas, the program Zoobot, and tilts that people measured one by one.
4. `python -m starsearch.mapdata.ownphotos --cache DIR` measures 69 more tilts on its own pictures ([own-photos.md](own-photos.md)).

| Galaxies | How many | With a measured size and tilt | With a kind |
|---|---|---|---|
| By name (`galaxies.bin`) | 60,769 | 50,600 (45,944 of 55,933 before [more-galaxies.md](more-galaxies.md)) | 38,614 (34,201) |

The 1.4 million galaxies without a name get their shapes from the same two lists by the same rules, but in cubes: `python -m starsearch.mapdata.galaxytiles` puts them into its `.look` files ([galaxy-cubes.md](galaxy-cubes.md)). Until 26 December 2026 they were files of their own (`cosmos.bin` and three beside it), which the page no longer reads and which are gone.

## The files

| File | Per galaxy |
|---|---|
| `shapes.bin`, `faces.bin` | as many rows as `galaxies.bin` |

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
- **Siena Galaxy Atlas 2020** ([paper](https://ui.adsabs.harvard.edu/abs/2023ApJS..269....3M/abstract), [Data Lab](https://datalab.noirlab.edu/sga.php)): the same for 383,620 large ones, measured anew on sharper pictures. Where it has a galaxy, its tilt is used, unless people measured that galaxy one by one (next two). Its widths only fill gaps. They reach farther out, 1.6 times as far in the middle, so they are divided by that. It also lists kinds, which it took from a newer HyperLEDA.
- **Spitzer Survey of Stellar Structure in Galaxies** ([VizieR J/ApJS/219/4](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=J/ApJS/219/4), Salo and others 2015): how the outer edge of 2,352 near galaxies lies, each looked at by a person, in infra-red light that dust hardly dims. 1,909 of ours lie as it says (flag 64).
- **PHANGS-ALMA** ([VizieR J/ApJ/897/122](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=J/ApJ/897/122), Lang and others 2020): 67 discs, from how their gas turns. This is the surest way for a disc that we see from above, so it goes first: 60 of ours (flag 128).
- **Zoobot** (table `sga2020.zoobot`): a program that learned from the volunteers of Galaxy Zoo. It says what share of people would give each answer. The Data Lab's page names no paper for this table; the program's own is [Walmsley and others 2023](https://ui.adsabs.harvard.edu/abs/2023MNRAS.526.4768W/abstract).

**Who said which kind.** A kind in HyperLEDA's old list stays. Flag 2 marks a kind from the atlas's table (19,357 of those with a name). Flag 4 marks one that the program judged (450 of them), and a card should say "a program judged this from a photograph".

**Why the atlas does not decide alone.** Its program lays one ellipse round each galaxy. A strong bar, a neighbour or a wide arm pulls that round. Against the two lists above, 119 of 1,719 tilted galaxies pointed more than 15 degrees off, and 46 of them more than 30: NGC 1365 by 58.

**Centaurus A is a ball.** HyperLEDA lists it as a disc, because of the band of dust it wears. Those who study it call it the nearest giant elliptical ([Beasley and others 2008](https://arxiv.org/abs/0803.1066)), so `KNOWN_ROUND` makes it one.

## How far to trust the program

- An answer counts if more than half of people would give it. The share stands beside it.
- **Spirals:** we compared it with 66,422 galaxies whose kind is known. Of those it calls spirals with 70% or more, 90% are.
- **Round ones:** of 24,831 it calls smooth with 70% or more and that look round, 85% are ellipticals. Most others are discs without arms, seen from above.
- **How tightly arms are wound** does not follow the letter in "Sa" to "Sd", though textbooks say so. So we never guess that letter from it.
- Textbook galaxies come out right: two arms on a strong bar for NGC 1300 and NGC 1365, no bar in Messier 74, no answer for NGC 4565, which we see from its edge.

## What was left out

- **A match farther than 20 seconds of arc.** That is about the step in which our file stores a place. A wrong galaxy lies so close by chance about once in 500.
- **A flat galaxy whose long side has no direction in the list.** We would have to make up which way it leans.
- **A radius over 250,000 light years.** Hardly any galaxy is that wide, so it is a sign of a wrong match. One slipped through among those with a name: PGC 1162170, at 316,000, since the first step has no such limit.
- **The farther of two points on one galaxy.**

## How sure

- The width is where the galaxy fades to 25 magnitudes to a square second of arc. Its faint outskirts reach farther.
- A photograph cannot tell the near side of a disc from the far one. We pick one, always by the same rule, so about half of all discs are mirror images of the truth. In four we know it (flag 32, next part).

## Four discs whose near side is known

| Galaxy | Tilt | Nearer side | How we know |
|---|---|---|---|
| Andromeda | 80.0 | north-west | It turns from north to east (1,875 stars of Gaia DR4, 260 ± 15 km/s) and its north-east moves away from the middle (3,264 nebulae, 214 km/s) |
| Triangulum | 56.7 | north-west | It turns from north to west (4,330 stars, 88 ± 7 km/s) and its south moves away (140 nebulae, 83 km/s) |
| Large Magellanic Cloud | 28.5 | north-east | The paper's own plane. This side has long been known as the nearer one |
| NGC 253 | 76.0 | north-west | Its middle blows gas out both ways. The southern stream comes towards us, and the disc hides the northern one ([ApJ 987, 92](https://arxiv.org/abs/2505.04707)). So we look at the disc a little from the south, and its north-west is nearer |

Tilt of NGC 253: 76 ± 4 degrees, from how its hydrogen turns ([Lucero and others 2015](https://doi.org/10.1093/mnras/stv856)). They have its long side at 235 degrees, [an earlier paper](https://arxiv.org/abs/1009.1177) at 230; we use 232. By the outline alone, in infrared light, it lay exactly on its edge, and its photograph with it.

Tilts and long sides of the other three are those of [Gaia Collaboration, Jiménez-Arranz and others 2026](https://arxiv.org/abs/2612.04025). We read them off the places that Gaia DR4 gives for stars in the disc (`x_prime`, `y_prime` in `gaiadr4.m31_m33_members` and `lmc_smc_members`). Speeds of nebulae: [Merrett 2006](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=J/MNRAS/369/120) and [Ciardullo 2004](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=J/ApJ/614/167).

**A trap:** the plane behind Gaia's `x_prime` and `y_prime` has the south-east of Triangulum nearer. Both measurements above contradict that, so we use its tilt and not its near side. Whoever places Gaia's stars in our Triangulum must cross their lines of sight with our disc and not copy those two columns.

## Terms

VizieR: free for scientific use, cite the authors. The Siena Galaxy Atlas asks for its own sentence, which is in `faces.json`, and for that of the [DESI Legacy Imaging Surveys](https://www.legacysurvey.org/acknowledgment/), which is linked there.
