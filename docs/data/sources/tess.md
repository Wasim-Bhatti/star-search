# TESS (Transiting Exoplanet Survey Satellite), with the TESS Input Catalog

Checked 2026-12-13. A fact marked with a link was read on that page on that date. A
fact marked **observed** was seen in a live query on 2026-12-13, recorded in
[CONNECTIVITY.md](../CONNECTIVITY.md). A fact marked **not confirmed** comes from earlier knowledge and must be
checked before code depends on it.

## In short

NASA's all-sky survey satellite, archived at MAST (STScI). It is the light-curve source
the project was designed around, and the recommended first source for the matching
engine. Its 2-minute light curves are free on AWS with no account. The TESS Input
Catalog (TIC), which names every star TESS can see, is **not** in the AWS bucket.

## Facts

| Item | Value | Source |
| --- | --- | --- |
| Run by | NASA mission; archive and AWS copy managed by STScI (MAST) | [AWS registry: TESS](https://registry.opendata.aws/mast-tess/), 2026-12-13 |
| What it holds | Light curves, target pixel files, full-frame images (FFIs), co-trending basis vectors, collateral pixel files, image cubes, most validation files | [MAST: Data Collections on the Cloud](https://outerspace.stsci.edu/x/GAPvCw) (page updated 2025-07-28), read 2026-12-13 |
| Not in the cloud copy | Most engineering data and **all target catalogs** (so no TIC on AWS) | same |
| Sky coverage | Nearly all-sky, observed in ~27-day sectors | Not confirmed (sector length matches `docs/learning/STUDY.md`) |
| Time coverage | Since 2018. Sector 108 began Cycle 9 (2026-09-07 to 2026-10-05). Sector 111 runs 2026-11-26 to 2026-12-22. The schedule is published to sector 134 (2028-08-16 to 2028-09-13, Cycle 10) | [TESS Science Support Center: sectors](https://heasarc.gsfc.nasa.gov/docs/tess/sector.html), 2026-12-13 |
| Cadences | 2 minutes observed (median step 2.000 min; header TIMEDEL 0.00138889 d). 20-second targets and FFI cadences (30 min, then 10 min, then 200 s): not confirmed | 2-minute: observed, [CONNECTIVITY.md](../CONNECTIVITY.md) |
| Objects and volume | One 2-minute light curve file: 2,039,040 bytes, 20,076 rows over 27.88 days (TIC 25155310, sector 1). The cloud copy holds sectors 1 to 109 plus a special `s1751`. Targets per sector: not counted | Observed, [CONNECTIVITY.md](../CONNECTIVITY.md) |
| Kinds of data | Light curves (HDU 1 `LIGHTCURVE`: TIME, SAP and PDCSAP flux with errors, background, QUALITY, centroids, pointing), an aperture image (HDU 2), target pixel files, data-validation reports, FFIs | Observed for one star, [CONNECTIVITY.md](../CONNECTIVITY.md) |
| Access: cloud | S3 bucket `stpubdata`, prefix `tess/`, region `us-east-1`, ARN `arn:aws:s3:::stpubdata/tess`, updated monthly, SNS topic for new data | [AWS registry: TESS](https://registry.opendata.aws/mast-tess/), 2026-12-13 |
| Access: cloud lag | Most products reach the cloud within an hour of MAST; large TESS image cubes can take a day or two | [MAST cloud page](https://outerspace.stsci.edu/x/GAPvCw), 2026-12-13 |
| Access: bulk | cURL scripts per sector (FFI, target pixel, light curve, DV), per guest-investigator programme, plus TIC and CTL catalogues as full CSV files | [MAST TESS bulk downloads](https://archive.stsci.edu/tess/bulk_downloads.html) (last modified 2026-10-16), read 2026-12-13 |
| Access: Python | `astroquery.mast`; `lightkurve`; `lksearch` 1.2.1 (2025-02-25), a stand-alone version of lightkurve's search whose `download` defaults to AWS since v1.0 | [lksearch on PyPI](https://pypi.org/project/lksearch/), 2026-12-13 |
| Account or token | None for the AWS copy ("No AWS account required") | [AWS registry: TESS](https://registry.opendata.aws/mast-tess/), 2026-12-13 |
| Rate limits | None stated on the pages read | Not confirmed |
| Licence | "Public domain. Attribution required for refereed scientific papers." | [AWS registry: TESS](https://registry.opendata.aws/mast-tess/), 2026-12-13 |
| Acknowledgement | MAST asks for a standard acknowledgement and data DOI in papers | Not confirmed: exact wording to be copied from MAST before first public release |

## The S3 key layout

`src/starsearch/data/tess.py` uses this layout for one star's 2-minute light curve:

```
s3://stpubdata/tess/public/tid/s0001/0000/0000/2515/5310/
     tess2018206045859-s0001-0000000025155310-0120-s_lc.fits
```

**Observed 2026-12-13: correct.** Listing that prefix returned 12 objects, among them
the `_lc.fits` file named above, a `_tp.fits` target pixel file (49 MB) and several
data-validation files (`_dvr.pdf`, `_dvt.fits`, ...). Only one key ends in `_lc.fits`.
See [CONNECTIVITY.md](../CONNECTIVITY.md). The connectivity check re-tests it on every run.

## TESS Input Catalog (TIC)

| Item | Value | Source |
| --- | --- | --- |
| What it is | The catalogue of every star TESS might observe; the TIC ID is the name a TESS light curve uses | `docs/reference/glossary.md` |
| Version and size | The row for TIC 25155310 reports `version` 20190415 and `typeSrc` tmgaia2 (built from 2MASS and Gaia DR2). Name "v8.2" and the total of about 1.7 billion: not confirmed | Version field observed, [CONNECTIVITY.md](../CONNECTIVITY.md) |
| Access | The MAST API, `POST https://mast.stsci.edu/api/v0/invoke` with service `Mast.Catalogs.Filtered.Tic`, no account: one row of 125 columns (RA, Dec, Tmag, distance with error, parallax, Teff, radius, proper motion, Gaia DR2, TYC and 2MASS IDs). Full CSV files from MAST bulk downloads. `astroquery.mast.Catalogs` wraps the same service (not run) | API: observed, [CONNECTIVITY.md](../CONNECTIVITY.md). Bulk: [MAST TESS bulk downloads](https://archive.stsci.edu/tess/bulk_downloads.html), 2026-12-13 |
| Not on AWS | "all target catalogs" are excluded from the cloud copy | [MAST cloud page](https://outerspace.stsci.edu/x/GAPvCw), 2026-12-13 |

## Example queries

Run on 2026-12-13 (results in `CONNECTIVITY.md`):

```bash
curl "https://stpubdata.s3.amazonaws.com/?list-type=2&prefix=tess/public/tid/s0001/0000/0000/2515/5310/"
curl --data-urlencode 'request={"service":"Mast.Catalogs.Filtered.Tic","format":"json","params":{"columns":"ID,ra,dec,Tmag,GAIA","filters":[{"paramName":"ID","values":["25155310"]}]}}' https://mast.stsci.edu/api/v0/invoke
```

In the project's own code (run, through `python -m pytest -m network`):

```python
from starsearch.data.tess import load_light_curve

lc = load_light_curve(sector=1, tic_id=25155310)  # 18,278 good points
```

Not run:

```bash
aws s3 ls --no-sign-request s3://stpubdata/tess/
```

```python
from astroquery.mast import Catalogs

tic = Catalogs.query_object("TIC 25155310", radius=0.001, catalog="TIC")
```

## Identifiers and cross-matching

- **TIC ID** names every TESS light curve.
- The TIC carries the Gaia DR2 source ID, HIP, TYC and 2MASS IDs (observed for one
  star: Gaia, TYC and 2MASS present, HIP empty). That is the bridge from TESS to Gaia, to the bright-star catalogues
  used by the map, and, by position, to VSX labels.
- Gaia DR2 IDs are not the same as DR3 or DR4 IDs. Moving between Gaia releases needs
  Gaia's own neighbourhood tables (not confirmed today).

## Pitfalls

- **Example star.** TIC 25155310, used in every check and test, is WASP-126, a
  planet host (SIMBAD and VSX, 2026-12-13). Its light curve has transits in it.
- **The 2-minute sample is chosen by proposers**, not drawn at random. Bright stars,
  planet hosts and popular variable classes are over-represented. Twins found among
  2-minute targets reflect that bias. FFI light curves (below) are the fix.
- A star can appear in several sectors, sometimes years apart. "One star, one sector"
  is a deliberate simplification.
- 27 days limits the periods we can see: a star needs two full cycles in a sector, so
  periods longer than about 13 days are poorly measured from one sector.
- Quality flags must be applied. Ignoring them lets spacecraft events look like stellar
  dips.
- Neighbouring stars blend into the same pixels (TESS pixels are large: not confirmed
  today), so a light curve can carry a neighbour's variability.

## High-level light curves from FFIs

These are on AWS as separate datasets and cover far more stars than the 2-minute
targets: **TESS-SPOC** (FFI target pixel files and light curves), **QLP** (MIT
Quick-Look Pipeline) and **TGLC** (PSF light curves that use Gaia DR3 as priors).
Listed in the [AWS registry for STScI](https://registry.opendata.aws/collab/stsci/),
read 2026-12-13. Their cadence, depth and star counts: not confirmed.

## Role in Star Search

First source for the matching engine. Start with 2-minute SPOC light curves from one
sector, as Tool 1 already plans. Add an FFI product (TESS-SPOC or QLP) when the sample
must be less biased.
