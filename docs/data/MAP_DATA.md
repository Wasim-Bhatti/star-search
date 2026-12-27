# What the map needs from the data

Written 2026-12-13 for Wasim's direction of that day; updated 2026-12-14 for his
decisions (non-commercial, distance classes accepted, near stars first) and for the
map designer's concept version 2 (`docs/design/map-concept.md`). Numbers marked **observed** come
from live queries or from files downloaded and profiled that day (see
[CONNECTIVITY.md](CONNECTIVITY.md)). Numbers marked **estimate** are arithmetic shown
on the page. Anything else is marked **not confirmed**.

## The map Wasim described

"The center to be the earth - and then the brightest being the closest to us, and then
moving outwards from there... Almost like an infinite zoom towards the further out
stars", with filters on "brightness, color, movement, calculated size, distance,
everything we possibly get from our datasets". One map, with panels that open over it.
First visitors: amateur astronomers and students.

## The answer in short

- **The data supports an Earth-centred map that zooms out by distance**, with real
  positions in three dimensions for about 2.5 million stars (AT-HYG v4.0) and, behind
  it, 2.0 billion stars in Gaia DR4.
- **It does not support "the brightest are the closest".** How bright a star looks and
  how far away it is are different things. Of the 167 stars brighter than magnitude 3,
  111 are more than 100 light years away and 11 are more than 1,000. Of the 101 star
  rows within 20 light years, 79 are too faint to see by eye. The map can order by
  distance *or* filter by brightness; it cannot do both with one axis.
- **Every filter Wasim named has a data source**, but "calculated size" and
  distance uncertainty need Gaia DR4 or the TIC, not AT-HYG alone.
- **Load in stages:** about 8,000 naked-eye stars first, then 120,000, then tiles of the
  2.5 million on zoom. Gaia's two billion stay on the server.
- **Package it as static, tiled binary files** with a manifest that records every source
  version. The files must carry the CC BY-SA 4.0 licence of AT-HYG and the non-commercial
  terms of Gaia.

## Fields, by what the visitor sees

| The visitor sees | Field and source | Coverage | Notes |
| --- | --- | --- | --- |
| Where the star is (direction) | AT-HYG `ra` (hours), `dec` (degrees); Gaia `ra`, `dec` (degrees) | Every star | Observed. AT-HYG RA is in hours, Gaia's in degrees: a classic unit trap |
| Where the star is (3D) | AT-HYG `x0, y0, z0` (parsecs, Earth at the origin) and `dist`; Gaia DR4 `parallax`, `distance_gspphot` | AT-HYG: "nearly 99%" have a Gaia DR3 distance (README). HYGLike: 146 of 119,670 have none (observed) | AT-HYG already puts Earth at the centre: exactly the frame the map wants |
| Distance uncertainty | **Not in AT-HYG.** Gaia DR4 `parallax_error`, `distance_gspphot` with bounds in `ap_xp`; TIC `e_d` | Gaia: every star with a parallax; TIC: TESS stars | Observed columns. See "Distance uncertainty" below |
| How bright it looks | AT-HYG `mag` (V or Tycho VT); Gaia `phot_g_mean_mag` | Every star | Gaia misses the very brightest stars; AT-HYG covers them |
| How bright it really is | AT-HYG `absmag`; Gaia DR4 `ap_xp.lum_flame` (with bounds) | AT-HYG: every star with a distance. Gaia `ap_xp`: 999,939,280 rows (observed) | HYGLike `absmag` ranges from −16.2 to +19.5 (observed): the extremes are bad distances, so clamp and flag them |
| Colour | AT-HYG `ci`; Gaia `bp_rp`; temperature from Gaia DR4 `teff` or TIC `Teff` | `ci` present for 118,179 of 119,670 HYGLike stars (observed) | `ci` is Tycho BT−VT for most stars (`mag_src` T for 118,237 rows, observed) and B−V for the rest; BT−VT runs about 0.1 to 0.3 higher for cool stars (AT-HYG notes). Convert before colouring, or use Gaia `teff` |
| Motion | AT-HYG `pmra`, `pmdec` (mas/yr), `rv` (km/s), `vx, vy, vz` (km/s); Gaia DR4 `pmra`, `pmdec`, `radial_velocity` | AT-HYG: "92% have full 3D velocity" (README); HYGLike `vx` present for 119,645 (observed) | Enough to animate where stars drift over thousands of years |
| Calculated size | **Not in AT-HYG.** Gaia DR4 `ap_xp.radius_flame` and `radius_gspphot` (solar radii, with bounds); TIC `rad` | Gaia: up to 1.0 billion rows (observed table size; non-empty share not counted); TIC: most TESS stars | Could also be computed from luminosity and temperature; that computation would be SUPPORTING code |
| Kind of star | AT-HYG `spect`; Gaia DR4 `ap_class` | `spect` for 116,641 HYGLike stars (observed) | |
| Whether its light changes | Gaia DR4 `phot_variable_flag`, `phot_variable_best_class`, `vari_*` tables; VSX `Type`; a TESS light curve | Gaia `vari_summary` 403 million rows (observed); TESS: sectors 1 to 109 in the cloud | Only stars with a light curve can pulse on screen |
| Name | AT-HYG `proper`, `bayer`, `flam`, `con`, `hd`, `hip`, `hr`; SIMBAD for others | 640 proper names in HYGLike (observed) | |
| Link to the light curve | AT-HYG `gaia` and `tyc` IDs; TIC `GAIA`, `TYC` | Observed for one star | TIC uses Gaia **DR2** IDs; AT-HYG uses DR3 |

## Distance uncertainty: how it is handled and shown

**The problem.** Distance comes from parallax, a tiny shift that shrinks with distance.
Where the error is a large share of the parallax, inverting it gives wrong distances,
sometimes absurd ones. AT-HYG already removed distances whose parallax error exceeded
the parallax (version 2.4 notes) but publishes no uncertainty, so the map cannot tell a
sure distance from a shaky one using AT-HYG alone.

**Decided** (Wasim accepted the thresholds on 2026-12-13; built in
`src/starsearch/mapdata/base_catalogue.py` on 2026-12-14):

1. Join each map star to Gaia DR4 by its Gaia ID, through `gaiadr4.dr3_neighbourhood`
   where IDs changed, and take `parallax_over_error`.
2. Three classes, each drawn differently:

   | Class | Rule | On the map |
   | --- | --- | --- |
   | Sure | `parallax_over_error` ≥ 10 (under 10% error) | A point at its distance |
   | Rough | 3 to 10 | A short streak along the line of sight covering the likely range; the panel says "about N light years, give or take M" |
   | Unknown | under 3, or no parallax | Placed on a far "direction only" shell, greyed; the panel says "too far to measure well" |

3. Never show more than two significant figures of distance to a visitor ("about 310
   light years"), and show the range in the panel for researchers.
4. Use Gaia's `distance_gspphot` (with its bounds in `ap_xp`) where the parallax is poor,
   and say which was used.

Example of a sure distance: WASP-126, parallax 4.5704 ± 0.0047 mas in DR4 (observed), so
about 219 parsecs with a 0.1% error.

## How many stars at each distance

From the HYGLike subset of AT-HYG v4.0 (119,670 stars, observed): a **brightness-limited**
sample, so it thins out with distance while the real number of stars grows.

| Distance from Earth | HYGLike stars |
| --- | --- |
| Up to 10 light years | 12 |
| 10 to 100 | 3,798 |
| 100 to 1,000 | 71,564 |
| 1,000 to 10,000 | 43,552 |
| Beyond 10,000 | 598 |
| Unknown | 146 |

The larger catalogues, observed on 2026-12-13: AT-HYG v4.0 to magnitude 10, 332,178
stars; to magnitude 11, 875,292; full, over 2.5 million. Gaia DR4 `gaia_source`,
2,000,033,276. A count of Gaia DR4 stars by distance shell was attempted but the archive
was overloaded (**not obtained**).

**What it means for loading in stages.** The scales differ by a factor of about 20,000
from the first view to Gaia, so no single file can serve them:

| Stage | What loads | Stars | Packed size (estimate) |
| --- | --- | --- | --- |
| 0. First view | Naked-eye stars, to magnitude 6.5 | 8,041 (HYGLike, observed) | 8,041 × 24 bytes ≈ 0.19 MB |
| 1. The neighbourhood | All HYGLike stars | 119,671 | 119,671 × 24 ≈ 2.9 MB; load in about 12 sky tiles, so 0.24 MB each |
| 2. Zooming out | AT-HYG to magnitude 11, tiled by sky area and distance shell | 875,292 | 875,292 × 24 ≈ 21 MB in total; a visitor loads only the tiles in view |
| 3. Deep zoom | Full AT-HYG, tiled | over 2.5 million | 2.5 M × 24 ≈ 60 MB in total, tiles on demand |
| 4. Research depth | Gaia DR4 for one region or one query, from our server or the Gaia archive | billions | Never sent whole; queried and cached per region |
| Overlay | Stars with a TESS light curve, with their variability class | about 20,000 per sector (assumption) | 20,000 × 24 ≈ 0.48 MB per sector |

The 24 bytes per star is an estimate for one packed record: position x, y, z as three
32-bit floats (12), magnitude and colour as 16-bit integers (4), proper motion as two
16-bit integers (4), and a 32-bit row ID (4). Names and identifiers go in a separate file
loaded when a panel opens. Compression would shrink these further (not measured).

## Options for packaging the data for a browser

| Option | Good | Costs | Fit |
| --- | --- | --- | --- |
| One JSON or CSV file | Simplest to build and read | Large (tens of bytes per number), parsed all at once | Stage 0 only |
| Binary arrays (one file per column, loaded as `Float32Array`) plus a small JSON manifest | Small, no parsing, hands straight to WebGL | Needs a build step and a format note | Stages 0 to 1 |
| **Tiles of binary arrays, cut by sky area (HEALPix) and distance shell, with a manifest** | Loads only what is in view; same idea as HiPS and map tiles; static files on S3 cost almost nothing | Most build work; tile size to tune | **Recommended** for stages 1 to 3 and the overlay |
| Parquet or Arrow, read in the browser | Standard formats; researchers can open the same files | Browser readers add hundreds of kilobytes or more of JavaScript (not measured) | The download for researchers, not the map |
| A server API over a database | Any query, any depth | A server to run, secure and pay for | Stage 4 only, later |

Every manifest records: each source and its version (for example "AT-HYG v4.0,
Codeberg commit eebe42b", "Gaia DR4", "TIC version 20190415"), the date built, the code
version (git commit) that built it, and the licence text. That is what makes a map star
traceable, and it is the same record the agent tools return (see
`docs/architecture/agent-access.md`).

## Licences that follow the data

| Data in the map files | Licence | What it forces |
| --- | --- | --- |
| AT-HYG positions, names, magnitudes, motions | CC BY-SA 4.0 | Credit astronexus; **the map's star files must be published under CC BY-SA 4.0** |
| Gaia DR3 values inside AT-HYG, and any Gaia DR4 values we add | CC BY-NC 3.0 IGO | Credit ESA/Gaia/DPAC; no commercial use without checking ESA's terms |
| TESS light curves, TIC values | "Public domain. Attribution required for refereed scientific papers." | Credit TESS and MAST |
| VSX types | No licence stated; citation requested | Cite VSX; keep to types and periods |
| DSS2 colour imagery (if shown) | STScI/NASA; tiles CNRS/Unistra | Show the credit line and acknowledgement |

A "Credits and data" panel is required, not optional.

## What changed on 2026-12-23

The sections below record how the first catalogue was made. Since then:

- **The stars come from the catalogues themselves** (`src/starsearch/data/primary.py`), not from AT-HYG, whose host refuses connections from the workspace the agents use. `--athyg` still builds from a copy on disk. Within 100 light years the list is the Gaia Catalogue of Nearby Stars, so it holds 9,387 stars there where it held 4,207. In all: 17,765. Ids are HIP numbers, or 1,000,000 and up for a star without one; the column is `star_id` (was `athyg_id`).
- **A star of unknown distance has no true brightness**, and neither has one we know only in Gaia's G band: both once gave numbers that were not V magnitudes at a known distance. No temperature is read from a BP-RP of 5.0 or redder.
- **Width and luminosity** come from Gaia's FLAME, then the TIC, then our own working (`stellar_size.py`); each row says which.
- **`planets.json`**: known planets by `star_id`, from the NASA Exoplanet Archive.
- **`light_features.json` and `matches.json`** are real: `src/starsearch/mapdata/light.py`, the same formats as below.
- **`folds.bin`**: 50 bytes for each star that has a period, in the order of their TIC numbers: one repeat, from 0 (dimmest) to 255, starting at the dimmest.
- **`lightcurves/`, version 2**: every measured star, 26 MB in all. `index.json` holds one list per column. Curves lie end to end, 40 stars a file, `n` uint16 each on an even grid of `step_s` seconds: light = `low + v / 65534 x (high - low)`; 65535 is a gap. Version 1, below, is still read, and the fixtures use it.
- **`web/public/data/deep/`**: everything beyond the stars, from `src/starsearch/mapdata/deep.py`. Two uint16 a thing: direction, and log10 of its distance between `log10_min_ly` and `log10_max_ly`.
- **The site reads `/data/map/`**; the tests serve the 50-star fixtures at the same address (`serve-dist.mjs --sample`).

## What changed on 2026-12-24

Why, and how each number was found: [`../quality/accuracy.md`](../quality/accuracy.md).

- **17,837 stars.** 72 were missing: 56 near ones from the 10 parsec census and CNS5 (`data/censuses.py`; ids from 2,000,000 and 2,100,000), and 16 that can be seen by eye but were never in Hipparcos (`primary.unlisted`; ids from 2,200,000).
- **Distance classes use the realistic error**, not the published one (`mapdata/distance.py`). New column `plx_err_used_mas`; `plx_err_mas` is still what the catalogue printed. `plx_over_err`, `dist_lo_pc` and `dist_hi_pc` now use the realistic one. 16,445 sure, 1,247 rough, 145 unknown.
- **24 second stars of pairs stand where their measured orbit puts them** at the start of 2027, beside the first star (`mapdata/doubles.py`, [sources/double-stars.md](sources/double-stars.md)). The orbits are in `doubles.json`.
- **`dist_note`**: `companion` (did not move like a single star) or `disagree` (Gaia and Hipparcos contradict each other); 255 = neither.
- **`radius_factor`, `lum_factor`**: the truth is within this many times either way for about two stars in three.
- **Widths** in order: measured directly (JMDC), Gaia FLAME, from colours (JSDC), the TIC, our own sum (`mapdata/widths.py`).
- **35 light curves are refused** because the star's own light is lost in its neighbours' glare (`light.lost_in_glare`). 15,571 stars are measured, 4,931 with a repeat.
- **`deep/`**: `web`, `web_far` and `quasars` join DESI and SDSS; each lists `uncovered_deg`, the directions with almost no data (none today). Thinning is smooth from redshift 0.2 to 0.4. Quasars start at redshift 0.1. Clusters are only the reliable ones.
- **`scorecard.json`**, beside `map/` and `deep/`: the results of the truth checks.

## The base catalogue, built 2026-12-14

`python -m starsearch.mapdata.build --out <folder>` built it live on 2026-12-14 in about
two minutes. It is not stored in git (4.5 MB); the build is reproducible from its
manifest. What it holds:

- **11,756 stars**: every AT-HYG v4.0 star within 100 light years (4,207) or brighter
  than magnitude 6.5 (8,126), the Sun excluded.
- **Distance from the best parallax we have**: Gaia DR3 for 10,430 stars, Hipparcos
  (new reduction) for 961 (the brightest, where Gaia saturates), and none for 365 (AT-HYG
  gives a distance but no error). Gaia DR3 rows were fetched for 11,129 stars in 12
  batches; all 117,955 Hipparcos parallaxes in one request.
- **Distance classes**: 11,154 sure, 210 rough, 392 unknown. Of the 92 naked-eye stars
  marked unknown, most are faint companions (such as "Capella B") that AT-HYG lists
  without their own parallax.
- **Per distance shell** (sure / rough / unknown): within 10 ly 11/0/0; 10 to 100 ly
  3,853/11/332; 100 to 1,000 ly 6,347/82/35; 1,000 to 10,000 ly 941/114/18; beyond
  10,000 ly 2/3/6.
- **Galactic longitude and latitude** for every star (for the "Around us" view from above
  the disc).
- **Absolute magnitude with its uncertainty** from the parallax (11,391 stars).
- **Temperature** for 11,170 stars: Gaia DR3 GSP-Phot 6,043; from the colour index by
  the Ballesteros (2012) formula 5,083; from the TIC 44; unknown 586.
- **Motion**: proper motion for 11,735, radial velocity for 10,410.
- **Variable-star label** from VSX for 3,482 stars (VSX entries brighter than magnitude
  9: 25,756 rows), by the rule in `src/starsearch/mapdata/crossmatch.py`.
- **Every value names its source**, and the folder carries `manifest.json` (sources,
  releases, exact queries, counts, code commit) and `NOTICE.txt` (licences and credits).

Checks against known values: Rigel 863 ly (sure), Deneb 1,412 ly (rough), Betelgeuse 498
ly (rough), Polaris 433 ly (sure), Algol 90 ly with VSX type EA/SD, Proxima Centauri
4.2 ly (sure, from Gaia).

Pitfalls found while building:

- **Gaia IDs have 19 digits.** Parsing them through a floating-point number silently
  corrupted them and lost every Gaia match on the first build. They are now parsed as
  integers, and a test guards it.
- **Bright close binaries.** Alpha Centauri B (Toliman) comes out at 4.1 light years from
  its Hipparcos parallax, "sure" by its stated error, while the pair is at about 4.37.
  Stated errors understate the problem for very bright binaries; the panel should say so
  for such stars.
- **Sirius had no temperature** in the first build: AT-HYG has no colour for it, Gaia has
  no row, and its TIC row has no HIP number. Settled the same day: the build now finds
  the brightest stars in the TIC by position, and falls back to an estimate from the
  spectral type, labelled as such.
- **Gaia GSP-Phot temperatures are rough for red dwarfs** (Proxima Centauri: 2,829 K;
  published values are near 3,000 K, not confirmed today).
- **The TIC by HIP number returns more rows than asked** (95 for 93): some HIP numbers
  belong to more than one TIC star (components of a pair).

## Files for the browser (decided 2026-12-14)

This answers the five questions in `docs/design/build-notes.md` ("What the front end
needs from the data lead"). The code that writes these files is
`src/starsearch/mapdata/pack.py` (stars), `lightcurve_files.py` (light curves) and
`fixtures.py` (the 50-star fixtures). Format version 1.

### 1. The star columns: `stars/`

`python -m starsearch.mapdata.build --out DIR` writes `DIR/stars/` with:

- `columns.json`: the index. `format` "star-search-columns", `version` 1, `rows`,
  `byte_order` "little", the null rule per type, and one entry per column with `name`,
  `file`, `dtype` (NumPy notation: `<f4` 32-bit float, `<f8` 64-bit float, `<u4`
  unsigned 32-bit integer, `u1` one byte), `unit`, `bytes`, a `description`, and for
  labels the `categories` list.
- One `<name>.bin` per column: the values in row order, no header. Read it in the browser
  with `new Float32Array(buffer)`, `Float64Array`, `Uint32Array` or `Uint8Array`.
- `text.json`: `{column: [one string per row]}` for `name`, `proper`, `spect`, `tyc`,
  `gaia_dr3`, `vsx_name`, `tess_sectors`. Empty string means none.
- `manifest.json` and `NOTICE.txt`, as written by the build.

**How a null is written.** 32-bit and 64-bit floats: NaN. Unsigned IDs (`star_id`,
`hip`, `hd`): 0. Labels (one byte): 255. Booleans: never null, 0 or 1. Text: "".

**The columns**, with units (this is also the answer to the designer's "proposed"
names):

| Name | Type | Unit | Meaning |
| --- | --- | --- | --- |
| `star_id`, `hip`, `hd` | `<u4` | | AT-HYG row, Hipparcos and HD numbers; 0 = none |
| `tic_id` | `<f8` | | TESS Input Catalog ID, exact as a 64-bit float; NaN = none |
| `ra_deg`, `dec_deg` | `<f4` | degrees | ICRS position (**degrees**, already converted from AT-HYG's hours) |
| `glon_deg`, `glat_deg` | `<f4` | degrees | Galactic longitude and latitude |
| `dist_pc`, `dist_lo_pc`, `dist_hi_pc` | `<f4` | parsecs | Distance, and at parallax plus and minus one error; `dist_hi_pc` NaN when unbounded. Light years = parsecs × 3.26156 |
| `plx_mas`, `plx_err_mas`, `plx_over_err` | `<f4` | mas | The parallax used, its error, and their ratio |
| `dist_class` | `u1` label | | `sure`, `rough`, `unknown` |
| `dist_source`, `teff_source`, `mag_band`, `colour_system`, `radius_source`, `lum_source`, `vsx_type` | `u1` label | | Sources and labels; the strings are in `categories` |
| `mag`, `abs_mag`, `abs_mag_err` | `<f4` | magnitudes | Apparent and absolute magnitude in `mag_band` (V or Tycho VT) |
| `colour_index` | `<f4` | magnitudes | B−V or BT−VT, see `colour_system` |
| `teff_k` | `<f4` | kelvin | Temperature |
| `teff_is_estimate` | `u1` bool | | 1 when the temperature is estimated from the spectral type: **show it as an estimate** ("about 9,700 K, estimated from its type") |
| `radius_rsun` | `<f4` | Sun = 1 | Radius; `radius_source` says from where ([sources/star-heat.md](sources/star-heat.md)) |
| `lum_lsun` | `<f4` | Sun = 1 | Luminosity; `lum_source` says from where |
| `pm_ra_mas_yr`, `pm_dec_mas_yr` | `<f4` | mas per year | Proper motion (RA component includes cos Dec) |
| `rv_km_s` | `<f4` | km/s | Radial velocity |
| `vsx_period_d` | `<f4` | days | Period listed in VSX (not Star Search's) |
| `near`, `naked_eye`, `has_light_curve` | `u1` bool | | Within 100 ly; magnitude 6.5 or brighter; has a TESS 2-minute SPOC light curve |
| `tess_sectors` (text) | | | Sectors with a 2-minute light curve, `;`-separated, ascending ("6;7;33") |
| `gaia_dr3` (text) | | | 19-digit Gaia DR3 ID. **Never parse it as a number**: JavaScript numbers hold 15 to 16 digits |

Sizes for the full catalogue (11,756 rows): each 32-bit column is 47,024 bytes, each
one-byte column 11,756; the first view (`glon_deg`, `dist_pc`, `dist_class`, `mag`,
`teff_k`) is 199,852 bytes before compression, inside the 0.25 MB budget.

### 2. Period and amplitude: `light_features.json`

```json
{"method_version": "...", "period_source": "...", "amplitude_definition": "...",
 "stars": {"<tic_id>": {"period_d": 2.867, "amplitude": 0.62, "sector": 18}}}
```

- `period_d`: days; `null` where there is no period.
- `amplitude`: **a fraction of the star's usual brightness, peak to trough**, as the
  design assumed. Provisional definition: the 95th minus the 5th percentile of
  `flux_rel`. CORE change C5 fixes the final definition and its `method_version`.
- Real values come from C4 and C5 (through D5). In the fixtures, periods are VSX's and the
  file says so.

### 3. Light curves: `lightcurves/`

`index.json` lists every curve: `tic_id`, `sector`, `file`, `n`, `cadence_s` (120),
`downsample_method`, `t0_btjd` (the first time, in BJD − 2457000), `source` (the S3 key
of the original file) and `points_before_downsampling`. Each `<tic_id>_s<sector>.bin`
holds `n` float32 values of `time_d` (days since the first point) and then `n` float32
values of `flux_rel` (flux divided by the curve's median, so 1.0 is the usual brightness),
little-endian. At most 2,000 points. Not detrended (that is CORE change C3).

**What one dot is (corrected 2026-12-15, after F5 read the files).** A dot is **not** one
2-minute measurement. Each dot is the median of a group of consecutive good measurements
(`downsample_method`); the group size is `points_before_downsampling / n`, rounded up. In
the fixtures that is 8 measurements a dot for Algol (one dot about every 16 minutes), 9
for Polaris (18 minutes) and 6 for Proxima Centauri (12 minutes). A page that names the
spacing must take it from these two fields, never from the 120-second cadence.

**How long a curve is.** One sector, as observed: the three fixture curves span 22.5 to
24.8 days, with gaps where TESS sent its data home (up to 5.2 days, Proxima). Not "a
week".

**Values of zero or below.** `flux_rel` is a ratio of measured fluxes. For a very faint
star, PDCSAP flux can be zero or negative where the background was over-subtracted, so
such values are possible in principle; none occur in the fixtures or are expected for the
bright base stars. The map treats them as not drawable and must say how many were left
out, in words that do not call them "no measurement" (F5's choice is confirmed; its
wording is corrected in package F1b-F5b).

**File size.** The release will shard the curves (about 100 files of about 1.6 MB, never
above 4 MB each); F5 refuses any single file above 8 MiB as a safety limit. The safety
limit is the front end's own and is consistent with the shard size; it is not a property
of the data.

**For the release**, one file per curve would be about 10,700 files (the count below).
The fixtures keep one file per curve; D2 will shard the release files (about 100 files,
each with an offset table) so that a static host is not asked to serve ten thousand tiny
files. That changes only `index.json`'s `file` field and adds `offset`; F5 must read
through the index, never build file names itself.

### 4. Matches: `matches.json`

```json
{"method_version": "...", "built_at": "...",
 "stars": {"<tic_id>": {"matches": [<ten tic_ids, closest first>], "distances": [<ten numbers>]}}}
```

`distances` are distances in fingerprint space, without units, smaller is closer. Real
ones come from C6 (through D5); the fixtures' are labelled illustrative.

### 5. Fixtures: `web/public/fixtures/map/`

Cut from the real build of 2026-12-14 by `python -m starsearch.mapdata.fixtures`: 50 stars
in the format above (with Algol, Sirius, Proxima Centauri, Rigel, Betelgeuse and Deneb),
three real light curves (Algol, Polaris, Proxima Centauri), `light_features.json`,
`matches.json` and a `README.md`. The fixtures' periods, amplitudes and matches are marked
`fixture-illustrative`: show the "Illustrative" tag while they are loaded, as the design
says.

### The count the design asked for

**10,685 of the 11,756 base stars have a TESS 2-minute (SPOC, 120-second) light curve in
at least one sector**, from MAST on 2026-12-14 (median four sectors per star). Six random
stars, and Algol, Sirius, Vega, Polaris and Proxima, were checked against the public
bucket: each listed sector had its `_lc.fits` file. This is far more than the "few
thousand" first assumed: TESS's 2-minute targets favour exactly the bright and nearby
stars of the base catalogue.

### Temperatures, settled

After the 2026-12-14 build every naked-eye star has a temperature except 9 (faint
companions and white dwarfs). Order: Gaia DR3 GSP-Phot (6,043), the TIC (4,420), the
colour index (944), and last an estimate from the spectral type (95). A later change
also reads Gliese-style types ("m", "dM3") as dwarfs; it is tested offline, but the
live rebuild that would apply it stopped on a MAST read timeout on 2026-12-14, so these
counts are from the build before it. **Sirius: 9,712 K from the TIC** (TIC 322899250,
found by position because its TIC row has no HIP number), a measured value, not an
estimate. Had the TIC lacked it, the spectral-type estimate would give 9,700 K (A0V in
Mamajek's dwarf sequence), labelled as an estimate.

## Radius and luminosity: what the TIC lacks (checked 2026-12-15)

The F4 worker found that some of the best-known stars draw without a disc size or a glow.
The cause is **the source catalogue itself**, not the join and not the fixture builder.
Every one of these stars is joined to its TIC row (all have a `tic_id`), and a direct
MAST query on 2026-12-15 for six of them returned:

| Star | TIC | TIC `lumclass` | TIC `rad` | TIC `lum` | Why it is empty |
| --- | --- | --- | --- | --- | --- |
| Arcturus | 459832522 | GIANT | none | none | The TIC computes radius and luminosity only for dwarfs and subgiants with a usable parallax |
| Algol | 346783960 | none | none | none | No Gaia DR2 parallax in the TIC (too bright) |
| Betelgeuse | 269273552 | none | none | none | The same |
| Sirius | 322899250 | DWARF | 1.614 | none | No parallax in the TIC row |
| Vega | 157587146 | SUBGIANT | 2.460 | none | No luminosity given |
| Proxima Centauri | 388857263 | DWARF | 0.1537 | **0** (`e_lum` 0) | A stored zero, not a measurement: the real value is about 0.0017 Suns (not confirmed today) |

So the fixtures are right about the TIC, and the TIC is the wrong source for the brightest
and largest stars, which are exactly the ones a visitor knows.

**The fix (package D4b, SUPPORTING, Python):**

1. Treat a TIC radius or luminosity of zero or below as missing (it can only be an
   artefact), in `base_catalogue.py`.
2. Add Gaia's own estimates where the star has a Gaia row: `radius_flame` and
   `lum_flame` (with their lower and upper bounds) from Gaia DR3
   `astrophysical_parameters`, or DR4 `ap_xp` once its rows are joined. Documented on the
   Gaia source page (`docs/data/sources/gaia.md`); no new source page is needed.
3. For the stars left (the very brightest, with no Gaia row), **derive** luminosity from
   the absolute magnitude we already hold plus a bolometric correction for the star's
   temperature (from the Mamajek table, already a cited source), and radius from
   luminosity and temperature by the Stefan-Boltzmann law. Every derived value is
   labelled "derived" with its source chain, and carries the distance class's
   uncertainty.
4. Report the coverage before and after in the manifest; re-cut the fixtures.

Until D4b lands, the page must keep saying "size not yet known" and "true brightness not
yet known" for these stars: that is honest, and F4 already does it.

## Version 2 of the map concept: what the data gives, and what it cannot

Read on 2026-12-14: `docs/design/map-concept.md` (version 2) and the twelve boards in
`docs/design/concept/screens/v2/`.

| The design asks for | The data | Status |
| --- | --- | --- |
| Earth at the centre, seen from above the Galaxy's disc, true distances | `glon_deg`, `glat_deg`, `dist_pc` for every base star | **Supported** |
| Filled mark when the distance is known to within 10%, hollow otherwise | `dist_class` "sure" is exactly "within 10%" | **Supported** |
| Stars uncertain by more than half are not placed | Wasim's rule makes "unknown" anything below 3 times its error (worse than about 33%) | **Mismatch to settle**: the design's cut-off (50%) and the accepted class (33%) differ. Proposal: do not place "unknown" stars, so the decided rule wins |
| Dotted line along the line of sight showing the range | `dist_lo_pc`, `dist_hi_pc` (open-ended when the error exceeds the parallax) | **Supported** |
| Zoom steps to 1, 10, 100, 1,000 and 10,000 light years | Base catalogue: 11 stars within 10 ly, about 4,200 within 100, about 6,500 more to 1,000, about 1,070 to 10,000, 11 beyond | **Partly**: the 10,000 ly frame has only the naked-eye giants. A full frame needs stage 2 (AT-HYG to magnitude 11) or Gaia; not built |
| "Bright is not near" (Rigel, Betelgeuse far out) | Rigel 863 ly, Betelgeuse 498 ly, both in the catalogue | **Supported** |
| Colour and brightness (temperature across, true brightness up) | Temperature for 95%; absolute magnitude with uncertainty for 97% | **Supported in V-band magnitude.** True luminosity from the TIC for about 5,450 stars. Sirius now has 9,712 K (TIC) |
| Size arrangement; the portrait's disc size and glow | `radius_rsun` and `lum_lsun` from the TIC (added 2026-12-14) | **Partly**: radius for about 8,950 stars and luminosity for about 5,450 (see the manifest). Others use the portrait's "unknown" forms |
| Motion: a 10,000-year trail | Proper motion for 99.8%, radial velocity for 89% | **Supported**; trails for stars without radial velocity are on-sky only, and should say so |
| How light changes; the light curve in the panel; "Find stars like this" | 10,685 base stars have a TESS 2-minute light curve; then fingerprints and similarity (CORE C3 to C6) | **Data supported; matching waits for CORE** |
| Variability label for region names | VSX type for 3,482 base stars | **Supported** for stars brighter than about magnitude 9; fainter stars (most red dwarfs within 100 ly, such as Proxima, a known flare star) are not labelled yet |
| Each figure's source in the panel ("Hipparcos, TIC, derived, Star Search, AT-HYG") | `dist_source` and `teff_source` per star; position and magnitude come from AT-HYG | **Supported** for distance and temperature; per-field sources for position and magnitude are AT-HYG's `pos_src` and `mag_src`, not yet copied into the catalogue |
| "Copy as data, with sources": value, uncertainty, unit, source, release, date | Values, uncertainties for distance and absolute magnitude, sources, and the manifest's releases and build date | **Mostly supported.** Temperature uncertainties are not carried yet |
| Name and pronunciation | Names for all; 640-odd proper names | Pronunciations have no data source: hand-written |
| A model-written description | Not data | Optional; must use only the figures shown (the design's own rule) |

## Where the data cannot support the design (version 1 of the concept)

Read against version 1 of the concept (now `docs/design/MAP_CONCEPT-v1.md`). Kept as the
record; version 2 above supersedes it. Points 1 to 3 are resolved by version 2.

1. **"The brightest being the closest."** Not true of real stars (see above: Canopus,
   the second-brightest star, is about 309 light years away; 79 of the 101 nearest star
   rows are invisible to the eye). The design should place stars by distance and offer
   brightness as a filter and as dot size, and could make this surprise one of the
   map's lessons.
2. **Infinite zoom.** Real distances run out. Beyond a few thousand light years most
   parallaxes are rough, and HYGLike has only 598 stars beyond 10,000 light years. The
   zoom needs a visible edge: a "direction only" shell for stars whose distance is not
   known well, rather than inventing depth.
3. **3D needs distance on every star.** About 1% of AT-HYG has no distance, and AT-HYG
   gives no uncertainty. The concept rejected a 3D engine because "many distances are
   uncertain"; with the classes above, 3D becomes honest.
4. **Every star pulsing.** Only stars with a light curve can pulse. TESS 2-minute curves
   cover tens of thousands of stars per sector, mostly not the naked-eye stars a visitor
   sees first (overlap not counted). Gaia DR4's per-star measurements are sparse (dozens
   of visits over 5.5 years), too sparse to animate as a smooth pulse; a pulse from Gaia
   would have to be a folded model, labelled as such.
5. **Colour from temperature.** Available from Gaia DR4 `teff` and TIC `Teff`, but not in
   AT-HYG, whose `ci` mixes two colour systems. Without a conversion, stars of the same
   colour would be tinted differently depending on their catalogue.
6. **"Calculated size."** AT-HYG has no radius. Gaia DR4 `ap_xp` and the TIC do, for
   subsets. Stars without one must say "size unknown", not get a default.
7. **The "Light" arrangement and "stars like this"** need fingerprints (Tool 2) and a
   similarity search (Tool 3). That is CORE work, not started.
8. **Pronunciations** ("(al-gol)") have no data source. Hand-written, for the 640 named
   stars at most.
9. **AI-generated ASCII portraits** (Wasim's idea): the data can drive them
   deterministically (temperature to colour, radius to size, variability class to
   pattern). If a model writes them, the panel must say so, and the same star should
   always get the same portrait.
10. **Performance budget.** The concept's "star file for one sector under 400 KB" fits
    the estimate above (about 0.48 MB raw for 20,000 stars before compression). The
    Earth-centred map's deeper stages need tiles; one file will not do.

## The 3D view: `web/public/data/space/` and `web/public/data/pictures/`

Built by `python -m starsearch.mapdata.space --out ... --stars web/public/data/map/stars --cache ...` and `python -m starsearch.mapdata.pictures --out ... --cache ...`.

- `space.json`: the layers and their counts, landmarks with all three coordinates, constellation figures as runs of our star numbers, credits.
- `hot`, `clusters`, `globulars`, `galaxies` (`.bin`): 6 bytes an object, three little-endian 16-bit numbers. Longitude = (n + 0.5) / 65536 x 360. Latitude = n / 65535 x 180 - 90. Distance = 10^(1 + n / 65535 x 10) light years. `clusters`, `globulars` and `galaxies` are in the same order as the flat map's files, so `data/deep/names.json` names them too.
- `far-stars/`: real stars of four other galaxies, each in a box of its own ([sources/far-stars.md](sources/far-stars.md)).
- `galaxy-places.json` and `supernovae.json`: real places inside other galaxies, by the galaxy's name in `../deep/names.json` ([sources/galaxy-places.md](sources/galaxy-places.md)).
- `../map/planet-names.json`: official names of planets, their names written out, and the names people know for stars that are only a number on our map ([sources/planet-names.md](sources/planet-names.md)).
- `famous-quasars.json`: names, stories and weights for 33 quasars in the cubes ([sources/famous-quasars.md](sources/famous-quasars.md)).
- `shapes.bin`: 5 signed bytes per row of `galaxies`. The disc's axis (x, y, z, 127 = 1), 20 x log10(radius / 100 light years) or 0 where no size is listed, and 10 x type + stage. 11 is a faint round dwarf.
- After both `deep` and `space`, run `python -m starsearch.mapdata.neighbours --data web/public/data --cache ...`: it adds the small galaxies near us at the end of `galaxies` and gives names to others ([sources/neighbours.md](sources/neighbours.md)).
- After that, `python -m starsearch.mapdata.moregalaxies --data web/public/data --cache ...` adds galaxies that Cosmicflows-4 lacks, again at the end ([sources/more-galaxies.md](sources/more-galaxies.md)). `added` in `deep.json` and `space.json` lists from which row on each other list begins. Then run `galaxyfaces` and `galaxytiles`, and last `ownphotos`, which measures 69 tilts on its pictures.
- `photos/`: a photograph for each of 265 galaxies, all of them on one small sheet, and the list of where each comes from ([sources/own-photos.md](sources/own-photos.md)).
- `nebulae/`: a picture without stars for each of 96 nebulae, and the list of where each lies and comes from ([sources/nebula-photos.md](sources/nebula-photos.md)). Made by `python -m starsearch.mapdata.nebulaphotos`.
- The names people say ("Messier 2" for NGC 7089) come from one table, `spoken.py`, which `deep`, `nebulae` and `guide` use for what they write. Since the third round of wonders it has 19 nicknames of galaxies too ("Sculptor Galaxy" for NGC 253). The number stays as another name in `guide/names.json`.
- `field.bin`, `field.json`: the pieces of the Hubble Ultra Deep Field, 9 little-endian 16-bit numbers each. `field.json` names the columns, their ranges and the credits.
- `*.webp`: maps with longitude 0 in the middle, growing to the right for worlds and to the left for the sky. `night`: city light. `clouds`: how much cloud, white is all. `*_relief`: red and green are the slope of the ground to the east and to the north. `sun_field`: the Sun's magnetism, grey is none. `rings`: Saturn's rings from the inside out. `galaxies`: 64 photographs on one sheet; `famous`: eight more. `deepfield`: the cut-outs. `*_small`: the same for phones. `oldest_light`: grey, 128 is the average, one step is 300/127 millionths of a degree. `pictures.json` holds the share of each world nobody has photographed.
- `tiles/<map>/<column>_<row>.webp`: the same maps cut into 1,024-pixel squares with an 8-pixel rim, for close up. Only the ones in view are fetched.

Where the pictures come from (each is credited on "About the data"):

| Picture | Source | Taken |
|---|---|---|
| Earth, ground | NASA Blue Marble Next Generation, through GIBS | 2004 |
| Earth, clouds | NOAA-20 and NOAA-21 (VIIRS), through GIBS | 20 March 2026; the date line is blended with the 21st |
| Earth, city lights | NASA Black Marble, through GIBS | 2016 |
| Moon, ground and hills | Lunar Reconnaissance Orbiter (NASA's CGI Moon Kit) | by mission |
| Mercury, Mars, Jupiter, Pluto, Charon and the moons | USGS Astrogeology map service (MESSENGER, Viking, Cassini, Galileo, Voyager, New Horizons) | by mission |
| Hills of Mars and Mercury | Laser and camera height maps, through CDS hips2fits | by mission |
| True colours of each world | One natural-colour photograph each from NASA's image library; the numbers (PIA...) are in `pictures.py` | by mission |
| Saturn's rings | Cassini pictures PIA11142 (lit side) and PIA08389 (from behind) | by mission |
| Sun, magnetism | SDO/HMI synoptic map, rotation 2317 | 2026 |
| Sky | Gaia, through CDS hips2fits | |
| Oldest light | Planck release 3, through IRSA | |
| Galaxies to borrow | Sloan survey, release 18 | |
| Famous galaxies | DSS2 and Sloan, through CDS hips2fits | |
| Deep field | Hubble picture heic0406a; distances from Rafelski et al. 2015 (J/AJ/150/31) | 2003 to 2004 |

**DSS2 is copyrighted.** The archive's policy (stdatu.stsci.edu/data_use.html, read 2026-12-24) lets non-profit work use it freely with credit, and asks for written permission for anything sold. The colour map of Gaia's sky is under the Open Database Licence, which asks for credit and the same licence on anything derived from it. Read each source's terms again before any use that earns money.

Redshifts here are corrected for our motion against the oldest light (370 km/s); the flat map's are not yet.
