# ASAS-SN (All-Sky Automated Survey for Supernovae)

Checked 2026-12-13. A fact marked with a link was read on that page on that date. A
fact marked **not confirmed** comes from earlier knowledge. Live queries made on
2026-12-13 are recorded in [CONNECTIVITY.md](../CONNECTIVITY.md) and marked "observed"
where they settle a fact; a source page without such a note was not queried.

## In short

A network of small robotic telescopes that images the whole sky nightly. Its Sky Patrol
v2 service gives light curves for about 111 million targets through a web page and a
Python client. Good for bright and moderately bright stars across the whole sky, over
about a decade.

## Facts

| Item | Value | Source |
| --- | --- | --- |
| Run by | The ASAS-SN collaboration (Ohio State University leads; not confirmed) | Not confirmed |
| Sky and cadence | Whole sky, "with nightly cadence since late 2017"; survey began in late 2011 | [Sky Patrol v2 paper, arXiv:2304.03791](https://arxiv.org/abs/2304.03791v1), 2026-12-13 |
| Objects | "111 million targets" drawn from external catalogues | same |
| Band | V band in earlier years, g band since about 2018 | Not confirmed (the paper abstract names only V for the 2020 static release) |
| Depth | Roughly magnitude 17 to 18 | Not confirmed |
| Freshness | Photometry generally served "within an hour of observation" | [arXiv:2304.03791](https://arxiv.org/abs/2304.03791v1), 2026-12-13 |
| Access: Python | `pip install skypatrol`, then `from pyasassn.client import SkyPatrolClient`; cone search, query by ID list (including TIC IDs), and ADQL | [asas-sn/skypatrol on GitHub](https://github.com/asas-sn/skypatrol), 2026-12-13 |
| Volume per request | The client can retrieve "up to 1 million light curves, generally limited only by bandwidth" | [arXiv:2304.03791](https://arxiv.org/abs/2304.03791v1), 2026-12-13 |
| Account | Not stated | Not confirmed |
| Rate limits | Not stated | Not confirmed |
| Licence | Client code GPL-3.0. Data licence not stated | [GitHub](https://github.com/asas-sn/skypatrol), 2026-12-13 |
| Citation | Not stated on the pages read; cite the Sky Patrol v2 paper (Hart et al. 2023, not confirmed) | Not confirmed |

## Example query (not run)

```python
from pyasassn.client import SkyPatrolClient

client = SkyPatrolClient()
stars = client.query_list([25155310], catalog="stellar_main", id_col="tic_id", download=True)
```

## Identifiers and cross-matching

The client can query its `stellar_main` catalogue by TIC ID directly (the example on
the GitHub page uses `id_col='tic_id'`), which makes the TESS link simple.

## Pitfalls

- Large pixels (about 8 arcseconds, not confirmed): crowded fields blend.
- The switch from V to g changes the zero point; treat them as two light curves.
- The data licence is not stated. Ask before republishing light curves on the map.

## Role in Star Search

Second wave. A whole-sky, long-baseline complement to TESS for the brighter stars a map
visitor sees, and easy to link by TIC ID.
