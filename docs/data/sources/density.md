# How crowded with galaxies space is

Worked out here on 2026-12-26 by `python -m starsearch.mapdata.density` into `web/public/data/space/density.bin` (1.3 MB), from the galaxies in the cubes ([galaxy-cubes.md](galaxy-cubes.md)). It is not a published map: it is our own count of published galaxies. That is why this page says more about how it was made than the others.

## What it is for

Most of the black between galaxies on a map like ours has two different reasons: nothing is there, or nobody has looked. The 3D view must not let one pass for the other. The file gives two numbers for each place: how many galaxies there are beside the usual number, and how far to trust that.

| Block | Reaches | One step | From |
|---|---|---|---|
| Near | 660 million light years each way | 10 million | [2MASS Redshift Survey](https://doi.org/10.1088/0067-0049/199/2/26), 43,533 galaxies over the whole sky but for the Milky Way's band. Known for 83% of the block |
| Far | 2,720 million each way | 43 million | the galaxies we draw, by the survey that looked at each part of the sky: DESI and SDSS in the north and middle (to 2,700 million), [6dF](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=VII/259) in the south (to 2,000 million). Known for 65% of the sky to 2,000 million, for 32% beyond |

## How it is worked out

1. A survey sees fewer galaxies the farther it looks. How many it should find at each distance, if they were spread evenly, is a smooth curve fitted to the survey itself.
2. In each place the galaxies found are divided by the number that should have been found.
3. The count is taken over the smallest round neighbourhood where five were to be expected. Where even a wide one has fewer, the place is marked "not known".
4. A place outside what a survey looked at is marked "not known", however empty it is.

5. Each part of the sky has its own curve, from surveys that saw all of that part alike. A deep little field of another survey does not count there: it would raise what is expected all around it, and the rest would look empty.

In words on the page: under 0.35 of the usual is a void, over 3 is a crowd. Those two limits are ours, set so that the voids and clusters below come out as such.

## How sure

| Place | Times the usual | What others say |
|---|---|---|
| Virgo Cluster, 54 million light years | 13 | the nearest big cluster |
| Coma Cluster, 335 million | 14 | one of the richest near us |
| Perseus Cluster, 240 million | 19 | the brightest cluster in X-rays |
| The Local Void, 75 million | 0.13 | a void next door ([Tully and others 2019](https://doi.org/10.3847/1538-4357/ab2597)) |
| The Shapley supercluster, 660 million, in the far block | 3.3 | the greatest gathering of galaxies in our part of space ([Proust and others 2006](https://doi.org/10.1051/0004-6361:20052838)) |
| The void in Boötes, 700 million | 0.39 | [Kirshner and others 1987](https://doi.org/10.1086/165080) |

`tests/test_density.py` holds the file to these, and also tries the method on made-up skies: an even one must come out even, a hidden void must be found, and a part nobody looked at must not be called one. Space is alike on the large scale, so another test asks that far places are not emptier than near ones, nor the south than the north.

## Limits

- **Quasars are not counted**, and neither is the 2dF survey, though both are drawn. 2dF has single fields strewn about, and counted with them a third of its far sky came out as void.
- In the south the count is coarser than in the north: 6dF has 97,000 galaxies in it, DESI and SDSS have 730,000.

- **Galaxies are not everything.** Most matter is dark. It gathers in the same places, but less strongly, and voids are not wholly empty of it.
- Distances come from redshifts, so clusters are stretched along our line of sight and voids are squeezed a little.
- Only galaxies bright enough for the surveys are counted. Small faint ones may live in a void.
- The far block is coarse: a void under 100 million light years across cannot be seen in it.

## Terms

As the surveys': SDSS and DESI need a credit (both in `space.json`), and 2MRS a citation.
