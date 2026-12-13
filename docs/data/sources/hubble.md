# Hubble Space Telescope (HST)

Checked 2026-12-13. A fact marked with a link was read on that page on that date. A
fact marked **not confirmed** comes from earlier knowledge. Live queries made on
2026-12-13 are recorded in [CONNECTIVITY.md](../CONNECTIVITY.md) and marked "observed"
where they settle a fact; a source page without such a note was not queried.

## In short

NASA and ESA's optical and ultraviolet observatory, archived at MAST. Like JWST it is a
pointed telescope, so it is not a light-curve source for many stars. Its public data for
active instruments are on AWS.

## Facts

| Item | Value | Source |
| --- | --- | --- |
| Run by | NASA and ESA; archive and AWS copy managed by STScI | [AWS registry: STScI datasets](https://registry.opendata.aws/collab/stsci/), 2026-12-13 |
| In the cloud copy | Public data for active instruments: ACS, WFC3, COS, STIS, FGS; updated hourly | [MAST cloud page](https://outerspace.stsci.edu/x/GAPvCw), 2026-12-13 |
| Not in the cloud copy | Proprietary data, and retired instruments (FOC, FOS, GHRS, HSP, NICMOS, WFPC1, WFPC2) | same |
| Access | AWS `stpubdata` (`hst/` prefix, not confirmed), MAST portal, `astroquery.mast` | Prefix not confirmed |
| Licence | MAST terms; exact text on the HST registry page not read | Not confirmed |
| Exclusive access | Applies to new observations | Not confirmed |

## Example query (not run)

```python
from astroquery.mast import Observations

obs = Observations.query_criteria(obs_collection="HST", target_name="M13")
```

## Pitfalls

Data from retired instruments are only at MAST, not in the cloud copy.

## Role in Star Search

Leave out. The same case as JWST applies: a possible image for a star's page, not data
for matching.
