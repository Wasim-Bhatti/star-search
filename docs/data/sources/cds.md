# CDS Strasbourg: SIMBAD, VizieR and the X-Match service

Checked 2026-12-13. A fact marked with a link was read on that page on that date. A
fact marked **not confirmed** comes from earlier knowledge. Live queries made on
2026-12-13 are recorded in [CONNECTIVITY.md](../CONNECTIVITY.md) and marked "observed"
where they settle a fact; a source page without such a note was not queried.

## In short

The Strasbourg astronomical Data Centre (CDS) runs the three services astronomers use
to name things and join catalogues. **SIMBAD** answers "what is this star called and
what is known about it". **VizieR** hosts tens of thousands of published catalogues,
including VSX, GCVS, Hipparcos, Tycho-2 and the Yale Bright Star Catalogue, all queryable
the same way. **X-Match** joins a list of positions against any VizieR catalogue. CDS
also runs the HiPS sky imagery and Aladin Lite (see `sky-imagery.md`).

## Facts

| Item | Value | Source |
| --- | --- | --- |
| Run by | CDS, Université de Strasbourg and CNRS | Not confirmed |
| SIMBAD mirrors | `simbad.cds.unistra.fr` and `simbad.harvard.edu` | [astroquery SIMBAD docs](https://docs.astropy.org/projects/astroquery/en/latest/simbad/simbad.html), 2026-12-13 |
| SIMBAD fair use | "If you spam the server with more that ~5-10 queries per second you will be blacklisted for up to an hour." Send lists to `query_objects` or `query_region` instead of looping | same |
| SIMBAD access | Web; TAP with ADQL (`Simbad.query_tap`); `astroquery.simbad` | same |
| VizieR access | Web; TAPVizieR (`tapvizier.cds.unistra.fr`); `astroquery.vizier`; the `cdsclient` scripts for large tables | TAPVizieR and cdsclient URLs from search results, 2026-12-13; pages not read |
| VizieR usage rules | Each catalogue has a "Rules of usage" page; cite the catalogue's original paper | Page exists ([example](https://vizier.cds.unistra.fr/viz-bin/cite/IX/56)); text not read. Not confirmed |
| X-Match | Upload a table of positions, choose a catalogue and radius; `astroquery.xmatch` | Not confirmed |
| Account | None | Not confirmed |
| Licence | CDS services are free for research; content licences follow each catalogue | Not confirmed |
| SIMBAD credit | "This research has made use of the SIMBAD database, CDS, Strasbourg Astronomical Observatory, France" and Wenger et al. 2000 | Not confirmed |

## Example queries (not run)

```python
from astroquery.simbad import Simbad

Simbad.query_objects(["Betelgeuse", "Algol", "Delta Cephei"])
Simbad.query_tap("SELECT TOP 10 main_id, ra, dec FROM basic WHERE otype = 'EB*'")
```

```python
from astropy import units as u
from astroquery.xmatch import XMatch

result = XMatch.query(
    cat1=my_table, cat2="vizier:B/vsx/vsx", max_distance=3 * u.arcsec, colRA1="ra", colDec1="dec"
)
```

## Identifiers and cross-matching

SIMBAD's identifier table lists every known name of a star (HD, HIP, TIC, Gaia, Bayer,
proper name). That makes it the best way to turn a TIC ID into the name a visitor knows,
one star at a time.

## Pitfalls

- The rate limit is real: looping SIMBAD over thousands of stars gets the project
  blocked. Use TAP or X-Match for bulk work and cache the results.
- Positions in different catalogues are at different epochs. For nearby, fast-moving
  stars a 3-arcsecond match can miss; apply proper motion first.

## Role in Star Search

First set as a service, not a stored source: names for star pages and the bulk join
between TESS stars and VSX. Cache everything we fetch.

## Observed on 2026-12-13

- **SIMBAD at CDS was unavailable**: `https://simbad.cds.unistra.fr/simbad/sim-tap/sync`
  and `https://simbad.cds.unistra.fr/simbad/` returned 404 with a "This page is
  currently unavailable" page.
- **The Harvard mirror worked**: the same ADQL at
  `https://simbad.harvard.edu/simbad/sim-tap/sync` returned every identifier of TIC
  25155310, which SIMBAD knows as **WASP-126**.
- **TAPVizieR** (`tapvizier.cds.unistra.fr`) reset the connection twice from this
  machine. The **CfA VizieR mirror** answered an ASU-TSV query on `B/vsx/vsx` at once.
- **CDS's HiPS server** (`alasky.cds.unistra.fr`) and the Aladin Lite script were up.
- Lesson for code: list mirrors and fall back to them (the connectivity check does this
  for VizieR). Results in [CONNECTIVITY.md](../CONNECTIVITY.md).
