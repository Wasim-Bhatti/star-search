# AAVSO: VSX and the International Database (AID)

Checked 2026-12-13. A fact marked with a link was read on that page on that date. A
fact marked **not confirmed** comes from earlier knowledge. Live queries made on
2026-12-13 are recorded in [CONNECTIVITY.md](../CONNECTIVITY.md) and marked "observed"
where they settle a fact; a source page without such a note was not queried.

## In short

The American Association of Variable Star Observers runs two things that matter here.
**VSX**, the International Variable Star Index, is the most complete list of known
variable stars, with type, period and range: the best source of labels ("this star is
an eclipsing binary") for testing the twin finder. The **AID** holds over a century of
brightness estimates, mostly by amateur observers, for well-known variables.

## Facts

| Item | Value | Source |
| --- | --- | --- |
| Run by | AAVSO, a non-profit in Cambridge, Massachusetts | Not confirmed |
| VSX contents | Known variables with type, period, magnitude range, epoch and references; about 10 million entries | Count not confirmed |
| AID contents | Visual, CCD and DSLR observations of variable stars, some back to the 1800s | Not confirmed |
| Access: VSX | Web search on aavso.org; the full catalogue is mirrored in VizieR as `B/vsx` and at HEASARC | VizieR mirror listed by [GAVO registry: B/vsx](https://dc.g-vo.org/rr/q/lp/custom/CDS.VizieR/B/vsx) and [HEASARC: aavsovsx](https://heasarc.gsfc.nasa.gov/W3Browse/all/aavsovsx.html) (titles from search results, 2026-12-13); contents not read |
| Access: AID | Web "search and download data" pages; light curve generator; VStar desktop tool | Not confirmed |
| Account | AID downloads may need a free account | Not confirmed |
| Rate limits | None stated in the data usage document | [AAVSO data usage guidelines](https://mintaka.aavso.org/sites/default/files/2025-10/Data_Usage_25-10-01.pdf) (2025-10-01), read 2026-12-13 |
| Licence | **No licence named.** The document sets out guidelines users are "requested" to follow | same |
| Credit: AID | Thank the AAVSO observer community for the data used; facility keyword "AAVSO (AID)"; notify aavso@aavso.org of publications | same |
| Credit: VSX | Cite Watson, Henden and Price, "The International Variable Star Index (VSX)", Society for Astronomical Sciences Annual Symposium, vol. 25, p. 47, 2006; facility keyword "AAVSO (VSX)" | same |

## Example query (not run)

```python
from astroquery.vizier import Vizier

v = Vizier(columns=["Name", "Type", "Period", "max", "min", "RAJ2000", "DEJ2000"], row_limit=-1)
eclipsing = v.query_constraints(catalog="B/vsx/vsx", Type="EA")
```

## Identifiers and cross-matching

VSX uses each star's best-known name (GCVS names such as "RR Lyr" where they exist,
survey names otherwise) and its own OID. Match to TESS by position, with a small radius,
then check the brightness agrees.

## Pitfalls

- VSX is compiled from many surveys of uneven quality. Types and periods for faint
  stars can be wrong or uncertain (marked with ":" in the type, not confirmed).
- The VizieR copy may lag the live VSX.
- Without a stated licence, redistribute only what we need (name, type, period), credit
  as above, and ask AAVSO before showing AID light curves on a public map.

## Role in Star Search

First set, as labels and names. VSX tells us which TESS stars are known eclipsing
binaries, pulsators and so on, which is how Tool 3's "done when" (a known eclipsing
binary's twins are mostly eclipsing binaries) can be measured on many stars at once.

## Observed on 2026-12-13

VSX answered through the CfA VizieR mirror (`B/vsx/vsx`): within 60 arcseconds of TIC
25155310 it lists OID 1547387, **WASP-126, type EP** (exoplanet transit), period 3.28883
days, maximum 10.990 mag. The CDS TAPVizieR endpoint was not reachable from here. See
[CONNECTIVITY.md](../CONNECTIVITY.md).
