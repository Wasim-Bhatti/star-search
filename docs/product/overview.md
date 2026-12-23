# Star Search

## In one sentence

One Earth-centred map of the stars, simple enough for anyone to hold, where choosing a star shows its figures, a portrait and its light curve, and finds other stars whose light changes the same way.

## Who it is for

In Wasim's words: "Amateur astronomers / students at first, with the potential of it becoming an actual tool used for astronomy research, to uncover different trends, patterns, etc, not seen before." So it must be correct enough that a researcher would trust it, and say where every number comes from.

It is also his study project: he wants to explain its ideas in an interview. Code he must be able to explain is marked CORE and waits for his review ([`../learning/study-rules.md`](../learning/study-rules.md)).

## What it does

The first public map, v0.1:

1. **Around us.** Everything from the nearest star to the oldest light, at its true distance from Earth: 17,765 stars, star clusters, the Milky Way, galaxies, the cosmic web and quasars.
2. **Colour and brightness.** Temperature across, true brightness up, with the uncertainty shown.
3. **How light changes.** Stars with a TESS light curve, placed by two measured numbers: main period and amplitude.
4. **One star's panel.** Its figures with their sources, a portrait drawn in characters by a fixed rule from temperature, size and brightness, and its light curve if it has one.
5. **Find stars like this.** The ten nearest stars by the fingerprint of their light.
6. **Ask the map.** Search by name or number; filter by what has been measured; download the answer; share a view as a link.
7. **Credits and data.** The notices each source requires, and "Copy as data, with sources".

## What it does not do

- Not in v0.1: the "In our sky", "Size" and "Motion" arrangements; tools for agents; deeper zoom data; Gaia DR4 light curves.
- It earns nothing. It is non-commercial, which is what lets it show Gaia data (CC BY-NC) with ESA's credit.
- No figure without a source. Anything illustrative is labelled illustrative.

## Beta means

v0.1 public: the map around us with real stars, one star's panel, how light changes, stars like this, and credits. It goes public only when Wasim has reviewed the CORE code it is built on.

## Where it runs

| | |
|---|---|
| Repository | `Wasim-Bhatti/star-search`, working branch `phase-2`, production branch `main` |
| Hosting | Vercel, a static build of `web/` (Root Directory `web`). A preview builds from each push to `phase-2` |
| Data | Built offline by `python -m starsearch.mapdata.build` into column files the browser reads. No server, no database |
