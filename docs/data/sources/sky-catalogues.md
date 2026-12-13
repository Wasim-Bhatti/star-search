# Whole-sky star catalogues for the map

Checked 2026-12-13. A fact marked with a link was read on that page on that date. A
fact marked **not confirmed** comes from earlier knowledge. Live queries made on
2026-12-13 are recorded in [CONNECTIVITY.md](../CONNECTIVITY.md) and marked "observed"
where they settle a fact; a source page without such a note was not queried.

## In short

A star map needs, for each star: where it is, how bright it looks, its colour, how far
away it is, and a name people know. One ready-made, openly licensed database already
merges these for millions of stars: **HYG / AT-HYG** by astronexus. Behind it sit
Hipparcos, Tycho-2 and Gaia. The infrared and deep surveys (2MASS, WISE, Pan-STARRS,
SDSS) are not needed for a first map.

## Ready-made databases for visualisation

**Changed since Phase 1:** AT-HYG has moved. The GitHub repository's README now says
"This repository is now hosted at https://codeberg.org/astronexus/athyg. The version here
is no longer being updated." The Codeberg copy is at **version 4.0** (last commit
2026-07-26). Observed 2026-12-13; see [CONNECTIVITY.md](../CONNECTIVITY.md).

| Item | Value | Source |
| --- | --- | --- |
| AT-HYG | v4.0. "Over 2.5 million stars"; built from Tycho-2, Gaia DR3, Hipparcos, the Yale Bright Star Catalogue, the Gliese-Jahreiss catalogue and IAU star names. "Nearly 99% of stars in AT-HYG have distance data from Gaia DR3 and 92% have full 3D velocity information from Gaia DR3." Tycho-2 is "essentially complete to V = 11, mostly complete to V = 11.5" | Codeberg README, read through a metadata-only clone, 2026-12-13 |
| Columns (full file) | id, tyc, gaia, hyg, hip, hd, hr, gl, bayer, flam, con, proper, ra, dec, pos_src, dist, x0, y0, z0, dist_src, mag, absmag, ci, mag_src, rv, rv_src, pmra, pmdec, pm_src, vx, vy, vz, spect, spect_src | Observed: first 64 KB of `athyg_40.csv.gz` |
| Units | `ra` in hours (0 to 24), `dec` in degrees, `dist` in parsecs, `pmra`/`pmdec` in mas/yr, `rv` and `vx, vy, vz` in km/s; `ci` is B−V for Hipparcos stars and BT−VT for Tycho-2 stars (larger by about 0.1 for Sun-like stars) | RA range observed in HYGLike (max 23.99); the rest from the README and version notes |
| Missing | No distance uncertainty, no radius, no luminosity in the full file; variable-star IDs and ranges not included | Observed (columns); README |
| Files | Git LFS. Full: `athyg_40.csv.gz`, 199,688,001 bytes. Subsets: `athyg_40_reduced_m10` (332,178 stars, 27.6 MB), `reduced_m11` (875,292, 70.1 MB), `classic_ids` (317,175, 27.0 MB), `hyg_ids` and `hyglike_from_athyg_v40` (119,671, 14.1 MB) | Observed: LFS pointer sizes and HTTP HEAD |
| Download | `https://codeberg.org/astronexus/athyg/media/branch/main/data/<file>` (the `/raw/` path returns only the 133-byte LFS pointer) | Observed |
| HYG | v4.x, the smaller merge of Hipparcos, Yale and Gliese, about 120,000 stars; AT-HYG's HYGLike subset is offered as a drop-in replacement "with better data" | Subsets README, 2026-12-13 |
| Licence | **CC BY-SA 4.0** for AT-HYG v3.0 and later | README and `version-info.md`, 2026-12-13 |

Profile of the HYGLike v4.0 subset (119,670 star rows plus the Sun), computed on
2026-12-13: distance source Gaia DR3 for 117,154, Hipparcos 1,741, Gaia DR2 586,
Gliese 175; 146 with no usable distance; colour index for 118,179; radial velocity for
105,736; 640 proper names. By magnitude: 168 stars to 3, 4,625 to 6, 8,041 to 6.5,
38,218 to 8, 79,449 to 9, 106,676 to 10. Counts by distance are in
`docs/data/MAP_DATA.md`.

## The catalogues behind them

None of these were checked against their providers today. All rows are **not
confirmed**.

| Catalogue | What it gives a map | Size | Where |
| --- | --- | --- | --- |
| Hipparcos (ESA, 1997; new reduction 2007) | Accurate positions and distances for bright stars, including those too bright for Gaia | ~118,000 stars | ESA Hipparcos pages; VizieR `I/239`, `I/311` |
| Tycho-2 | Positions, proper motions and two-colour magnitudes | ~2.5 million stars (matches the AT-HYG page) | VizieR `I/259` |
| Yale Bright Star Catalogue (5th ed.) | Every star to about magnitude 6.5, with HR numbers, Bayer and Flamsteed names | ~9,100 stars | VizieR `V/50` |
| 2MASS | Near-infrared J, H, K positions and magnitudes | ~470 million sources | IRSA; VizieR `II/246` |
| WISE / AllWISE / CatWISE | Mid-infrared | ~750 million (AllWISE) | IRSA |
| Pan-STARRS1 DR2 | Deep optical g, r, i, z, y for three quarters of the sky | billions of detections | MAST; on AWS as the PS1 data set ([AWS registry: STScI](https://registry.opendata.aws/collab/stsci/), 2026-12-13) |
| SDSS | Deep optical imaging and spectra, mainly northern | hundreds of millions | SDSS SkyServer |

## Example query

```bash
curl -LO https://codeberg.org/astronexus/athyg/media/branch/main/data/subsets/hyglike_from_athyg_v40.csv.gz
```

(Run 2026-12-13: 200, 14,096,722 bytes. The old GitHub `athyg_v31-*.csv.gz` names no
longer exist.)

## Identifiers and cross-matching

AT-HYG carries Hipparcos, Tycho-2 and Gaia DR3 IDs and HD numbers. The TIC carries HIP,
TYC and Gaia DR2 IDs (observed for one star on 2026-12-13). So a map star can be joined to its TESS light
curve through HIP or TYC IDs, with position as the fallback.

## Pitfalls

- **Share-alike.** CC BY-SA 4.0 means a database we derive from AT-HYG and publish must
  be shared under the same licence, with credit. That suits an open project; it matters
  if the derived data were ever to be sold.
- **Mixed licences.** AT-HYG includes Gaia DR3 values, and Gaia data are licensed CC
  BY-NC 3.0 IGO (`gaia.md`). How the share-alike licence of the merged file and the
  non-commercial licence of its Gaia part combine is not confirmed. For a non-commercial
  project, credit both.
- Proper names cover only a few hundred stars. Most stars will be shown by catalogue
  name.
- Distances for faint stars come from noisy parallaxes. Show them rounded and marked as
  estimates.

## Role in Star Search

First set: AT-HYG (or its HYG-like subset) as the base layer of the map. Second wave:
Gaia directly, for fainter stars or a "zoom deeper" mode. Leave out 2MASS, WISE,
Pan-STARRS and SDSS as catalogues; they may appear as image layers through HiPS.
