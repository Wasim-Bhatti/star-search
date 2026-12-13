# ZTF (Zwicky Transient Facility)

Checked 2026-12-13. A fact marked with a link was read on that page on that date. A
fact marked **not confirmed** comes from earlier knowledge. Live queries made on
2026-12-13 are recorded in [CONNECTIVITY.md](../CONNECTIVITY.md) and marked "observed"
where they settle a fact; a source page without such a note was not queried.

## In short

A wide-field camera on the Palomar 48-inch telescope that has swept the northern sky
every few nights since 2018. Its data are served by IRSA at Caltech/IPAC, with public
releases every few months. It gives light curves for far fainter stars than TESS, over
years, but with gaps of days between points.

## Facts

| Item | Value | Source |
| --- | --- | --- |
| Run by | Caltech with partners; supported by the US National Science Foundation; operations by COO, IPAC and UW | [IRSA: ZTF](https://irsa.ipac.caltech.edu/Missions/ztf.html), 2026-12-13 |
| Latest public release | **DR24, dated 2026-01-22** | same |
| Time coverage | Survey started 2018-03-17 | same |
| Filters | ZTF g, r, i | same |
| Sky coverage | Northern sky, down to about declination −30° | Not confirmed |
| Cadence and depth | About every two to three nights per field; about magnitude 20.5 | Not confirmed |
| Objects and volume | Not stated on the pages read | Not confirmed |
| Kinds of data | Light curves, images, cutouts, object tables | [IRSA: ZTF](https://irsa.ipac.caltech.edu/Missions/ztf.html), 2026-12-13 |
| Access: light curve API | `https://irsa.ipac.caltech.edu/cgi-bin/ZTF/nph_light_curves`; cone radius up to 0.1667° (10 arcmin); formats VOTABLE, IPAC_TABLE, HTML, CSV, TSV | [ZTF light curve API](https://irsa.ipac.caltech.edu/docs/program_interface/ztf_lightcurve_api.html), 2026-12-13 |
| Access: bulk and cloud | Parquet bulk download of objects and light curves; **HATS Parquet catalogues on AWS S3**; Zubercal recalibrated photometry in Parquet | [IRSA: ZTF](https://irsa.ipac.caltech.edu/Missions/ztf.html), 2026-12-13 |
| Fair use | For "more than about 1000" light curves, use the HATS route instead of the API | [ZTF light curve API](https://irsa.ipac.caltech.edu/docs/program_interface/ztf_lightcurve_api.html), 2026-12-13 |
| Account | Not needed for public releases; the collection named `ztf` (partnership data) needs a login | same |
| Licence and acknowledgement | Not stated on the pages read. ZTF asks for a standard acknowledgement and survey papers to be cited | Not confirmed |

**Inconsistency found.** The API page says the default collection is "the most recent
public release" and also that public data is "currently dr18". The mission page lists
DR24. Pin the release explicitly (`COLLECTION=ztf_dr24`, not confirmed) rather than
relying on the default. Only the last five releases are kept online through the API.

## Example query (run 2026-12-13)

```
https://irsa.ipac.caltech.edu/cgi-bin/ZTF/nph_light_curves?POS=CIRCLE%20298.0025%2029.87147%200.0014&BANDNAME=g&FORMAT=csv
```

## Identifiers and cross-matching

ZTF light curves are per field, CCD, quadrant and filter, each with its own object ID,
so one star can have several light curves. Match to our stars by position.

## Pitfalls

- Bright stars (roughly brighter than magnitude 12 to 13, not confirmed) saturate. The
  overlap with TESS 2-minute targets is the faint end of TESS.
- Several light curves per star (one per field and filter) must be merged.
- Daily gaps mean periods near one day alias badly.

## Role in Star Search

Second wave. The natural partner to TESS for fainter stars and for periods longer than
a sector. Use the HATS copy on AWS for anything beyond a few hundred stars.

## Observed on 2026-12-13

The example query above answered with HTTP 200 after **151 seconds** (the first attempt
timed out at 90 seconds): 1,733 g-band points in three separate light curves from fields
686 and 1684, from 2018-03-27 to September 2025. Columns include `oid`, `mjd`, `mag`,
`magerr`, `catflags`, `filtercode`, `field`, `ccdid`, `qid` and `limitmag`. This confirms
the "several light curves per star" pitfall and shows the API is too slow for more than
a handful of stars; use the HATS copy for bulk work. See [CONNECTIVITY.md](../CONNECTIVITY.md).
