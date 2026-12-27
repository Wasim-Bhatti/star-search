# Connectivity record

Every live query made against a data provider, with the exact command and what came
back. Newest run first. The automated check is `python -m starsearch.data.connectivity`
(`src/starsearch/data/connectivity.py`); the other rows below were one-off probes made
while verifying `SOURCES.md`.

## 2026-12-25: black holes, and weights of clusters and galaxies' black holes

All anonymous and read-only, one at a time, by `python -m starsearch.mapdata.measured`.

| Source | Request | Result |
| --- | --- | --- |
| Gaia DR4 TAP | `SELECT * FROM gaiadr4.bh_two_body_orbit` | Several 503 ("overloaded") first, then 200, 126 rows |
| VizieR, Strasbourg | the tables below | 404 with a page saying "currently unavailable", or the connection was cut |
| VizieR, Harvard mirror | `J/ApJ/831/134`, `J/A+A/686/A42`, `J/MNRAS/478/1520` | 200: 230 galaxies, 6,956 open and 112 globular clusters |
| VizieR, Harvard mirror | `J/MNRAS/504/356`, `J/A+A/640/A1`, `J/A+A/689/A232` ([sources/star-clusters.md](sources/star-clusters.md)) | 200 on 2026-12-27: 1,743 and 2,017 open clusters, 163 globular ones |
| H. Baumgardt's globular clusters | `people.smp.uq.edu.au/HolgerBaumgardt/globular/combined_table.txt` | 200 on 2026-12-27: 167 clusters, 49 kB |
| NASA Exoplanet Archive | `pscomppars` and `ps`, only the planets whose weight is a limit ([sources/far-planets.md](sources/far-planets.md)) | 200 on 2026-12-27: 245 planets, 426 weights from papers |
| Wikipedia | three articles, as raw text | 200 |
| VizieR, Harvard mirror | ten tables for the nebulae ([sources/nebulae.md](sources/nebulae.md)) | 200. Three times the answer was a page of regrets with status 200, which reads as an empty table; asking again worked. `nebulae.py` refuses an empty table |
| VizieR, Harvard mirror | `J/ApJ/893/47`, `J/AJ/144/4`, `VII/237`, `J/ApJ/944/94/table2` ([sources/neighbours.md](sources/neighbours.md)) | 200. Without `/table2` the last one answered with its table of groups instead of galaxies |
| VizieR, Harvard mirror | `J/ApJ/837/30/table3` and `table5` ([sources/heart.md](sources/heart.md)) | 200 on 2026-12-27 |
| VizieR, Harvard mirror | `J/MNRAS/506/1896/hecate` ([sources/more-galaxies.md](sources/more-galaxies.md)) | 200 |
| VizieR, Harvard mirror | `J/A+A/675/A199/lmxbcat`, `J/A+A/671/A149/tablea`, `J/A+A/442/1135/hmxb` ([sources/feeding.md](sources/feeding.md)) | 200. A fourth, `J/A+A/684/A124/lmxbcat`, answered too, with two black holes in the wrong place |
| Gaia archive (ESA), as jobs | `gaiadr3.gaia_source` in slices of brightness ([sources/star-tiles.md](sources/star-tiles.md)) | COMPLETED in about 10 s a slice on 2026-12-26. `gaiadr4.gaia_source` ran past the limit of 60 s each time that day. Without `MAXREC`, 50,000 rows and no warning |
| VizieR, Harvard mirror | `J/A+A/649/A6/table1c`, `J/MNRAS/482/4329/table1`, `J/ApJS/265/7/table1` | 200 on 2026-12-26 |
| VizieR, Harvard mirror | `VII/237/pgc`, every galaxy with a width ([sources/galaxy-shapes.md](sources/galaxy-shapes.md)) | 200 on 2026-12-26: 939,544 rows, 78 MB in 65 s |
| VizieR, Harvard mirror | `J/AJ/160/108/table1`, `J/AJ/159/280/table2`, `J/A+A/602/A107`, `J/ApJ/784/45/table3`, `J/ApJ/822/86/table6`, `J/AJ/155/48/table1`, `J/ApJS/210/20/table1`; and `I/355/gaiadr3` with lists of 20 places by POST ([sources/far-planets.md](sources/far-planets.md)) | 200 on 2026-12-26. About two seconds a place, so 1,600 stars took a quarter of an hour with three lists at once. VizieR's query service (`tapvizier`) cut the line twice |
| NASA Exoplanet Archive | `pscomppars`, 30 columns ([sources/far-planets.md](sources/far-planets.md)) | 200 on 2026-12-26: 6,488 planets, 7 MB in 2 s |
| NASA Exoplanet Archive, lookup of names | `cgi-bin/Lookup/nph-aliaslookup.py?objname=<planet>`, 554 star systems ([sources/planet-names.md](sources/planet-names.md)) | 200 on 2026-12-26: about 4 s a question, three at once |
| Astro Data Lab (NOIRLab), TAP | `sga2020.ellipse` and `sga2020.zoobot`, whole ([sources/galaxy-shapes.md](sources/galaxy-shapes.md)) | 200 on 2026-12-26: 383,620 rows each, in 20 s to 2 minutes. Two of the first tries came back with status 200 and an XML page that says the service is busy |
| DESI, files | `data.desi.lbl.gov/public/dr1/.../LSScats/v1.5/`: `BGS_BRIGHT` and `QSO` clustering, north and south ([sources/galaxy-cubes.md](sources/galaxy-cubes.md)) | 200 on 2026-12-26: 590 MB in about 3 minutes. The files of the red galaxies and the quasars say nothing about brightness |
| SDSS SkyServer DR18, SQL | `SpecPhoto` in 18 slices of redshift | 200: 2,610,769 galaxies in 63 s and 749,223 quasars in 19 s |
| Gaia archive (ESA), as jobs | `gaiadr4.lmc_smc_members`, `m31_m33_members` and `vari_cepheid`, each joined with `gaia_source`, patch by patch ([sources/far-stars.md](sources/far-stars.md)) | COMPLETED on 2026-12-26: 15 to 40 s a patch. A whole Cloud in slices of brightness ran past the limit of 60 s |
| NASA HEASARC, supernovae | `xamin/vo/tap/sync`, table `asiagosn`, 6,530 rows ([sources/galaxy-places.md](sources/galaxy-places.md)) | 200 on 2026-12-27, a few seconds |
| NED (Caltech/IPAC), lookup of names | `srs/ObjectLookup?name=<name>`, 98 names ([sources/galaxy-places.md](sources/galaxy-places.md)) | 200 on 2026-12-27: 87 known, about 0.5 s each |
| Zenodo, files | record `10658339`, `mean_and_std_healpix.fits` ([sources/dust-near.md](sources/dust-near.md)) | 200 on 2026-12-26: 3.3 GB in 12 minutes |
| NASA HEASARC, TAP | `milliquas`: quasars and blazars brighter than 17.5 | 200: 7,196 rows. It takes `FORMAT=text/plain` or VOTable, and answers "unsupported" with status 200 to csv |
| Astro Data Lab (NOIRLab), TAP | `gaia_dr3.gaia_source`, 90 places in one question | 200 in 15 to 40 s each, by POST: with GET the address is too long and it answers 400. A quarter of an hour in all when busy |
| US Naval Observatory, `crf.usno.navy.mil` | `data_products/WDS/orb6/orb6orbits.txt` ([sources/double-stars.md](sources/double-stars.md)) | 200 on 2026-12-27: 1.1 MB, about 4,000 orbits |
| VizieR, Harvard mirror | `B/pastel/pastel`, whole ([sources/star-heat.md](sources/star-heat.md)) | 200 on 2026-12-27: 81,362 rows. Places come only when asked for as `_RA` and `_DE` |
| Legacy Surveys viewer, `fits-cutout` | 248 galaxies, 1,024 pixels, bands g, r and z ([sources/own-photos.md](sources/own-photos.md)) | 200 on 2026-12-27, 10 to 60 s each. Some places hold only empty pixels in DR10 and answer with DR9 |
| CDS `hips2fits` | SDSS DR9 g and r, and DSS2 in colour, the same way | 200, 2 to 10 s each. Its Pan-STARRS bands come on scales of their own, so no colour can be made from them |
| VizieR, Harvard mirror | `I/355/gaiadr3`, the stars in a square round each galaxy | 200, about 4 s each, on a day when the Data Lab answered "CannotGetJdbcConnectionException" |
| VizieR, Harvard mirror | `VII/259/6dfgs`, `VII/250/2dfgrs`, `J/MNRAS/474/3875/gamadr3`, `J/MNRAS/452/2087/tiling`, `J/ApJ/964/69/quaiag200`, `J/ApJS/245/6/table1`, `J/AJ/151/52/table2` | 200. For ten minutes and again an hour later its database was down ("Can't connect to ReferenceDirectory"), still with status 200 and no rows. `galaxylists.table` refuses that |
| Mamajek's own page, `www.pas.rochester.edu` | the table of temperatures | Refused by this workspace's network. The published table is at VizieR, J/ApJS/208/9 |

## 2026-12-14, later: TIC joins, TESS coverage, fixtures

All anonymous, read-only and one at a time. Disk was checked before each download
(lowest seen: 5.4 GB free).

| Source | Request | Result |
| --- | --- | --- |
| Gaia DR3 TAP | the same 12 batches as before | First attempt: **503** after five retries over about nine minutes (the shared queue was full). The availability endpoint then said "service is accepting queries"; the next build succeeded |
| Gaia DR3 via VizieR (CfA) | `I/355/gaiadr3` with `Source=<id>` | 200 for one ID; a comma-separated list of IDs returned no rows, so VizieR is not a bulk fallback for Gaia by ID |
| MAST observations | `Mast.Caom.Filtered`, `obs_collection` TESS, `dataproduct_type` timeseries, `target_name` in up to 500 TIC IDs; first a test with two IDs (saved as `tests/data/mast_caom_sample.json`), then 23 batches covering 11,302 TIC IDs | 200 each time. Both 120-second and 20-second SPOC rows come back; 10,685 base stars have at least one 120-second sector |
| TIC by HIP and by Gaia ID | `Mast.Catalogs.Filtered.Tic`, 20 batches by `HIP`, 4 by `GAIA` | 200; the `columns` parameter is ignored (125 columns per row, about 2 MB per batch) |
| TIC by position | `Mast.Catalogs.Tic.Cone`, radius 0.02°, for 97 naked-eye stars the joins missed, 1 s apart | 200; Sirius is TIC 322899250 with `Teff` 9711.95 and no HIP number or V magnitude |
| TESS bucket, check | listings of the first sector's prefix for six random covered stars | All six held an `_lc.fits` file |
| TESS light curves for the fixtures | `_lc.fits` for Algol (sector 18), Polaris (19), Proxima Centauri (11) | 200, about 2 MB each; downsampled and the originals discarded |
| Mamajek dwarf sequence | `GET https://www.pas.rochester.edu/~emamajek/EEM_dwarf_UBVIJHK_colors_Teff.txt` | 200, 55,680 bytes, version 2022.04.16 |
| AT-HYG v4.0 m10 subset | as before | 200, 27,587,896 bytes |

## 2026-12-14, 00:30 to 00:50 UTC: building the base catalogue

All anonymous and read-only, one request at a time. About 40 MB downloaded in total (including the fixture extracts),
deleted afterwards.

| Source | Request | Result |
| --- | --- | --- |
| AT-HYG v4.0, Codeberg | `GET https://codeberg.org/astronexus/athyg/media/branch/main/data/subsets/athyg_40_reduced_m10.csv.gz` | 200, 27,587,896 bytes, 332,178 rows |
| Gaia DR3 TAP | `POST https://gea.esac.esa.int/tap-server/tap/sync`, `SELECT source_id, parallax, parallax_error, teff_gspphot, phot_g_mean_mag, bp_rp, ruwe, phot_variable_flag FROM gaiadr3.gaia_source WHERE source_id IN (<1,000 ids>)`, 12 batches, 2 s apart (run twice: the first build had an ID-parsing bug, see `MAP_DATA.md`) | 200 every time, 11,129 rows; no 503 this time |
| Hipparcos, VizieR CfA mirror | `GET https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=I/311/hip2&-out=HIP,Plx,e_Plx&-out.max=unlimited` (the CDS host was tried first) | 200, 117,955 rows |
| VSX, VizieR CfA mirror | `GET .../asu-tsv?-source=B/vsx/vsx&-out=OID,Name,Type,Period,max,n_max,RAJ2000,DEJ2000&max=<9.0&-out.max=unlimited` | 200, 25,756 rows |
| TIC by HIP, MAST | `POST https://mast.stsci.edu/api/v0/invoke`, `Mast.Catalogs.Filtered.Tic` with `paramName` HIP, 93 values | 200, 95 rows (some HIP numbers match two TIC stars) |
| TIC by ID, MAST | the same service, IDs 25155310, 261136679 and 999999999999 (saved as `tests/data/mast_tic_sample.json`) | 200, 2 rows (the third ID is not in the TIC). The `columns` parameter was ignored: all 125 columns came back |
| Network tests | `python -m pytest -m network` | 3 passed (TESS load, connectivity, TIC) |

## 2026-12-13, 22:52 to 23:10 UTC, from the Phase 2 build machine

Machine: the shared agent sandbox, through its HTTPS egress proxy. All requests were
anonymous, read-only and made one at a time. Total downloaded: about 17 MB, all in a
temporary folder that was deleted afterwards, except the 52 KB test sample.

### Automated check

```
$ python -m starsearch.data.connectivity
star-search connectivity check 2026-12-13T23:08:04Z
OK   tess-s3         12 keys; expected _lc.fits present=True
OK   tic-mast        rows=1 Gaia=4666498154837086208
OK   gaia-tap        available=True
OK   vsx-vizier      mirror=https://vizier.cfa.harvard.edu WASP-126 found=True
OK   athyg-codeberg  HYGLike v4.0 size=14096722 bytes
OK   hips-dss2       obs_copyright='Digitized Sky Survey - STScI/NASA, Colored & Healpixed by CDS'
exit=0
```

`python -m pytest -m network`: 2 passed (the check above, and a real load of TIC
25155310 sector 1 through `load_light_curve`, which returned 18,278 good points).

### One-off probes

| Source | Request (abridged) | Result |
| --- | --- | --- |
| TESS bucket, one star | `GET https://stpubdata.s3.amazonaws.com/?list-type=2&prefix=tess/public/tid/s0001/0000/0000/2515/5310/` | 200. 12 objects, including `tess2018206045859-s0001-0000000025155310-0120-s_lc.fits` (2,039,040 bytes), `..._tp.fits` (49,184,640 bytes) and data-validation reports (`_dvr.pdf`, `_dvt.fits`, ...). **The layout in `tess.py` is correct.** |
| TESS bucket, the light curve | `GET` of that `_lc.fits` key | 200, 2,039,040 bytes. HDU 1 `LIGHTCURVE`, 20,076 rows, 20 columns (TIME, TIMECORR, CADENCENO, SAP_FLUX, SAP_FLUX_ERR, SAP_BKG, SAP_BKG_ERR, PDCSAP_FLUX, PDCSAP_FLUX_ERR, QUALITY, PSF_CENTR1/2, MOM_CENTR1/2 with errors, POS_CORR1/2). Median step 2.000 minutes; span 27.88 days (2018-07-25 to 2018-08-22). 1,798 rows have a non-zero quality flag (all of them also lack PDCSAP flux); 815 lack a time; 18,278 are usable. Header: TICID 25155310, SECTOR 1, TESSMAG 10.61, TEFF 5675.5, RADIUS 1.24, DATA_REL 42, PROCVER spoc-5.0.10-20200904 |
| TESS bucket, top level | `GET https://stpubdata.s3.amazonaws.com/?list-type=2&delimiter=/` | 200. Prefixes: `gaia/`, `galex/`, `hst/`, `jwst/`, `k2/`, `kepler/`, `mast/`, `panstarrs/`, `roman/`, `sdss/`, `tess/` |
| TESS sectors in the cloud | `...&delimiter=/&prefix=tess/public/tid/` | 200. Sectors `s0001` to `s0109` (109 sectors) plus `s1751` (a special comet observation). `tess/public/` also holds `ffi/`, `hats/`, `staged_cutouts/` and others |
| TIC via MAST | `POST https://mast.stsci.edu/api/v0/invoke`, `request={"service":"Mast.Catalogs.Filtered.Tic","format":"json","params":{"columns":"*","filters":[{"paramName":"ID","values":["25155310"]}]}}` | 200, one row, 125 columns, no account. `version` 20190415; RA 63.37394, Dec −69.22682; Tmag 10.6103; GAIA 4666498154837086208; TYC 9153-00833-1; TWOMASS 04132972-6913365; HIP empty; d 216.526 pc, e_d 0.932; plx 4.58952; Teff 5675.54; rad 1.24175; pmRA 63.13, pmDEC 53.43 |
| Gaia TAP availability | `GET https://gea.esac.esa.int/tap-server/tap/availability` | 200, `available` true, "service is accepting queries" |
| Gaia DR3 row | `POST .../tap-server/tap/sync`, `SELECT source_id, ra, dec, parallax, parallax_error, phot_g_mean_mag, bp_rp, pmra, pmdec, radial_velocity, phot_variable_flag FROM gaiadr3.gaia_source WHERE source_id = 4666498154837086208` | 200. parallax 4.5933 ± 0.0100 mas; G 11.066; BP−RP 0.858; RV 29.51 km/s; variable flag NOT_AVAILABLE |
| Gaia schemas | `SELECT schema_name FROM tap_schema.schemas WHERE schema_name LIKE 'gaia%'` | 200: gaiadr1, gaiadr2, gaiaedr3, gaiadr3, gaiafpr, **gaiadr4** |
| Gaia DR4 tables | `SELECT table_name, size FROM tap_schema.tables WHERE schema_name = 'gaiadr4'` | First try **503** ("maximum number of synchronous queued jobs (150) reached"); retry 200, 120 tables. Sizes: `gaia_source` 2,000,033,276 rows; `all_source_photometry` 2,793,009,568; `vari_summary` 403,061,676; `vari_classifier_result` 315,099,329; `vari_eclipsing_binary` 2,392,500; `vari_rotation_modulation` 18,237,848; `vari_flaring_star` 89,355; `vari_planetary_transit` 1,007; `ap_xp` 999,939,280; `dr3_neighbourhood` 2,448,832,159; `nearest_stars_dynamics` 1,077. **No `epoch_photometry` table is exposed through TAP** |
| Gaia DR4 row | `SELECT ... FROM gaiadr4.gaia_source WHERE 1 = CONTAINS(POINT(ra, dec), CIRCLE(63.37473, -69.22659, 0.001))` | 200, one row: source_id **4666498154837086208 (same as DR3)**; parallax 4.5704 ± 0.0047 mas (error half of DR3's); distance_gspphot 216.09 pc; G 11.079; Teff 5816; `phot_variable_flag` VARIABLE; `phot_variable_best_class` **EP** (exoplanet transit); `phot_g_n_obs` 584 |
| Gaia DR4 column check | `SELECT table_name, column_name, unit FROM tap_schema.columns WHERE table_name IN ('gaiadr4.ap_xp', ...)` | 200. `ap_xp` has `radius_flame`, `radius_gspphot`, `lum_flame` with lower and upper bounds, and `distance_gspphot` with bounds; `vari_summary` has `num_selected_g_fov` and `time_duration_g_fov` |
| Gaia epoch photometry | `GET https://gea.esac.esa.int/data-server/data?RETRIEVAL_TYPE=EPOCH_PHOTOMETRY&ID=4666498154837086208&RELEASE=Gaia+DR4&FORMAT=csv&DATA_STRUCTURE=INDIVIDUAL`, and the same for DR3; also `/data-server/datalink/links?ID=Gaia+DR4+...` | **500** each time: "Could not retrieve data from table dl_auxiliary_schema.join_tap_aux ... Unable to create connection to database". The per-star light-curve service was down during this check |
| Gaia counts by distance | one sync and one async ADQL count over `gaiadr4.gaia_source` | Sync 503 (overloaded); async job ended in ERROR within 15 s. **Not obtained** |
| SIMBAD (CDS) | `POST https://simbad.cds.unistra.fr/simbad/sim-tap/sync`, an `ident` join for 'TIC 25155310' | **404**, a CDS page "This page is currently unavailable". `https://simbad.cds.unistra.fr/simbad/` also 404 |
| SIMBAD (Harvard mirror) | same query at `https://simbad.harvard.edu/simbad/sim-tap/sync` | 200: TIC 25155310 is **WASP-126** (also TOI-114, TYC 9153-833-1, 2MASS J04132972-6913365, Gaia DR3 4666498154837086208, GALAH, RAVE and SuperWASP names) |
| VizieR TAP (CDS) | `POST https://tapvizier.cds.unistra.fr/TAPVizieR/tap/sync`, ADQL on `"B/vsx/vsx"` | Connection reset twice (the proxy reported the tunnel closed mid-exchange). Not reached |
| VizieR (CfA mirror), VSX | `GET https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=B/vsx/vsx&-out=OID,Name,Type,Period,max,min,RAJ2000,DEJ2000&-c=63.37394+-69.22682&-c.rs=60&-out.max=5` | 200: OID 1547387, **WASP-126, type EP, period 3.28883 d**, max 10.990 mag |
| ZTF light curves | `GET https://irsa.ipac.caltech.edu/cgi-bin/ZTF/nph_light_curves?POS=CIRCLE%20298.0025%2029.87147%200.0014&BANDNAME=g&FORMAT=csv` | First try timed out after 90 s; retry **200 after 151 s**, 444,947 bytes: 1,733 g-band points in 3 light curves (fields 686 and 1684), MJD 58204.5 to 60948.3 (2018-03-27 to 2025-09) |
| NASA Exoplanet Archive | `GET https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=select+pl_name,hostname,tic_id,gaia_dr3_id,sy_pnum,ra,dec,sy_dist+from+pscomppars+where+hostname='WASP-126'&format=csv` | 200: WASP-126 b, `tic_id` "TIC 25155310", `gaia_dr3_id` "Gaia DR3 4666498154837086208", distance 216.526 pc. `select count(*) from pscomppars`: **6,477** planets |
| AT-HYG on GitHub | `git clone --depth 1 --filter=blob:none https://github.com/astronexus/ATHYG-Database` (metadata only) | The README now says: "This repository is now hosted at https://codeberg.org/astronexus/athyg. The version here is no longer being updated." Latest there: v3.2. (The GitHub API itself returned 403 to this sandbox) |
| AT-HYG on Codeberg | same blobless clone of `https://codeberg.org/astronexus/athyg`; `HEAD` of files under `/media/branch/main/` | Last commit 2026-07-26. **Version 4.0.** Data files are in Git LFS: full `athyg_40.csv.gz` 199,688,001 bytes; subsets `reduced_m10` 27,587,896 (332,178 stars), `reduced_m11` 70,059,104 (875,292), `classic_ids` 27,006,878 (317,175), `hyglike_from_athyg_v40` 14,096,722 (119,671) |
| AT-HYG HYGLike subset | `GET https://codeberg.org/astronexus/athyg/media/branch/main/data/subsets/hyglike_from_athyg_v40.csv.gz` | 200, 14,096,722 bytes; profiled for `MAP_DATA.md`, then deleted |
| AT-HYG full file header | the same URL for `athyg_40.csv.gz` with `Range: bytes=0-65535` | 206. Columns: id, tyc, gaia, hyg, hip, hd, hr, gl, bayer, flam, con, proper, ra, dec, pos_src, dist, x0, y0, z0, dist_src, mag, absmag, ci, mag_src, rv, rv_src, pmra, pmdec, pm_src, vx, vy, vz, spect, spect_src |
| HiPS DSS2 colour | `GET https://alasky.cds.unistra.fr/DSS/DSSColor/properties` | 200. `obs_copyright = Digitized Sky Survey - STScI/NASA, Colored & Healpixed by CDS`; `obs_copyright_url = http://archive.stsci.edu/dss/copyright.html`; `hips_copyright = CNRS/Unistra`; `hips_order = 9`; JPEG tiles; a long `obs_ack` acknowledgement |
| HiPS Mellinger colour | `GET https://alasky.cds.unistra.fr/MellingerRGB/properties` | 200. `obs_copyright = Copyright 2000-2017 Axel Mellinger. All rights reserved.` |
| HiPS Gaia colour | `GET https://alasky.cds.unistra.fr/ancillary/GaiaEDR3/color/properties` | 404 (wrong path guessed; not pursued) |
| Aladin Lite script | `HEAD https://aladin.cds.unistra.fr/AladinLite/api/v3/latest/aladin.js` | 200, 1,838,798 bytes |

### What this settles, and what it does not

- Settled: the TESS key layout, the light-curve file format and size, how many sectors
  the cloud copy holds today, that the TIC answers through the MAST API with no
  account, that Gaia DR4 is queryable through TAP, the DR4 table list, AT-HYG's
  current home, version, sizes and columns, and the DSS2 and Mellinger copyrights.
- Not settled: Gaia DR4 epoch photometry retrieval (service down), Gaia counts by
  distance (service overloaded), the CDS SIMBAD and TAPVizieR endpoints (down or
  unreachable from here; the Harvard and CfA mirrors worked), ASAS-SN (not tried: it
  needs its own client installed).
- Reliability: of nine providers, four had a failure or a delay on first try today.
  Code must time out, retry politely and fall back to mirrors.
