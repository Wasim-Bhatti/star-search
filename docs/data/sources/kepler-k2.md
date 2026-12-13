# Kepler and K2

Checked 2026-12-13. A fact marked with a link was read on that page on that date. A
fact marked **not confirmed** comes from earlier knowledge. Live queries made on
2026-12-13 are recorded in [CONNECTIVITY.md](../CONNECTIVITY.md) and marked "observed"
where they settle a fact; a source page without such a note was not queried.

## In short

NASA's Kepler mission stared at one patch of sky for about four years; its second life,
K2, pointed at a series of fields along the ecliptic. Both are finished and frozen at
MAST and on AWS. Kepler gives the longest, most even light curves of any source here,
but only for one small region of sky.

## Facts

| Item | Value | Source |
| --- | --- | --- |
| Run by | NASA; archived by STScI (MAST) | [AWS registry: STScI datasets](https://registry.opendata.aws/collab/stsci/), 2026-12-13 |
| What it holds (Kepler) | "Brightness data for over 180,000 stars at 30-minute cadence" | same |
| What it holds (K2) | "Photometry from the K2 mission's 20 ecliptic pointings" | same |
| In the cloud copy | Light curves, target pixel files, full-frame images | [MAST cloud page](https://outerspace.stsci.edu/x/GAPvCw), 2026-12-13 |
| Not in the cloud copy | Validation files, engineering data, collateral pixel files, co-trending basis vectors, target catalogs; Kepler also excludes planet-search pipeline outputs | same |
| Updates | Frozen: the missions are complete | same |
| Time coverage | Kepler 2009 to 2013; K2 2014 to 2018 | Not confirmed |
| Cadences | 30-minute long cadence and 1-minute short cadence | 30-minute: verified above; 1-minute: not confirmed |
| Access | AWS `stpubdata` (`kepler/` and `k2/` prefixes, `us-east-1`); MAST portal; `lightkurve`, `lksearch`, `astroquery.mast` | Bucket prefixes: not confirmed. `lksearch` covers Kepler and K2: [PyPI](https://pypi.org/project/lksearch/), 2026-12-13 |
| Account | None for the AWS copy | Not confirmed for these two prefixes; true for TESS and JWST in the same bucket |
| Licence | Same MAST terms as TESS ("Public domain. Attribution required for refereed scientific papers.") | Not confirmed for Kepler's own registry page |

## Example query (not run)

```python
import lightkurve as lk

search = lk.search_lightcurve("KIC 8462852", mission="Kepler", cadence="long")
lc = search.download_all().stitch()
```

## Identifiers and cross-matching

KIC ID for Kepler, EPIC ID for K2. Both are cross-matched to the TIC and to Gaia in
published tables (not confirmed today). Positional cross-match also works.

## Pitfalls

- One field of view (Kepler) and twenty short campaigns (K2). Not useful for a whole-sky
  map, only as a deep sample.
- Quarterly rotations in Kepler shift stars between detectors; stitching quarters
  needs care.
- K2 light curves carry a strong six-hour drift from the thruster firings (not confirmed
  today) and need extra cleaning.

## Role in Star Search

Second wave. The best data in this catalogue for long periods and subtle variability,
and a strong test set: does the engine find the same twins in Kepler that it finds in
TESS for stars observed by both?
