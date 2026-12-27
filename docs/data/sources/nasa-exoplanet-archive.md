# NASA Exoplanet Archive

Checked 2026-12-13. A fact marked with a link was read on that page on that date. A
fact marked **not confirmed** comes from earlier knowledge. Live queries made on
2026-12-13 are recorded in [CONNECTIVITY.md](../CONNECTIVITY.md) and marked "observed"
where they settle a fact; a source page without such a note was not queried.

## In short

The NASA archive of confirmed exoplanets and candidates, run by NExScI at Caltech/IPAC.
It tells us which stars host known planets, and lists TESS Objects of Interest (TOIs).
Useful for the map ("this star has planets") and for flagging transits in light curves,
not for matching itself.

## Facts

| Item | Value | Source |
| --- | --- | --- |
| Run by | NASA Exoplanet Science Institute (NExScI), Caltech/IPAC | Not confirmed |
| Access: TAP | `https://exoplanetarchive.ipac.caltech.edu/TAP` for clients; `.../TAP/sync?query=` for a browser | [Using TAP](https://exoplanetarchive.ipac.caltech.edu/docs/TAP/usingTAP.html), 2026-12-13 |
| Tables | `ps` (planetary systems), `pscomppars` (one composite row per planet), `toi`, `stellarhosts`, `keplerstellar` and others | same |
| Formats | votable (default), ipac, json, tsv, csv | same |
| Python | `astroquery.ipac.nexsci.nasa_exoplanet_archive` | Not confirmed |
| Account | None | Not confirmed |
| Rate limits | None stated | [Using TAP](https://exoplanetarchive.ipac.caltech.edu/docs/TAP/usingTAP.html), 2026-12-13 |
| Licence | Not stated on the page read | Not confirmed |
| Citation | Cite the archive's data DOI, listed at `https://exoplanetarchive.ipac.caltech.edu/docs/doi.html` | [Using TAP](https://exoplanetarchive.ipac.caltech.edu/docs/TAP/usingTAP.html), 2026-12-13 |
| Size | 6,477 rows in `pscomppars` (one per planet) | Observed 2026-12-13, [CONNECTIVITY.md](../CONNECTIVITY.md) |

## Example query (run 2026-12-13, with `where hostname='WASP-126'` added)

```
https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=select+hostname,tic_id,sy_pnum,ra,dec+from+pscomppars&format=csv
```

(Run 2026-12-13 for WASP-126: `tic_id` is a string such as "TIC 25155310", and
`gaia_dr3_id` exists too. See CONNECTIVITY.md.)

## Identifiers and cross-matching

Host star names, TIC IDs, Gaia IDs and positions (not confirmed); TOIs are keyed by TIC
ID.

## Pitfalls

- `ps` has one row per published solution, so a planet appears many times. Use
  `pscomppars` for one row per planet.
- A weight can be only a limit: `pl_bmasselim` is 1 for "not heavier than" and -1 for "not
  lighter than". The number itself looks like any other (see [far-planets.md](far-planets.md)).
- Transits in a light curve make planet hosts look alike to a matching engine. Known
  hosts should be flagged so their twins are not just "other stars with planets".

## Role in Star Search

Second wave: a "has planets" badge on the map, and a flag for the engine.
