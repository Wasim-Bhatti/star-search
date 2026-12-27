# How hot, wide and bright the stars are

Built on 2026-12-27 by `python -m starsearch.mapdata.starheat`. Run it last, after `mapdata.build`. It changes nine columns of the packed star table in place; running it twice gives the same files.

## Why

Above about 10,000 K nearly all of a star's light is beyond what eyes see, so colour hardly tells 15,000 K from 40,000 K, and a little dust on the way makes both look cooler. For the brightest hot stars we had only colour. Naos stood at 15,500 K and three papers say about 39,000. Thirty hot stars looked alike in the 3D view, and their cards gave wrong numbers. Mira was a star of 4,826 K and 7 Suns across. It has about 3,000 K and is over 300 Suns wide.

## Sources, best first

| Source | Stars | What it gives |
|---|---|---|
| A paper on the star itself (`NAMED` in the code) | 11 | Heat, and for 9 of them the width. For stars that beat, spin fast or have a bright companion |
| PASTEL, [B/pastel](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=B/pastel), [Soubiran and others 2016](https://doi.org/10.1051/0004-6361/201628497) | 5,812 | The middle of all published heats of a star. 81,362 rows, each with its paper |
| The usual heat of its type, by the PASTEL stars of that type on our map | 552 | For stars of type O and B without a paper, and for K and M ones that had only a colour. Marked as an estimate |
| What the table had (Gaia, TIC, colour) | the rest | See [MAP_DATA.md](../MAP_DATA.md) |

The papers of the eleven: Mira (Woodruff 2004), R Doradus (Ohnaka 2019), Theta1 Orionis C (Simón-Díaz 2006), Alnitak (Hummel 2013), Gamma Velorum (North 2007), Spica (Tkachenko 2016), Antares (Ohnaka 2013), Sargas (Domiciano de Souza 2018), P Cygni (de Almeida 2022), Gliese 876 (von Braun 2014), Achernar (Levenhagen and Leister 2006). Their full records are in `guide/papers.json`.

## Rules

- A paper's star is ours if it lies within 20 seconds of arc and is as bright within 1.2 magnitudes.
- Two papers that are over 20% apart count for nothing. Where a paper and our earlier value are, the one nearer to the star's type counts. Some rows of PASTEL belong to another star.
- A width that was measured, or worked out from many colours (JSDC), stays. Any other is worked out anew when the heat moves by more than 8%.
- **Dust.** A hot star's heat gives its true colour. What is redder than that is dust, and 3.1 magnitudes of light are given back for each magnitude of reddening. Cool stars are left as they are, because their own colours differ too much.
- Light is then width squared times heat to the fourth power, so the three always fit together.

## How good it is

Each star left out in turn, and its published heat compared with what the others say (two stars in three are within):

| Type | By type | By colour, as before |
|---|---|---|
| O | 15% | 150% |
| B | 10% | 77% |
| K | 5% | 7% |
| M | 4% | 9% |

For A, F and G colour was as good, so those keep it.

- Against 32 hot stars whose width was measured, the width without dust is right within 12%, with no lean to either side.
- Against the Gaia benchmark stars, which are like the Sun or cooler: 95 in 100 heats within 5% (87 before), and 96 in 100 for true brightness within 20% (93 before). Some of the papers in PASTEL also stand behind that list, so this check is not fully independent.

## What it does not do

- **Pairs seen as one.** Acrux, Shaula and Hadar are several stars. Their light is taken as that of one, so the width is too great.
- **Stars that beat** change their heat and width all the time. Mira has the middle of its range: from 3,192 K and 28.9 thousandths of a second of arc to 34.9 and 2,918 K.
- **Distance.** A width from an angle is as good as the distance. The margins (`radius_factor`, `lum_factor`) hold that.

## Terms

VizieR: free for scientific use, cite the authors.
