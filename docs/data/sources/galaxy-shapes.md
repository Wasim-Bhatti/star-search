# Shapes of 88,875 more galaxies

Fetched 2026-12-26. Built by `python -m starsearch.mapdata.galaxyshapes --cache DIR` into `web/public/data/space/cosmos-shapes.bin` and `cosmos-who.bin` (together 1 MB, 78,244 galaxies). It also fills gaps in `shapes.bin`: 10,631 galaxies that we have by name had no width there, and 39,737 of 55,933 have one now. `space.py` writes `shapes.bin` anew, so run this after it.

Half a million galaxies on our map were points: the surveys they come from say where they are, not what they look like. **HyperLEDA** ([VizieR VII/237](https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=VII/237), Paturel and others 2003) lists the width, the flatness and the direction of the long side of 939,544 galaxies, but not how far they are. Put together, they give a true size and tilt.

## What is in it

Row by row, the two files are about the same galaxy.

| File | Per galaxy |
|---|---|
| `cosmos-who.bin` | 8 bytes: u32 row in `cosmos.bin`, u32 PGC number (its name in HyperLEDA: "PGC 13179") |
| `cosmos-shapes.bin` | 5 bytes, as in `shapes.bin`: axis x, y, z, radius, kind |

The kind is known for 11,802 of them. For the other 66,442 the last byte is 0, and any arms we draw there are a guess.

## What was left out

- **A match farther than 20 seconds of arc.** That is about the step in which our file stores a place. A wrong galaxy lies so close by chance about once in 500.
- **A flat galaxy whose long side has no direction in the list.** We would have to make up which way it leans.
- **A radius over 250,000 light years.** Hardly any galaxy is that wide, so it is a sign of a wrong match.
- **The farther of two points on one galaxy.**
- **A point within 40 seconds of arc of a galaxy we have by name**, 13,423 of them. Most are that same galaxy at another distance, because one distance was judged from the redshift and the other measured. With a shape on both it would stand in space twice. The named one has the shape; the point stays a point.

## How sure

- The width is where the galaxy fades to 25 magnitudes to a square second of arc. Its faint outskirts reach farther.
- A photograph cannot tell the near side of a disc from the far one. We pick one, always by the same rule.
- Most far galaxies on the map still have no shape, because HyperLEDA's list of 2003 ends near magnitude 18.

## The Siena Galaxy Atlas

It measured 383,620 large galaxies anew on sharper pictures. It is not at VizieR, only on a site this workspace may not open yet. When it can, it should replace HyperLEDA where both have a galaxy.

## Terms

VizieR: free for scientific use, cite the authors. The credit is in `space.json` already.
