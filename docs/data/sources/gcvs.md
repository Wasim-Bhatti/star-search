# GCVS (General Catalogue of Variable Stars)

Checked 2026-12-13. A fact marked with a link was read on that page on that date. A
fact marked **not confirmed** comes from earlier knowledge. Live queries made on
2026-12-13 are recorded in [CONNECTIVITY.md](../CONNECTIVITY.md) and marked "observed"
where they settle a fact; a source page without such a note was not queried.

## In short

The official list of named variable stars (the names like "RR Lyrae" and "Delta
Cephei"), kept by the Sternberg Astronomical Institute in Moscow with the Institute of
Astronomy of the Russian Academy of Sciences. It is smaller and more carefully curated
than VSX, and the source of the classic names a map visitor might recognise.

## Facts

| Item | Value | Source |
| --- | --- | --- |
| Version | GCVS 5.1; HEASARC lists a "June 2022 Version" | GCVS 5.1 paper title and HEASARC title from search results, 2026-12-13; contents not read |
| Size | About 58,000 stars | Not confirmed |
| Access | https://www.sai.msu.ru/gcvs/ ; VizieR `B/gcvs` (directory https://cdsarc.cds.unistra.fr/ftp/B/gcvs); HEASARC `gcvs` table | URLs from search results, 2026-12-13; contents not read |
| Licence | Not stated in what was read | Not confirmed |
| Citation | Samus et al. 2017, Astronomy Reports 61, 80 (GCVS 5.1) | Not confirmed |

## Example query (not run)

```python
from astroquery.vizier import Vizier

gcvs = Vizier(row_limit=-1).get_catalogs("B/gcvs")
```

## Pitfalls

GCVS names are also carried by VSX and SIMBAD, so for this project GCVS is rarely
needed on its own.

## Role in Star Search

Leave out as a separate source. Its names reach us through VSX and SIMBAD.
