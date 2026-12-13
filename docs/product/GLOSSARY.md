# Glossary

Plain definitions of the terms this project uses. Add a term the first time it
confuses you.

**Cadence.** How often a brightness measurement is taken. The TESS light curves we use
have one point every two minutes.

**Detrending.** Removing slow drift from a light curve so that the short-lived changes
stand out. We do it by dividing by a rolling median.

**Eclipsing binary.** Two stars orbiting each other so that, from Earth, each passes in
front of the other. The light curve shows regular deep dips.

**FITS.** The file format astronomers use for images and tables. Each file has numbered
sections called HDUs. In a TESS light curve file, HDU 1 holds the table of measurements.

**Flux.** The amount of light measured from a star. A light curve plots flux against time.

**Light curve.** One star's brightness measured repeatedly over time.

**PDCSAP flux.** The flux column in a TESS light curve that has had known instrument
effects removed. It is the column we start from.

**Quality flag.** A number attached to each measurement. Zero means nothing went wrong.
Anything else marks a problem, such as the spacecraft moving.

**Sector.** A patch of sky that TESS watches for about 27 days before moving on.
Sectors are numbered from 1.

**TESS.** The Transiting Exoplanet Survey Satellite, a NASA space telescope launched in
2018 that measures the brightness of stars across most of the sky.

**TIC ID.** A star's number in the TESS Input Catalog. It is how we name a star.

**Transit.** A planet crossing in front of its star, seen as a small, brief dip in the
light curve.

## Added 2026-12-13

**ADQL and TAP.** ADQL is a dialect of SQL for astronomy tables. TAP is the standard
web protocol that runs an ADQL query on an archive and returns a table. Gaia, SIMBAD,
VizieR, MAST and the NASA Exoplanet Archive all offer it.

**CORE, SUPPORTING, PLUMBING.** The three study tiers every source file declares. CORE
is code Wasim must explain line by line; SUPPORTING, its approach and trade-offs;
PLUMBING, only what it does. Defined in `CLAUDE.md`.

**Cross-match.** Finding the same star in two catalogues, by its position (within a
small radius, allowing for its motion) or by a shared identifier.

**Data release (DR).** A fixed, versioned edition of a survey's data, such as Gaia DR3
or ZTF DR24. Results should say which release they used.

**Epoch photometry.** The individual brightness measurements of a star, one per
observation, as opposed to its average brightness. A light curve is epoch photometry
plotted against time.

**Exclusive access period.** The time after an observation during which only the team
that proposed it may use the data. JWST and Hubble data are public only after it ends.

**FFI (full-frame image).** A picture of a whole TESS camera's field. Light curves
made from FFIs cover far more stars than the hand-picked 2-minute targets, at a slower
cadence.

**HiPS.** Hierarchical Progressive Survey: a sky image cut into tiles at many zoom
levels, like an online street map, so that a browser can pan and zoom over the whole
sky. Aladin Lite displays HiPS.

**HLSP (high-level science product).** A data set made by a science team from mission
data and published through MAST, such as the QLP or TGLC light curves from TESS.

**Walkthrough.** The study note that comes with each CORE change, in
`docs/learning/walkthroughs/`.

## Added 2026-12-13 (Phase 2)

**MCP (Model Context Protocol).** The open standard through which an AI agent
discovers and calls a service's tools. Star Search's agent access is designed on it
(`docs/architecture/AGENT_ACCESS.md`).

**Parallax.** The small shift in a star's position as Earth goes round the Sun. Distance
in parsecs is one divided by the parallax in arcseconds. When its error is large
compared with the parallax, the distance is unreliable.

**Provenance.** The record that comes with a result saying exactly where it came from:
the query, the data release, when it was fetched and which code shaped it.
