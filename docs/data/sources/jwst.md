# JWST (James Webb Space Telescope)

Checked 2026-12-13. A fact marked with a link was read on that page on that date. A
fact marked **not confirmed** comes from earlier knowledge. Live queries made on
2026-12-13 are recorded in [CONNECTIVITY.md](../CONNECTIVITY.md) and marked "observed"
where they settle a fact; a source page without such a note was not queried.

## In short

The infrared observatory run by NASA with ESA and CSA, archived at MAST. Its public
data are on AWS, updated hourly, with no account. It is a pointed telescope with small
fields of view, used for deep images and spectra of chosen targets. **It is not a
source of light curves for many stars**, so it does not feed the matching engine. It
can earn a place on a star's page.

## Facts

| Item | Value | Source |
| --- | --- | --- |
| Run by | NASA, ESA, CSA; archive and AWS copy managed by STScI | [AWS registry: JWST](https://registry.opendata.aws/jwst), 2026-12-13 |
| What it holds (cloud) | "JWST Public Data files" | same |
| Access: cloud | `arn:aws:s3:::stpubdata/jwst`, region `us-east-1`, `aws s3 ls --no-sign-request s3://stpubdata/jwst/`, updated hourly, SNS topic for new data | same |
| Account | None for the AWS copy | same |
| Licence | "Public domain. Attribution required for refereed scientific papers." | same |
| Exclusive access | Most data are private to the proposing team for a period that "depends in part upon the type of observing program"; "Some programs, whether by policy or choice, have a zero-length EAP." The length per programme type is set in each cycle's Call for Proposals | [JWST docs: Exclusive Access Period](https://jwst-docs.stsci.edu/accessing-jwst-data/exclusive-access-period), 2026-12-13. Length in months: **not confirmed** (the pages read did not show it) |
| Related data set | JADES, a JWST deep-field imaging and spectroscopy survey, is on AWS as its own data set | [AWS registry: STScI datasets](https://registry.opendata.aws/collab/stsci/), 2026-12-13 |
| Time coverage | Science operations since 2022 | Not confirmed |
| Volume | Not stated | Not confirmed |
| Access: Python | `astroquery.mast.Observations` with `obs_collection="JWST"` | Not confirmed |
| Rate limits | None stated on the pages read | Not confirmed |

## Example query (not run)

```python
from astroquery.mast import Observations

obs = Observations.query_criteria(
    obs_collection="JWST", target_name="TRAPPIST-1", dataproduct_type="timeseries"
)
```

## What JWST is and is not useful for here

- **Not useful for matching.** The engine needs light curves for thousands of stars on
  a common footing. JWST observes chosen targets for hours, mostly faint or distant
  ones, and its time-series work is spectroscopy of individual transiting planets. Its
  data would add a handful of stars, each measured differently.
- **Useful for a star's page.** For famous stars and their planets (for example
  planet hosts that TESS also watched), a JWST image or spectrum is a strong "what
  does it look like up close" moment for a visitor. The public outreach images published
  by the mission are a separate source with their own usage terms (not confirmed).
- **Useful as a story.** "This star was also studied by Webb" is a link from the map to
  the wider science, cheap to add once a star page exists.

## Identifiers and cross-matching

Observations are indexed by programme, observation and target name, with sky
coordinates. Linking to our stars is by position (a cone search around the star), not
by a shared ID.

## Pitfalls

- Data within their exclusive access period are not in the public bucket.
- Target names are free text set by proposers; search by coordinates.
- Files are large and specialised (calibrated cubes, multi-extension FITS).

## Role in Star Search

Leave out of the first set and the second wave for the engine. Consider for star pages
once the map shows individual stars.
