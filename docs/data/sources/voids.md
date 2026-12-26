# Voids

Fetched 2026-12-26. Built by `python -m starsearch.mapdata.voids --cache DIR` into `web/public/data/space/voids.json` (809 voids, 128 kB).

Galaxies sit in walls and threads. Between them are vast rooms with almost nothing: the voids.

## What is in it

| `kind` | How many | From |
|---|---|---|
| `famous` | 3 | Local Void: [Tully and others 2019](https://iopscience.iop.org/article/10.3847/1538-4357/ab2597). Boötes Void: [Kirshner and others 1987](https://articles.adsabs.harvard.edu/pdf/1987ApJ...314..493K). Giant Void: [Kopylov and Kopylova 2002](https://www.aanda.org/articles/aa/pdf/2002/05/aa1614.pdf) |
| `near` | 20 | Pustilnik and others 2019, J/MNRAS/482/4329: voids within about 70 million light years |
| `survey` | 786 | Douglass and others 2023, J/ApJS/265/7: voids in the part of the sky the Sloan survey covered |

Each has `name`, `l`, `b`, `ly` (to its middle), `radius_ly`, `source`, and where our map can tell, `crowd`: how many galaxies it holds beside the same room around it. 0.2 means a fifth.

## Checked against our own map

The build counts the galaxies of our map inside each void and in a shell around it. In the middle one of the list, there are a fifth as many inside. **24 voids failed**, holding more than 0.8 of what surrounds them, and were left out. Five of those have names:

- the Hercules Void. It is real, but long and bent, and a ball in its place takes in the Hercules supercluster;
- the near ones in Taurus, Vela, Aquarius, and Cetus with Sculptor and Pisces.

Checked again the same day against the fuller list of galaxies in cubes, which came later: 801 of the 809 still pass, and the middle one holds 0.23 of what surrounds it. Eight from the survey list would now fail by a little (voids 574, 625, 701, 757, 906, 977, 992 and 1121). They are still in the file, because the address of a void is its place in the list and taking some out would move the others. Whoever builds it again should first give voids an address by name.

## How sure

- **A void has no edge.** Its radius is that of a ball with the same room inside. Another method gives another number.
- **The Local Void** has no middle in its paper. We give its emptiest spot, and the size from its length, width and height.
- **The Boötes Void is smaller here than in most books.** Its paper says 62 megaparsecs, for a universe that grows at 50 km/s per megaparsec. Today's value is 67.7, which makes it 46, or 150 million light years. The same paper gives 3,000 km/s from middle to rim, which agrees.
- **Between two lists, one hole may appear twice,** once as `near` and once as `survey`.
- **The Sculptor and Eridanus Voids are not here,** because the paper gives no middle for one and no size for the other.

## Terms

Tables at VizieR: free for scientific use, cite the authors.
