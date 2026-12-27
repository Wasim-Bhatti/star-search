# How old, wide, heavy and flat star clusters are

Fetched 2026-12-25 and 2026-12-27. In `web/public/data/space/measured.json`, made by `python -m starsearch.mapdata.measured` ([measured.py](../../../src/starsearch/mapdata/measured.py)). One value per cluster in the order of our map, 0 where nobody knows.

## Open clusters: young families of stars (4,084 on the map)

| What | From | How many |
|---|---|---|
| Half-width, weight | [Hunt and Reffert 2024](https://doi.org/10.1051/0004-6361/202348662), VizieR J/A+A/686/A42 | 4,037 and 4,022 |
| Age, first choice | [Dias and others 2021](https://doi.org/10.1093/mnras/stab770), VizieR J/MNRAS/504/356, table 12 | 1,197 |
| Age, second choice | [Cantat-Gaudin and others 2020](https://doi.org/10.1051/0004-6361/202038192), VizieR J/A+A/640/A1 | 186 |
| Age, all others | Hunt and Reffert 2024 | 2,639 |
| Age of Trumpler 14 (1 million years) | [Itrich and others 2024](https://doi.org/10.1051/0004-6361/202347380) | 1 |
| Age of NGC 6791 (8.3 billion years) | [Brogaard and others 2021](https://arxiv.org/abs/2104.14330) | 1 |

**Why not one list.** We used Hunt and Reffert's ages alone at first. For the 51 clusters that Dias and others call older than 2 billion years they are half as old, by the middle value: NGC 6791 stood at 3.8 billion years, Messier 67 at 1.7. For the others the lists agree within a factor of 2 for two in three clusters, which is how well such ages are known. Under 10 million years it is the other way round: Dias and Cantat-Gaudin make NGC 2244, whose stars still light the Rosette Nebula, some 13 million years old. There Hunt and Reffert stay.

**A weight is uncertain too.** Messier 37 has 8,700 Suns here and 1,500 in Wikipedia. We keep one list for all, so that clusters can be compared with each other.

## Globular clusters: balls of old stars (161 on the map)

| What | From | How many |
|---|---|---|
| `half`, `core`, `suns` | [H. Baumgardt's database](https://people.smp.uq.edu.au/HolgerBaumgardt/globular/), version 4, March 2023, file `combined_table.txt`; the method in [Baumgardt and Hilker 2018](https://arxiv.org/abs/1804.08359). `half` is the width on the sky that holds half the light, `core` the radius of the packed middle | 156 |
| `flat`: 1 minus the short way over the long one | [Fréour and others 2026](https://arxiv.org/abs/2603.08432) (CC BY 4.0) for 8; else [White and Shawl 1987](https://doi.org/10.1086/165273), as listed by W. E. Harris; else Cruz Reyes and Anderson | 31 |
| `turn`: how the long way lies, from galactic north towards growing longitude | [Cruz Reyes and Anderson 2024](https://arxiv.org/abs/2408.00605), VizieR J/A+A/689/A232 | 31 |
| `blue`: of the stars that burn helium in their heart, blue minus red over all. -1 is all red, 1 all blue | Harris's list, edition of 2003 (VizieR VII/202), column HBR; for NGC 6388 and NGC 6441 [Torelli and others 2019](https://arxiv.org/abs/1907.09568), who count from 1 to 3 | 113 |
| `metals`: iron beside the Sun's, as a power of ten ([Fe/H]) | [W. E. Harris's list](https://physics.mcmaster.ca/~harris/mwgc.dat), edition of December 2010 | 149 |

For the last two a zero is a measurement, so what nobody knows is `null`.

Not in the database: BH 176, ESO 93-8, Munoz 1, Mercer 5 and Segue 3.

**A shape needs proof.** Most of these balls are nearly round, and with few stars any crowd looks a little long. So we give a shape only where it is 3 times its error and the angle is good to 15 degrees. NGC 3201, NGC 5904 and NGC 5986 stay round because the two newest papers put their long side 40 to 90 degrees apart.

**Blue among orange.** The brightest stars of such a ball are orange giants. Whether there are blue ones among them depends on the stars that burn helium in their heart, and clusters differ: 47 Tucanae has nearly none (-0.99), Messier 13 nearly only blue ones (0.97). Harris took this column out of his list after 2003, so our number is the older edition's. Torelli's newer counts, from Hubble's and other pictures, agree with it to within 0.15 for 49 of 54 clusters; the largest gap is Messier 68 (0.17 against 0.58). Of Messier's clusters only Messier 19 has no count. **Omega Centauri is our own sum, 0.8**, since neither list has it: 8 in 100 of these stars are red ([Tailo and others 2016](https://arxiv.org/abs/1602.02535)), and we take 6 in 100 for those that beat as RR Lyrae stars.

**Pitfalls.** Cruz Reyes and Anderson count the angle from east towards north, not from north towards east as is usual; checked with 47 Tucanae and Omega Centauri, which both turn round their short side. Their shapes are about half as flat as in the other two papers (Omega Centauri 0.06 against 0.17), so we take their angles and not their sizes. And we see only the shape on the sky: a cluster can be flatter than it looks, never rounder.

**Terms.** None stated for the database; it is cited as its makers do. Harris's list says: free of charge to all, whoever passes it on must name its website and must not take a fee. It asks for a citation of Harris 1996, AJ 112, 1487. The VizieR tables: [CDS's rules](cds.md).
