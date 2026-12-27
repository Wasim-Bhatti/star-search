# Names of planets and their stars

Made 2026-12-26 by `python -m starsearch.mapdata.planetnames --cache ...` into `web/public/data/map/planet-names.json` (32 KB). The first run asks NASA about 554 star systems, some 15 minutes with three questions at once; later runs use the cache.

| Item | Value | Source |
|---|---|---|
| What we ask | Every name of a star with planets and of the planets round it | NASA Exoplanet Archive, [lookup service](https://exoplanetarchive.ipac.caltech.edu/docs/sysaliases.html) |
| Official names | Accepted by the International Astronomical Union in its rounds of 2015, 2019 and 2022 | [NameExoWorlds](https://www.nameexoworlds.iau.org/), through NASA's archive |
| Credit | "This research has made use of the NASA Exoplanet Archive", as for the planets themselves | [nasa-exoplanet-archive.md](nasa-exoplanet-archive.md) |

## The file

| Part | Key | What it holds |
|---|---|---|
| `planets` | The planet's name as in our lists | `official` ("Dimidium"), `spelled` ("51 Pegasi b"). Either may be missing |
| `stars` | The number of a near star, as in `planets.json` | `name`, the one people know ("HR 8799"), and `also`, up to four others to search by |
| `hosts` | The name of a far star, as in `systems.json` | Its official name ("Hunor") |

`stars` has the 261 near stars with planets that our map calls by a HIP number. Six of them keep it, because no better name is known. With them stand 28 famous stars whose names are written by hand in `KNOWN` ("Tau Ceti", "Kapteyn's Star", "P Cygni"), three of which were among the 261. That makes 286.

## What to know

- The archive does not mark which name is official. We take the only one without a digit that is no catalogue name. 131 of the 160 were also found in Wikipedia's list of the union's names, matched by star and period, and all agree. The other 29 are in NASA's answer alone.
- Four are spelled with other accents at NASA. The builder has the union's spelling.
- Wikipedia's list has the periods of Perwana (HD 99109 b) and Jebus (HAT-P-23 b) the wrong way round (read 2026-12-26). NASA's names are right.
- Only far stars whose planets have an official name were asked about. The other 4,109 keep the name that our list has.
