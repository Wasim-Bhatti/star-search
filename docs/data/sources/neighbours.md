# The small galaxies near us, and names for the others

Read and fetched 2026-12-25, from VizieR's Harvard mirror. Built by `python -m starsearch.mapdata.neighbours --data web/public/data --cache DIR`, **after** `deep` and `space`: it adds to the files those two have written.

## Why

The map takes its galaxies from Cosmicflows-4. That list has 55,877 of them, but of the dwarfs that circle our own Galaxy only four: the two Magellanic Clouds, Leo I and Leo II. And 53,365 of its galaxies had only a number.

## What is in it

| What | How many | Source |
|---|---|---|
| Galaxies round the Milky Way | 35 new | [Drlica-Wagner and others 2020](https://arxiv.org/abs/1912.03302), J/ApJ/893/47, table 2: place, distance, size |
| Galaxies round Andromeda, near our group, and Segue 2 | 21 new | [McConnachie 2012](https://arxiv.org/abs/1204.1562), J/AJ/144/4: place, distance, size, tilt, type |
| Names people use ("IC 1613", "Andromeda X") for galaxies we had | 35 | McConnachie 2012 |
| Catalogue names (NGC, IC, UGC, ESO, UGCA, DDO) for galaxies we had | 7,592 | HyperLEDA, VII/237 |
| Width of the six brightest newcomers | 6 | HyperLEDA, like all other galaxies here |

## Rules

- **No row moves.** A link to a galaxy is its row. The new ones stand at the end, from row 55,877; places and distances of the others are untouched. `added` in `deep.json` says where the new ones start and whom to name for them. Galaxies from another list follow after these ([more-galaxies.md](more-galaxies.md)).
- **One galaxy, one dot.** Two entries are the same galaxy if they lie within 2 minutes of arc and at about the same distance. The same direction at quite another distance is a contradiction: we add nothing (HIZSS 3, a pair behind the Milky Way's dust).
- **Confirmed galaxies only.** Of the 61 satellites in the list, the motions of their stars confirm 39 as galaxies. The others may be star clusters. Canis Major is left out, because it may be no galaxy at all.
- **No good distance, no place.** More than 30% off, or no error given: left out.
- **Width.** Twice the radius that holds half of the light. The usual measure does not work on something this faint.

## How they are drawn

A dwarf without a clear centre is marked in `shapes.bin` (type 11). It gets one soft ball of old stars and no bright heart. We guess no black hole in it, nor in any galaxy that we judge to have less than a billion Suns of stars: the evidence that most galaxies have one [reaches down to there](https://arxiv.org/abs/1911.09678).

## How sure

| Check | Ours, light years | Somebody else's |
|---|---|---|
| Draco Dwarf | 247,000 | 260,000, give or take 30,000 |
| Fornax Dwarf | 471,000 | 466,000, give or take 10,000 |
| Sculptor Dwarf | 271,000 | 290,000, give or take 30,000 |
| Sagittarius Dwarf | 85,800 | 80,400 |
| Leo I | 840,000 | 820,000, give or take 70,000 |
| IC 1613 | 2.34 million | 2.38 million |
| Leo T | 1.36 million | 1.33 million |

The right column is from Wikipedia's articles on each, which quote other papers. `tests/test_neighbours.py` holds the file to them.

## Limits

- Dwarfs found since 2020 are missing. The list that is kept up to date, the Local Volume Database, is on a site we have not tried.
- Which way the long axis points is not known for the satellites that only the first list has. They are drawn as if it pointed north.
- The brightness, speed and make-up of these galaxies are in the lists too, and not used yet.

## Terms

VizieR's tables are free for scientific use with a citation.

## A trap

`J/ApJ/944/94` holds two tables, one of galaxies and one of groups. Asked without a table's name, VizieR answered with either. All our builders now ask for `/table2`.
