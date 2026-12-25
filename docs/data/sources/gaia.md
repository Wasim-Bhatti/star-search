# Gaia (ESA)

Checked 2026-12-13. A fact marked with a link was read on that page on that date. A
fact marked **not confirmed** comes from earlier knowledge. Live queries made on
2026-12-13 are recorded in [CONNECTIVITY.md](../CONNECTIVITY.md) and marked "observed"
where they settle a fact; a source page without such a note was not queried.

## In short

ESA's mission that measures the position, distance, motion, brightness and colour of
about two billion stars. It is the backbone of any modern star map. **Gaia Data Release
4 came out on 2 December 2026**, eleven days before this check, and for the first time
it publishes every star's individual brightness measurements over 66 months: a
whole-sky light-curve source, sparse in time but enormous. Gaia data are licensed for
**non-commercial use**.

## Releases

| Release | Date | Source |
| --- | --- | --- |
| EDR3 | 2020-12-03 | [Gaia release scenario](https://www.cosmos.esa.int/web/gaia/release), 2026-12-13 |
| DR3 | 2022-06-13 | same |
| Focused Product Release (FPR) | 2023-10-10 | same |
| **DR4** | **2026-12-02**, based on 66 months of data | same; release confirmed by the [CNES press release](https://cnes.fr/en/node/2995) dated 2026-12-02, read 2026-12-13 |
| DR5 | "not before the end of 2030", from the full 10.5 years; the complete legacy archive | [Gaia release scenario](https://www.cosmos.esa.int/web/gaia/release), 2026-12-13 |

Note: one copy of ESA's release page read today still described DR4 as "upcoming"
(apparently a cached copy). The CNES press release states the release took place.

## DR4 content

| Item | Value | Source |
| --- | --- | --- |
| Time span | 2014-07-25 to 2020-01-20 (66 months, the full nominal mission) | [Gaia DR4 content](https://www.cosmos.esa.int/en/web/gaia/dr4), 2026-12-13 |
| Sources | About 2.8 billion processed; about 2 billion high-quality in `gaia_source` | same; and [CNES](https://cnes.fr/en/node/2995) |
| Epoch photometry (G, BP, RP) | `epoch_photometry`: 121,845,163,512 records, 7.2 TB. Sources covered: not stated | [Gaia DR4 content](https://www.cosmos.esa.int/en/web/gaia/dr4), 2026-12-13 |
| Variability | `vari_classifier_result` about 315 million rows, plus tables for AGN, Cepheids, RR Lyrae, eclipsing binaries, long-period variables; `vari_planetary_transit` with 1,007 candidate events | same |
| Radial velocities | 85 million stars (34 million in DR3) | [CNES](https://cnes.fr/en/node/2995), 2026-12-13 |
| Spectra | RVS mean spectra ~250 million rows (1.8 TB), RVS epoch spectra (49 TB), BP/RP mean spectra ~1.82 billion rows (22 TB), BP/RP epoch spectra (119 TB) | [Gaia DR4 content](https://www.cosmos.esa.int/en/web/gaia/dr4), 2026-12-13 |
| Total volume | About 400 TB, mostly epoch-level data (DR3 was about 10 TB) | same |

## Observed in the archive on 2026-12-13

From live TAP queries ([CONNECTIVITY.md](../CONNECTIVITY.md)):

- **120 DR4 tables**, including `gaia_source` (2.0 billion rows), `all_source_photometry`
  and `all_source_astrometry` (2.79 billion each), `vari_summary` (403 million),
  `vari_classifier_result` (315 million), `vari_eclipsing_binary` (2.39 million),
  `vari_rotation_modulation` (18.2 million), `vari_flaring_star` (89,355),
  `vari_planetary_transit` (1,007), `ap_xp` (1.0 billion), `nearest_stars_dynamics`
  (1,077) and `total_galactic_extinction_map`.
- `gaia_source` carries position, parallax and its error, proper motion, radial
  velocity, mean G, BP and RP magnitudes, `bp_rp`, `teff`, `logg`, `mh`,
  `distance_gspphot`, `phot_variable_flag`, `phot_variable_best_class`, `phot_g_n_obs`,
  `ruwe` and flags such as `unreliable_astrometry` and `tentative_parallax_bias`.
- **Radius and luminosity** are in `ap_xp`: `radius_flame`, `radius_gspphot`,
  `lum_flame`, each with lower and upper bounds, in solar units.
- **Epoch photometry (the light curves) is not a TAP table.** It is fetched per source
  through the archive's data server (DataLink, retrieval type `EPOCH_PHOTOMETRY`; up to
  5,000 sources per call, per the [DataLink help page](https://www.cosmos.esa.int/web/gaia-users/archive/datalink-products),
  read 2026-12-13 as a copy dated 2026-10-26). During this check the data server returned
  500 ("Unable to create connection to database") for both DR3 and DR4, so the DR4
  light-curve format and access are **not confirmed**.
- Example: WASP-126 in DR4 has parallax 4.5704 ± 0.0047 mas (DR3: ± 0.0100),
  `phot_variable_best_class` = EP (exoplanet transit) and 584 G-band observations.

## Radius and luminosity from Gaia (planned for D4b, 2026-12-15)

Gaia DR3's `gaiadr3.astrophysical_parameters` and DR4's `ap_xp` (observed 2026-12-13)
hold `radius_flame`, `lum_flame` and `radius_gspphot`, each with lower and upper bounds.
D4b uses them for base stars that have a Gaia row, before deriving values for the stars
that have none. The DR3 table's exact column list was not re-read on 2026-12-15 (**not
confirmed**); D4b checks it with one TAP query of `tap_schema.columns` first.

## Access and terms

| Item | Value | Source |
| --- | --- | --- |
| Run by | ESA, with the Gaia Data Processing and Analysis Consortium | Not confirmed |
| Archive | https://gea.esac.esa.int/archive/ (and https://archives.esac.esa.int/gaia/), plus partner data centres | [Gaia DR4 page](https://www.cosmos.esa.int/en/web/gaia/data-release-4), 2026-12-13 |
| Python | `astroquery.gaia` (named on the DR4 page) | same |
| TAP and ADQL | `https://gea.esac.esa.int/tap-server/tap` (sync and async), anonymous; DR4 is schema `gaiadr4` | Observed 2026-12-13, [CONNECTIVITY.md](../CONNECTIVITY.md) |
| Cloud | A HATS-formatted copy of **DR3** for cross-matching is on AWS, managed by STScI. A DR4 cloud copy: not found | [AWS registry: STScI datasets](https://registry.opendata.aws/collab/stsci/), 2026-12-13 |
| Account | Not needed for queries; an account raises limits and allows storing results | Not confirmed |
| Rate limits | The sync queue is shared: at 2026-12-13 it refused queries with 503 "maximum number of synchronous queued jobs (150) reached" twice in an hour. Per-user row limits and timeouts: not confirmed | Observed, [CONNECTIVITY.md](../CONNECTIVITY.md) |
| Licence | **CC BY-NC 3.0 IGO**. Commercial use is governed by the ESA space science archive terms | [Gaia users: licence](https://cosmos.esa.int/web/gaia-users/license), 2026-12-13 |
| Credit | Each release "comes with its own credit lines and DOI"; DR4 credits "to be provided later" on the page read | [Gaia DR4 page](https://www.cosmos.esa.int/en/web/gaia/data-release-4), 2026-12-13 |

## Example query (not run)

```python
from astroquery.gaia import Gaia

job = Gaia.launch_job_async("""
    SELECT TOP 100 source_id, ra, dec, parallax, phot_g_mean_mag, bp_rp
    FROM gaiadr3.gaia_source
    WHERE phot_g_mean_mag < 6
""")
stars = job.get_results()
```

DR4 table names were listed live on 2026-12-13 ([CONNECTIVITY.md](../CONNECTIVITY.md)); for example `gaiadr4.gaia_source`
(2,000,033,276 rows), `gaiadr4.ap_xp` and `gaiadr4.vari_summary`. The DR4 version of the
query above was run for one star and answered in under two seconds.

## Black holes (in use since 2026-12-25)

`SELECT * FROM gaiadr4.bh_two_body_orbit` returned 126 rows on 2026-12-25: 26 confirmed (`confidence_level` 1) and 100 candidates, which we leave out. `src/starsearch/mapdata/measured.py` turns the 26 into places and orbits.

| Question | Answer | How we know |
| --- | --- | --- |
| What day is 0 for `t_periastron`? | Julian day 2457936.875 | Gaia BH3's star then comes closest on day 2458177.73. Its [discovery paper](https://arxiv.org/abs/2404.10486) says 2458177.39, give or take 0.88 |
| Are the distances right? | BH1 473 parsecs, BH2 1,179, BH3 583, after taking out `tentative_parallax_bias` | Papers: [477](https://arxiv.org/abs/2209.06833), [1,160](https://arxiv.org/abs/2302.07880), 591 |
| Are the masses? | BH1 **8.7** Suns, BH2 8.9, BH3 31.1 | Papers: **9.62**, 8.9, 32.7. For BH1 the two do not agree within their errors. We show Gaia's |
| How wide is an orbit? | From both masses and the period, by Kepler's third law | Within 6% of the swing Gaia saw on the sky, for all three |

The star's temperature comes from its colour (Mucciarelli and others 2021, [arXiv 2106.03882](https://arxiv.org/abs/2106.03882), dwarf stars as rich in metals as the Sun; good to 61 K for those). For the giants of BH2 and BH3 it is about 20 and 100 K away from the measured one. For a stripped star (BH6) the colour cannot say how hot it is, so the usual value stands there.

The archive often answers 503, "overloaded". Asking again some minutes later works.

## Identifiers and cross-matching

- `source_id` is the Gaia name. **It can change between releases.** DR4 has a
  `gaiadr4.dr3_neighbourhood` table (2,448,832,159 rows, with `dr3_source_id` and
  `angular_distance`) to follow a source from DR3 (observed). For WASP-126 the DR3 and
  DR4 IDs are the same (observed); that will not hold for every star.
- The TIC is built on Gaia DR2 (not confirmed today), so TESS stars link to Gaia DR2
  IDs first, then forward to DR3 or DR4.
- Gaia publishes cross-match tables to Hipparcos, Tycho-2, 2MASS, AllWISE, Pan-STARRS
  and SDSS (not confirmed today).

## Pitfalls

- **Non-commercial licence.** Fine for this project as it stands. A paid product built
  on Gaia data would need the ESA terms checked.
- Gaia's epoch photometry is **sparse**: dozens of visits per star spread over 5.5
  years (WASP-126's `phot_g_n_obs` is 584, a count of CCD-level measurements; how many
  distinct epochs that makes is not confirmed), set by the scanning law, not a continuous record like TESS. Good for long
  periods and classes, weak for short events.
- Parallax is not distance for faint or distant stars. Inverting a noisy parallax gives
  wrong, sometimes negative, distances.
- The very brightest stars (the ones everyone knows) are saturated or missing in Gaia.
  The map needs Hipparcos or a bright-star catalogue for them.
- DR4 is 400 TB. Query it; do not download it.

## Role in Star Search

- **Map:** second wave for positions, distances and colours of fainter stars. The first
  map set uses a ready-made bright-star catalogue that already merges Gaia
  (`sky-catalogues.md`).
- **Engine:** the variability classifications are ground-truth labels for testing the
  twin finder. The DR4 epoch photometry is the strongest candidate for a second, whole-sky
  light-curve source, once the engine works on TESS.
