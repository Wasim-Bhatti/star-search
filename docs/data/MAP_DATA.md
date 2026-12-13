# What the map needs from the data

Written 2026-12-13 for Wasim's direction of that day. Numbers marked **observed** come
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

**Proposal** (SUPPORTING code when built; thresholds for Wasim to confirm):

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
`docs/architecture/AGENT_ACCESS.md`).

## Licences that follow the data

| Data in the map files | Licence | What it forces |
| --- | --- | --- |
| AT-HYG positions, names, magnitudes, motions | CC BY-SA 4.0 | Credit astronexus; **the map's star files must be published under CC BY-SA 4.0** |
| Gaia DR3 values inside AT-HYG, and any Gaia DR4 values we add | CC BY-NC 3.0 IGO | Credit ESA/Gaia/DPAC; no commercial use without checking ESA's terms |
| TESS light curves, TIC values | "Public domain. Attribution required for refereed scientific papers." | Credit TESS and MAST |
| VSX types | No licence stated; citation requested | Cite VSX; keep to types and periods |
| DSS2 colour imagery (if shown) | STScI/NASA; tiles CNRS/Unistra | Show the credit line and acknowledgement |

A "Credits and data" panel is required, not optional.

## Where the data cannot support the design

Read against `docs/design/MAP_CONCEPT.md` as it stood on 2026-12-13 (the Phase 1
concept, with a 2D "Sky" and a "Light" arrangement; the designer is revising it for the
Earth-centred map). Each point says what the data allows instead.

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
