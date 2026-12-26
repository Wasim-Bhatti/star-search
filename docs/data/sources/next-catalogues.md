# Catalogues we do not use yet

What else is open, what each would add, and what stands in the way. Read 2026-12-25 on the pages linked. Most were read as stored copies, because this workspace cannot reach the sites themselves. Rows 2 to 5 have been **on the map since the same day**, and rows 7 to 10 are ready to be drawn ([nebulae.md](nebulae.md), [feeding.md](feeding.md)): see [`../../product/specs/space.md`](../../product/specs/space.md). The others have not been downloaded or tested against the live service. **Not confirmed** means no page we read says it.

## The rule for the map

A thing gets a place in the 3D view only if somebody measured both its direction and its distance. So the column that matters most is "3D place":

- **yes**: a distance good enough to stand somewhere in particular;
- **rough**: a distance that may be wrong by a fifth or more, or for some rows only. Shown with how sure it is, or not at all;
- **no**: a direction only. It can add facts, sizes or masses to things we already show, or stand on the flat map's outer ring.

## Open now, nothing to ask

In the order I would add them.

| # | Catalogue | What it adds | 3D place | Terms |
|---|---|---|---|---|
| 1 | **Gaia, fourth release** ([contents](https://www.cosmos.esa.int/web/gaia/dr4), out 2 December 2026) | Distances about twice as sharp as those we use (seen on WASP-126, see [gaia.md](gaia.md)); 5.9 million orbits of pairs; 403 million changing sources; the light over time. 2.0 billion rows in the main table, about 400 TB in all, so it is asked, never downloaded. **Two million of its stars are ready**, from the third release until the fourth answers ([star-tiles.md](star-tiles.md)) | yes | [CC BY-NC 3.0 IGO](https://cosmos.esa.int/web/gaia-users/license): non-commercial, as this site is |
| 2 | **Gaia's sleeping black holes** ([page](https://www.cosmos.esa.int/web/gaia/dr4-black-holes)) | 26 confirmed, 23 of them new, each with a mass. The nearest, BH21, is about 650 light years away. **In use** | yes | same |
| 3 | **Masses of galaxies' black holes**: van den Bosch 2016, J/ApJ/831/134 ([paper](https://arxiv.org/abs/1606.01246)) | Measured masses for 230 galaxies. **In use**: 115 of them are on our map and are more than an upper limit | sits in galaxies we have | None stated; cite |
| 4 | **Masses and sizes of open clusters**: Hunt and Reffert 2024, J/A+A/686/A42 | 6,956 clusters weighed. **In use** for 4,022 of our 4,084, so each model holds its own number of stars | yes | Paper CC BY 4.0; the table's own terms not confirmed |
| 5 | **Globular clusters**, Baumgardt's database, version 4 (March 2023) | Masses and structure for 168 clusters. **In use** for 102 of our 161, from the paper's own table of 112 (J/MNRAS/478/1520). The fuller version 4 is on a site we have not tried | yes | None stated; cite |
| 6 | **OpenNGC** 1.2.2 ([package](https://pypi.org/project/pyongc/)) | The names people know. 10,521 galaxies, 663 open clusters, 208 globular clusters, 130 planetary nebulae, 83 clouds of glowing gas, 11 supernova remnants, with sizes and types. Counted in the file itself | no | CC BY-SA 4.0: what we make from it must be shared alike |
| 7 | **Clouds of glowing gas**, WISE catalogue, J/ApJS/212/1 | 8,399 rows with a width and, for some, a distance. The pink clouds we now invent could be real ones. **File ready**: 411, with the distances of Shen and others 2025, which are better than its own | rough | None stated; cite |
| 8 | **Planetary nebulae**, J/A+A/656/A110 | Over 2,000 dying stars with Gaia distances. **File ready**: the 505 whose star is sure and whose distance is good to 30% | yes | Not confirmed |
| 9 | **Supernova remnants**, Green, VII/297 (October 2024) | 310 remnants. It has no column of distances. **File ready**: 131, with the distances that Ranasinghe and Leahy collected in 2022 | rough | Cite Green 2025, JApA 46, 14 |
| 10 | **Black holes that pull gas from a star**: BlackCAT, J/A+A/587/A61 | Those found when they flared up in X-rays. **On the map**: the 20 that are weighed and well placed, with newer numbers from five papers ([feeding.md](feeding.md)) | rough | Credit if used |
| 11 | **Dwarf galaxies near us**: Local Volume Database ([paper](https://arxiv.org/abs/2411.07424v2)) | Every known dwarf within about 10 million light years, with size and speed. **56 are on the map** from two older lists at VizieR ([neighbours.md](neighbours.md)); this one would add those found since 2020 | yes | None stated on the paper's page |
| 12 | **Siena Galaxy Atlas 2020** ([page](https://datalab.noirlab.edu/sga.php)) | Measured size, tilt and shape of 383,620 large galaxies. We have those for 29,000 near ones, and since 26 December for 91,667 far ones from HyperLEDA ([galaxy-shapes.md](galaxy-shapes.md)) | no, joined to redshifts yes | None stated; two credit texts are required. Its pictures are [CC BY 4.0](https://a.legacysurvey.org/acknowledgment) |
| 13 | **Colliding black holes and neutron stars**, GWTC-4.1 ([page](https://gwosc.org/GWTC-4.1)) | Mass and distance of every merger heard so far | distance yes, direction hardly: it is a wide patch of sky, so it must be drawn as a patch | CC BY 4.0 |
| 14 | **Euclid, first large release** ([page](https://www.cosmos.esa.int/web/euclid/euclid-dr1), out 12 November 2026; the rest on 16 June 2027) | Over 900 million galaxies, about 15,000 likely gravitational lenses, over 60 million possible quasars | rough: distances judged from colour, about 20% of them badly wrong at the faint end ([its own test](https://arxiv.org/pdf/2611.15987)) | The early release is [CC BY-NC 3.0 IGO](https://cosmos.esa.int/web/euclid/q1-data-credits); this one's page was not read |
| 15 | **Wikidata** ([access](https://www.wikidata.org/wiki/Wikidata:Data_access)) | Which article belongs to which star or galaxy, in one go | no | CC0 |

Rows with a J/ or roman number are tables at VizieR. Its [rules](https://vizier.cds.unistra.fr/viz-bin/cite/IX/56): "The data retrieved with VizieR are free of usage in a scientific context"; cite the authors; commercial use depends on each table.

## Locked, or worth asking first

| Catalogue | What stands in the way | What to do |
|---|---|---|
| **Rubin Observatory**, second preview (15 December 2026) | Only for [holders of data rights](https://dp2.lsst.io/index.html): scientists and students in the US and Chile, and named members of partner teams elsewhere. Said to open to all [after two years](https://www.lsst.org/node/1142); no date for this one | Wasim: if an institution of yours is in the US or Chile, or in a partner team, you may qualify. Even then, whether a public map may show it is not confirmed, so ask that first |
| **Pulsars**, ATNF catalogue 2.9.0 (6 October 2026), 4,503 of them | Free to download. The Australian data portal says "License Not Specified". Most distances are judged from how the signal is delayed, so: rough | Ask by e-mail; draft below |
| **Supernovae as they happen**, Transient Name Server | May need an account and a key (not confirmed) | Later. It is the first source that would need a server of ours, and that costs money |
| **Full light curves** from ZTF and ASAS-SN | Terms not confirmed, see their pages here | Only when TESS and Gaia are not enough |

Draft to the ATNF team, for Wasim to send or change:

> We make a free, non-commercial map of the universe for schools and the public, and would like to show the pulsars of your catalogue at their estimated distances, with your names, version number and citation on each. We would publish a small file with name, position, distance, period and age. Is that all right with you, and is there a credit line you prefer?

## Four traps

- **Two lists, one thing.** Omega Centauri is in at least three of these. Each new list has to be matched with what the map has, by place and not by name.
- **Share-alike and non-commercial do not mix well.** OpenNGC (share-alike) and Gaia (non-commercial) should stay in separate files, each under its own terms.
- **A colour distance is not a place.** Half a million Euclid galaxies drawn at colour distances would make streaks that are not there.
- **The gap in the middle.** Everything we show thins out from 100 light years to the edge of the Galaxy, because we show few single stars there. Only Gaia by the million closes it, and that needs tiles in space first ([`../../plans/active/platform.md`](../../plans/active/platform.md)).
