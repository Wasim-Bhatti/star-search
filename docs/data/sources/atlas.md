# ATLAS (Asteroid Terrestrial-impact Last Alert System)

Checked 2026-12-13. A fact marked with a link was read on that page on that date. A
fact marked **not confirmed** comes from earlier knowledge. Live queries made on
2026-12-13 are recorded in [CONNECTIVITY.md](../CONNECTIVITY.md) and marked "observed"
where they settle a fact; a source page without such a note was not queried.

## In short

A NASA-funded asteroid-warning survey run by the University of Hawaii, with telescopes
in both hemispheres that cover the whole sky every night or two. Two routes are useful:
a published catalogue of 4.7 million variable-star candidates (ATLAS-VAR, at MAST, CC
BY 4.0) and a forced-photometry server for individual positions (account needed).

## Facts: ATLAS-VAR catalogue

| Item | Value | Source |
| --- | --- | --- |
| What it holds | "4.7 million variable star candidates" from 1.4 × 10⁸ stars, from the first two years of ATLAS | [MAST HLSP: ATLAS-VAR](https://archive.stsci.edu/hlsp/atlas-var), 2026-12-13 |
| Depth | Down to r ≈ 18 | same |
| Bands | ATLAS cyan (c) and orange (o) | same |
| Release | 2018-03-28 | same |
| Volume | Object catalogue ~74 MB; observation catalogue ~8.5 GB (FITS) | same |
| Access | Direct FITS download; MAST CasJobs context `HLSP_ATLAS_VAR` (the per-measurement detection table is only there) | same |
| Licence | CC BY 4.0 | same |
| Citation | Heinze et al. 2018, AJ 156, 241; DOI 10.17909/T9H98D | same |

## Facts: forced photometry server

| Item | Value | Source |
| --- | --- | --- |
| What it does | Measures brightness at a given position on every ATLAS image | Not confirmed |
| Access | Web form and REST API at fallingstar-data.com; account and token needed | Not confirmed |
| Rate limits | Per-account queue limits | Not confirmed |

## Example query (not run)

```sql
-- MAST CasJobs, context HLSP_ATLAS_VAR (table and column names not confirmed)
SELECT TOP 10 * FROM object WHERE ra BETWEEN 10 AND 11
```

## Pitfalls

- ATLAS-VAR covers only the first two years and is now old (2018).
- Forced photometry is per object and needs an account: unsuitable for thousands of
  stars without the provider's agreement.

## Role in Star Search

Leave out for now. ATLAS-VAR is a possible extra label set, with a clear licence.
