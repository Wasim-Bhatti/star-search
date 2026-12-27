# The dust near us, in finer steps

Fetched and built on 2026-12-26 by `python -m starsearch.mapdata.dustnear --space web/public/data/space --cache DIR` into `web/public/data/space/dust/` (9.3 MB in 16 files, one minute once the source is there). The page fetches it once somebody flies within 9,000 light years of the Sun, and not on small screens (`web/src/lib/space/finedust.ts`). Only the glow and the dark lanes of our galaxy use it: how much a single star is dimmed is still worked out from the wide map, at both ends of the sum. Round it and beyond it the wide map stays in use: [dust.md](dust.md).

## What is in it

[Edenhofer, Zucker and others 2024](https://doi.org/10.1051/0004-6361/202347628), A&A 685, A82. Data: [Zenodo 10658339](https://doi.org/10.5281/zenodo.10658339), file `mean_and_std_healpix.fits` (3.3 GB). We use the average of their twelve possible maps.

| | The wide map | This one |
|---|---|---|
| Reaches | 9,800 light years to each side, 1,300 up and down | 4,040 to each side, 1,260 up and down |
| One step | 65 light years | 16 |
| Densest place | cut at 0.032 magnitudes per parsec | cut at 0.1 (57 places of 38 million) |

We multiplied each number by 2.8, which turns their unit into magnitudes of green light (their section 7), and averaged it over a cube of 5 parsecs.

## How sure

Zucker and others 2020 ([VizieR J/A+A/633/A51](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=J/A+A/633/A51)) measured the distances of clouds one by one. 241 of their directions lie in our block. We looked for the densest place along each.

| | The wide map | This one |
|---|---|---|
| Half of the clouds are closer to the measured distance than | 24 parsecs | 21 parsecs |
| Within 15% of it | 76% | 80% |
| Density of the cloud's core | 1 | 4.5 times as much |

So clouds stand about where they stood. What is new is their shape: thin and dense, no longer smeared out.

## Limits

- **True cores are denser still.** The authors believe that their map says too little for dense clouds, since the stars behind them are too faint to be seen. Our averaging over 16 light years adds to that.
- **Shells round the Sun are suspect.** The authors warn of anything that lies exactly on a sphere round us.
- Within 69 parsecs of the Sun they give nothing, as it is known to be nearly empty. There, at the outer rim and at the top and bottom, our block goes over into the wide map, so that no edge shows.
- Along a whole line of sight it has about a third more dust than the wide map (middle of 241 lines). Whoever takes dust out of a star's brightness and puts it back must use the same map for both.

## The files

`index.json`: step, numbers along a side (32), bricks each way (16 x 16 x 5), half the size in parsecs, the top value, how many bricks each file holds, and for each brick `[x, y, z, file, place in the file, densest byte]`. A brick that is not listed holds next to nothing.

`0.bin` to `15.bin`: gzip, each one square of 4 x 4 bricks, all five high. A brick is 32 x 32 x 32 bytes, x running fastest, then y, then z (along our galaxy's own axes, as in `dust.bin`). One byte is 255 times the root of density over the top value. Neighbours share one layer.

## Terms

CC BY 4.0, by Zenodo's record. The credit is in `index.json`.
