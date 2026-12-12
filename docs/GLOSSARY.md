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
