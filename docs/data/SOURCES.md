# Open data sources for Star Search

Checked 2026-12-13 against each provider's own pages, within a budget of about forty
searches and page reads. Each source has its own page under `sources/`, where every fact
that can change carries the URL it was read on and the date. Anything not read today is
marked **not confirmed**. On 2026-12-13 (Phase 2) the first-set services and several
others were queried live; every request and its result is in
[CONNECTIVITY.md](CONNECTIVITY.md), and the source pages mark what those queries
settled as "observed". `python -m starsearch.data.connectivity` repeats the first-set
checks. What the sky map needs from the data is in [MAP_DATA.md](MAP_DATA.md).

## The result

- **Start with four:** TESS 2-minute light curves from the public AWS bucket (with the
  TESS Input Catalog to name and place each star), AAVSO VSX for labels, the AT-HYG star
  database for the map, and one HiPS sky survey through Aladin Lite for imagery. SIMBAD,
  VizieR and X-Match are used as services to join them.
- **Biggest change since the old docs:** Gaia Data Release 4 came out on 2 December 2026
  with every star's individual brightness measurements over 66 months. It is the
  strongest second light-curve source, and it is licensed for non-commercial use only.
- **JWST does not feed the matching engine.** It can give a star's page a picture or a
  spectrum.
- **Cost of the first set:** about $0.10 a month of storage and $0.20 once for uploads
  at 20,000 stars, with visitor traffic inside the free 100 GB a month up to about
  40,000 visits. Arithmetic below.

## Index of source pages

| Page | Source | Verdict |
| --- | --- | --- |
| [tess.md](sources/tess.md) | TESS light curves and the TESS Input Catalog (MAST, AWS) | First set |
| [aavso.md](sources/aavso.md) | AAVSO VSX and International Database | First set (VSX) |
| [sky-catalogues.md](sources/sky-catalogues.md) | AT-HYG and HYG; Hipparcos, Tycho-2, Yale BSC, 2MASS, WISE, Pan-STARRS, SDSS | First set (AT-HYG) |
| [sky-imagery.md](sources/sky-imagery.md) | HiPS surveys and Aladin Lite | First set (one survey) |
| [cds.md](sources/cds.md) | SIMBAD, VizieR, X-Match | First set, as services |
| [gaia.md](sources/gaia.md) | Gaia DR3 and DR4 (ESA) | In use: distances, and DR4's black holes. Light curves: second wave |
| [ztf.md](sources/ztf.md) | Zwicky Transient Facility (IRSA) | Second wave |
| [kepler-k2.md](sources/kepler-k2.md) | Kepler and K2 (MAST, AWS) | Second wave |
| [asas-sn.md](sources/asas-sn.md) | ASAS-SN Sky Patrol v2 | Second wave |
| [nasa-exoplanet-archive.md](sources/nasa-exoplanet-archive.md) | NASA Exoplanet Archive | In use: planets near ([planets.json](../../web/public/data/map/planets.json)) and far ([far-planets.md](sources/far-planets.md)) |
| [jwst.md](sources/jwst.md) | James Webb Space Telescope (MAST, AWS) | Leave out; star pages later |
| [hubble.md](sources/hubble.md) | Hubble Space Telescope (MAST, AWS) | Leave out |
| [ogle.md](sources/ogle.md) | OGLE Collection of Variable Stars | Leave out |
| [atlas.md](sources/atlas.md) | ATLAS variable star catalogue and forced photometry | Leave out |
| [gcvs.md](sources/gcvs.md) | General Catalogue of Variable Stars | Leave out (reached through VSX and SIMBAD) |
| [rubin.md](sources/rubin.md) | Vera C. Rubin Observatory | Leave out until public |
| [wikipedia.md](sources/wikipedia.md) | Wikipedia, for the facts on the cards | In use since 2026-12-25 |
| [guide.md](sources/guide.md) | Openings of articles (Wikipedia, Wikidata), nicknames (OpenNGC), borders of the constellations, places of time zones | In use since 2026-12-25 |
| [nebulae.md](sources/nebulae.md) | Clouds of glowing gas, remnants of supernovas, dying stars (ten lists) | File ready since 2026-12-25; the model that draws them is being built |
| [neighbours.md](sources/neighbours.md) | The small galaxies near us, and names for 7,600 others | In use since 2026-12-25 |
| [more-galaxies.md](sources/more-galaxies.md) | 4,836 galaxies with a measured distance that Cosmicflows-4 lacks, Messier 81 among them (HECATE) | In use since 2026-12-27 |
| [feeding.md](sources/feeding.md) | Black holes that pull gas from a star, such as Cygnus X-1 | On the map since 2026-12-25 |
| [heart.md](sources/heart.md) | The stars that go round the Milky Way's own black hole | In use since 2026-12-27 |
| [dust.md](sources/dust.md) | A measured 3D map of the dust between the stars | In use since 2026-12-26 |
| [dust-near.md](sources/dust-near.md) | The dust within 4,000 light years in finer steps (Edenhofer and others 2024) | Built 2026-12-26, drawn since then |
| [density.md](sources/density.md) | How crowded with galaxies each place is, and where nobody has looked: our own count of four surveys | In use since 2026-12-26 |
| [star-tiles.md](sources/star-tiles.md) | Two million of Gaia's stars, cut into cubes of space | In use since 2026-12-26 |
| [far-stars.md](sources/far-stars.md) | 565,000 real stars of Andromeda, Triangulum and both Magellanic Clouds (Gaia DR4), and 20 with a story | Built 2026-12-26, drawn since then |
| [galaxy-places.md](sources/galaxy-places.md) | 98 places with a story in 32 other galaxies (NED, Wikipedia), and 1,506 stars that blew up in 1,202 galaxies (Asiago Supernova Catalogue) | Built 2026-12-27; the list on a galaxy's card is being taught to use them |
| [far-planets.md](sources/far-planets.md) | 5,567 confirmed planets of 4,222 stars beyond our own list, from NASA's archive and five large papers | In use since 2026-12-26 |
| [voids.md](sources/voids.md) | 809 voids between the galaxies | In use since 2026-12-26 |
| [galaxy-shapes.md](sources/galaxy-shapes.md) | Measured size and tilt for 142,000 galaxies, and arms, bars and mergers (HyperLEDA, Siena Galaxy Atlas, Zoobot) | In use since 2026-12-26 |
| [star-clusters.md](sources/star-clusters.md) | How old, wide and heavy 4,084 open clusters are, and how packed and flat 161 globular ones | In use since 2026-12-27 |
| [double-stars.md](sources/double-stars.md) | Measured orbits of 478 double stars (Sixth Catalog of Orbits of Visual Binary Stars) | In use since 2026-12-27 |
| [planet-faces.md](sources/planet-faces.md) | What telescopes found on 25 planets of other stars: day and night heat, how dark, clouds or bare rock | In use since 2026-12-27 |
| [star-heat.md](sources/star-heat.md) | Published heats of 5,800 of our stars (PASTEL), eleven single papers, and how width and light follow from them | In use since 2026-12-27 |
| [own-photos.md](sources/own-photos.md) | Own photographs of 265 galaxies, from raw light (Legacy Surveys, SDSS, Digitized Sky Survey, NSNS, Gaia). 40 of them are not for profit | Built 2026-12-27 |
| [nebula-photos.md](sources/nebula-photos.md) | Pictures of 69 nebulae without their stars (Northern Sky Narrowband Survey, Hubble, Webb, ESO, NOIRLab, Chandra and others; Gaia for the stars). 24 of them are not for profit | Built 2026-12-27 |
| [galaxy-cubes.md](sources/galaxy-cubes.md) | 1.48 million galaxies and 173,000 quasars of nine surveys, each once, in cubes (DESI, SDSS, 2MRS, 6dFGS, 2dFGRS, GAMA, HIZOA, Quaia, Milliquas) | In use since 2026-12-26 |
| [planet-names.md](sources/planet-names.md) | 160 official names of planets and known names for 261 of their stars (NASA Exoplanet Archive, IAU), and 28 famous stars named by hand | Built 2026-12-26; the search is being taught to use it |
| [quasar-looks.md](sources/quasar-looks.md) | Jets, beams, dust and the several pictures of the famous quasars, from nine papers and the CASTLES survey | In use since 2026-12-27 |
| [famous-quasars.md](sources/famous-quasars.md) | Names, stories and weights for 33 famous quasars and blazars (Milliquas for their places, a paper for each story) | Built 2026-12-26; the search is being taught to use it |
| [next-catalogues.md](sources/next-catalogues.md) | Fifteen open catalogues and four that are locked or worth asking about | Survey of 2026-12-25, in the order to add them. Numbers 2 to 5 are in use |

## What the matching engine needs

Star Search "matches stars by how their light changes". The engine needs light curves:
many stars, measured the same way, often enough and for long enough to show the
pattern. These are the sources that provide them.

| Source | Sky | Cadence | Baseline per star | Brightness range | Stars | Access | Status of these facts |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TESS 2-minute (SPOC) | Nearly all-sky, sector by sector | 2 min | ~27 days per sector (27.88 observed); more where sectors repeat | Bright stars | Tens of thousands per sector (proposer-chosen) | AWS, no account | Bucket, layout, file format and 2-minute cadence observed; targets per sector not counted |
| TESS FFI light curves (QLP, TGLC, TESS-SPOC) | Nearly all-sky | 30 min, 10 min, then 200 s | ~27 days per sector | Fainter than 2-minute targets | Millions | AWS, no account | Data sets on AWS verified; the rest not confirmed |
| Kepler | One field (~0.25% of sky) | 30 min | ~4 years, continuous | Moderately faint | 180,000+ | AWS, no account | Star count and cadence verified |
| Gaia DR4 epoch photometry | Whole sky | Sparse: dozens of visits set by the scanning law | 66 months | Faint, but the brightest stars are missing | ~2 billion with good data; 121.8 billion records | Archive queries; ~7.2 TB table | Release, table size verified; per-star counts not stated |
| ZTF | North of about −30° | Every few nights | Since 2018 | Fainter (bright stars saturate) | Not stated | API, Parquet, HATS on AWS | Release and access verified; depth and cadence not confirmed |
| ASAS-SN Sky Patrol v2 | Whole sky | Nightly | Since 2011 to 2017 depending on band | Bright to moderate | 111 million targets | Python client, no account stated | Count, cadence verified; band and depth not confirmed |
| JWST, Hubble | Chosen targets | Hours, for single targets | Hours to days | Varies | A handful of time series | AWS, MAST | Not a survey |

**Which to start with.** TESS 2-minute light curves from one sector, as Tool 1 already
plans. They are clean, evenly sampled, free on AWS with no account, and the code
(`src/starsearch/data/tess.py`) is shaped for them. Pair them with **VSX labels**, so
that the twin finder can be tested on many stars at once: a known eclipsing binary's
twins should mostly be eclipsing binaries. Add **TESS FFI light curves** when the
proposer-chosen 2-minute sample proves too narrow, and **Gaia DR4 epoch photometry** or
**ZTF** when longer periods matter.

**Being straight about JWST.** JWST is a pointed observatory with a small field of
view. It does not survey the sky, so it cannot give light curves for thousands of
stars, and its time-series work is spectroscopy of single transiting planets over a few
hours. For a project about how the light of many stars changes over time, its data add
almost nothing to matching. It can still earn a place: on a star's page, an image or
spectrum of a famous system that Webb studied is a strong "up close" moment for a
visitor, and the public data are on AWS with no account. That is a star-page feature for
after the map shows individual stars.

## What a map for all ages needs

| Need | First-set source | Why it is enough | Later |
| --- | --- | --- | --- |
| Position on the sky | AT-HYG | Merges Hipparcos, Tycho-2 and Gaia DR3 for ~2.5 million stars | Gaia DR4 for a "zoom deeper" mode |
| Brightness as seen | AT-HYG magnitudes | Covers every naked-eye star, which Gaia alone misses | |
| Colour | AT-HYG `ci` (B−V or Tycho BT−VT; present for 98.8% of HYGLike stars, observed) | Gives the red-to-blue tint that children notice first | Gaia BP−RP |
| Distance | AT-HYG (from Hipparcos and Gaia parallaxes) | Enough for "how far" in light years, rounded | Gaia DR4 |
| Names people know | AT-HYG proper names and Bayer names; SIMBAD for any star on demand | A few hundred stars have names; the rest show catalogue names | |
| Real sky imagery | One HiPS colour survey through Aladin Lite | No hosting; zoomable; copyright checked per survey | Infrared or Gaia-based HiPS layers |
| How the light changes | TESS light curves, linked by TIC, HIP or TYC ID | The bridge from map to engine | Gaia DR4, ZTF, ASAS-SN |

The smallest set that covers the map: **AT-HYG + one HiPS survey**, with **SIMBAD** for
names on demand. The link to the engine runs through the **TIC**.

## Recommendation

### First set

| Source | Why | The single most important caveat |
| --- | --- | --- |
| **TESS 2-minute light curves, with the TIC** | Clean, public, free on AWS, already designed for | The 2-minute targets are chosen by proposers, so they are a biased sample of stars. (The S3 layout is now confirmed, and the TIC answers through the MAST API with no account) |
| **AAVSO VSX** | The fullest list of known variable types and periods: labels to test the engine and names for the map | No licence is stated; follow AAVSO's citation guidelines and ask before showing AID light curves publicly |
| **AT-HYG v4.0 (astronexus, now on Codeberg)** | One file with positions, magnitudes, colours, distances, motions, IDs and names for the map | CC BY-SA 4.0: anything we publish from it must be share-alike. It includes Gaia DR3 data, licensed non-commercial; how the two combine is not confirmed. It has no distance uncertainties |
| **One HiPS survey via Aladin Lite** | Real sky pictures with zero hosting | Each survey has its own copyright. DSS2 colour is usable with credit; Mellinger is "All rights reserved" (both observed) |

### Second wave

Gaia DR4 (epoch photometry and variability labels), ZTF via its HATS copy on AWS,
TESS FFI light curves, Kepler, ASAS-SN, and the NASA Exoplanet Archive for a "has
planets" badge and to flag transit look-alikes.

### Leave out, and why

- **JWST and Hubble:** pointed telescopes; no light curves for many stars. Keep as a
  star-page idea in `docs/product/roadmap.md`.
- **Rubin:** data rights holders only today.
- **OGLE:** crowded southern fields, little overlap with TESS targets or with the stars
  a visitor knows.
- **ATLAS:** the catalogue is from 2018; forced photometry needs an account and is per
  object.
- **GCVS:** its names reach us through VSX and SIMBAD.
- **2MASS, WISE, Pan-STARRS, SDSS as catalogues:** colours and depth beyond what a first
  map needs. They may appear later as HiPS image layers.

## What it costs

Published prices used, US East (N. Virginia):

- Transfers from an S3 bucket to any AWS service in the same Region are free; the first
  100 GB a month of transfer out to the internet is free, aggregated across all services
  and Regions. [AWS S3 pricing](https://aws.amazon.com/s3/pricing/?nc=sn), read
  2026-12-13.
- S3 Standard storage $0.023 per GB-month (first 50 TB); PUT and LIST $0.005 per 1,000;
  GET $0.0004 per 1,000; transfer out $0.09 per GB for the first 10 TB after the free
  100 GB. From [a third-party summary dated 2026-10-09](https://upstash.com/blog/aws-s3-pricing-explained-2026),
  read 2026-12-13, because the AWS page as read did not show its price table; the GET
  price also appears on the AWS page. **Check against the AWS pricing calculator before
  relying on these.**

Observed on 2026-12-13: one light-curve file is 2,039,040 bytes and holds 20,076 points
(18,278 usable). Still an assumption: one TESS sector has about 20,000 2-minute targets.

**Reading TESS data.** The bucket is public and read without signing requests, so its
costs are not billed to us. In `us-east-1`, reads into Lambda are free. Downloading one
sector to a laptop: 20,000 × 2 MB = 40 GB, billed to nobody on our side.

**What we store** (one sector, 20,000 stars):

| Item | Arithmetic | Size |
| --- | --- | --- |
| Cleaned light curves (time and flux, float32) | 20,000 points × 2 × 4 bytes = 160 KB per star; × 20,000 stars | 3.2 GB |
| One plot per star | ~50 KB (assumption) × 20,000 | 1.0 GB |
| Fingerprints | 20,000 stars × 32 numbers × 4 bytes | 2.6 MB |
| Map star file (stars to about magnitude 9, assumption) | ~120,000 stars × 16 bytes | 1.9 MB |
| VSX labels for those stars | small | under 10 MB |
| **Total** | | **about 4.2 GB** |

- Storage: 4.2 GB × $0.023 = **$0.10 a month**.
- Uploads, once: 40,000 objects (light curves and plots) ÷ 1,000 × $0.005 = **$0.20**.
- Visitor reads: 10,000 page views × 3 files = 30,000 GETs ÷ 1,000 × $0.0004 = **$0.012
  a month**.
- Visitor traffic: one visit loads the map file (1.9 MB) and three light curves (3 ×
  160 KB = 0.48 MB), about 2.4 MB. 100 GB ÷ 2.4 MB ≈ 41,000 visits a month free. At
  50,000 visits: 50,000 × 2.4 MB = 120 GB, so (120 − 100) × $0.09 = **$1.80 a month**.
- Sky imagery: served by CDS's HiPS servers, so **$0** to us.

Compute (Lambda) is not costed here: its prices were not read today. At 1,000 stars, as
Tool 1 plans, the storage and upload figures shrink twentyfold.

## Rules we must follow

For the recommended first set, plus Gaia because the map database contains Gaia data.

| Source | Licence or terms | What we must do | Source of the rule | Status |
| --- | --- | --- | --- | --- |
| TESS data (MAST, AWS) | "Public domain. Attribution required for refereed scientific papers." | Credit TESS and MAST on the site; in any paper, use MAST's acknowledgement and data DOI | [AWS registry: TESS](https://registry.opendata.aws/mast-tess/), 2026-12-13 | Licence verified; MAST's exact acknowledgement text not confirmed |
| TIC (MAST) | MAST terms | As above; cite the TIC paper (Stassun et al. 2019, not confirmed) | Not read | Not confirmed |
| AAVSO VSX | No licence named; guidelines users are "requested" to follow | Cite Watson, Henden and Price 2006 (SAS Symposium 25, 47); thank AAVSO; notify aavso@aavso.org of publications | [AAVSO data usage](https://mintaka.aavso.org/sites/default/files/2025-10/Data_Usage_25-10-01.pdf), 2026-12-13 | Verified |
| AAVSO AID (if used) | As above | Thank the AAVSO observer community; ask before republishing light curves | same | Verified (the "ask" is our own caution) |
| AT-HYG | CC BY-SA 4.0 | Credit astronexus (David Nash, not confirmed) and link the licence; publish any derived star database under CC BY-SA 4.0 | [codeberg.org/astronexus/athyg](https://codeberg.org/astronexus/athyg) README, 2026-12-13 | Verified |
| Gaia (inside AT-HYG; directly in wave two) | CC BY-NC 3.0 IGO; commercial use under ESA archive terms | Credit ESA/Gaia/DPAC with the release's credit line and DOI; no commercial use without checking ESA terms | [Gaia licence](https://cosmos.esa.int/web/gaia-users/license), 2026-12-13 | Licence verified; credit line for DR4 "to be provided later" |
| Aladin Lite | LGPL-3.0-or-later | Keep the Aladin logo and link visible; keep the licence notice | [aladin-lite README](https://www.github.com/cds-astro/aladin-lite), 2026-12-13 | Verified |
| DSS2 colour HiPS (recommended survey) | "Digitized Sky Survey - STScI/NASA, Colored & Healpixed by CDS"; tiles CNRS/Unistra | Show that line and the `obs_ack` acknowledgement; read STScI's DSS copyright page before launch | `properties` file, observed 2026-12-13 | Credit observed; STScI terms not read |
| SIMBAD, VizieR, X-Match | CDS service terms; each VizieR catalogue has "rules of usage" | Stay under ~5 to 10 queries a second; batch; cache; credit CDS (and Wenger et al. 2000 for SIMBAD, not confirmed) | [astroquery SIMBAD docs](https://docs.astropy.org/projects/astroquery/en/latest/simbad/simbad.html), 2026-12-13 | Rate limit verified; credit text not confirmed |

## Things that surprised us in Phase 1, or contradict the old docs

- **Gaia DR4 is out (2 December 2026)** and includes epoch photometry for the whole sky:
  a second light-curve source the old docs did not consider.
- **Gaia's licence is non-commercial** (CC BY-NC 3.0 IGO). It does not bind this project
  today, but it would bind a paid product, and AT-HYG mixes it into a share-alike file.
- **The TIC is not in the AWS bucket.** The old docs say TESS data need no account and
  live on S3, which is true for light curves, but naming and placing stars needs MAST.
- **The S3 key layout in `tess.py` was unconfirmed** in Phase 1 (no provider page shows
  it). Phase 2 confirmed it against the live bucket.
- **ZTF's own pages disagree** on the current public release (DR24 on the mission page,
  "dr18" in the API notes). Pin the release in code.
- **MAST's cloud copy has an STScI-managed HATS copy of Gaia DR3**, which may make
  cross-matching TESS stars to Gaia cheap from inside AWS.

## Found in Phase 2 (2026-12-13, live queries)

- **The TESS layout in `tess.py` is right**, and the cloud copy holds sectors 1 to 109.
- **The TIC answers through the MAST API** with no account: one call gives position,
  distance with its error, temperature, radius and Gaia, TYC and 2MASS IDs.
- **AT-HYG moved to Codeberg and is now v4.0**, stored with Git LFS; the GitHub copy is
  frozen.
- **Gaia DR4 is live in the archive's TAP service** (120 tables), but its per-star light
  curves are not a TAP table, and the light-curve service was down during the check.
- **The Mellinger sky survey is "All rights reserved."** Use DSS2 colour.
- **CDS's own SIMBAD and TAPVizieR endpoints were unavailable from here**; the Harvard
  and CfA mirrors worked. ZTF's API took 151 seconds for one star.
- The example star, TIC 25155310, is the planet host WASP-126.

## Still to check (not confirmed today)

JWST exclusive access lengths per programme type; Rubin's proprietary period; TESS
targets per sector and FFI cadences; the TIC's total size; Gaia DR4 epoch photometry
access and format; Gaia star counts by distance; ZTF and
ASAS-SN licences and acknowledgement text; VSX size; GCVS size and licence; CDS
acknowledgement text and X-Match limits; every row of the "catalogues behind them" table
in `sky-catalogues.md`; HiPS survey copyrights; the AWS S3
price table on AWS's own page; Lambda prices.
