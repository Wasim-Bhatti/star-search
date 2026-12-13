# Sky imagery for a web map: HiPS and Aladin Lite

Checked 2026-12-13. A fact marked with a link was read on that page on that date. A
fact marked **not confirmed** comes from earlier knowledge. Live queries made on
2026-12-13 are recorded in [CONNECTIVITY.md](../CONNECTIVITY.md) and marked "observed"
where they settle a fact; a source page without such a note was not queried.

## In short

**HiPS** (Hierarchical Progressive Surveys) cut whole-sky images into tiles at many zoom
levels, so a browser can pan and zoom across the sky like a street map. **Aladin Lite**
is CDS's open-source JavaScript viewer for HiPS. Together they give the map real sky
pictures without us hosting any images. Each HiPS survey has its own copyright, which
must be checked one by one.

## Facts

| Item | Value | Source |
| --- | --- | --- |
| HiPS standard | Developed by CDS from 2009; an IVOA Recommendation (HiPS 1.0) | [CDS HiPS page](https://aladin.cds.unistra.fr/hips), 2026-12-13 |
| Number available | "1359 HiPS are currently available from twenty HiPS servers" | same (page date unknown) |
| List of surveys | The HiPS list aggregator at https://aladin.cds.unistra.fr/hips/list | URL from a search result, 2026-12-13; not read |
| Aladin Lite licence | **LGPL-3.0-or-later** (README); the repository sidebar also shows GPL-3.0 files | [cds-astro/aladin-lite on GitHub](https://www.github.com/cds-astro/aladin-lite), 2026-12-13 |
| Aladin Lite condition | Integrate and customise freely, but leave the Aladin logo and link at the bottom right intact | same |
| How to embed | Script `https://aladin.cds.unistra.fr/AladinLite/api/v3/latest/aladin.js` (or a pinned version), or `npm i aladin-lite`; pin a fixed version | same |
| Survey licences | Each HiPS publishes a `properties` file. **DSS2 colour:** `obs_copyright` "Digitized Sky Survey - STScI/NASA, Colored & Healpixed by CDS", pointing to http://archive.stsci.edu/dss/copyright.html, `hips_copyright` CNRS/Unistra, and a long required acknowledgement (`obs_ack`). **Mellinger colour:** "Copyright 2000-2017 Axel Mellinger. All rights reserved." The STScI DSS copyright page itself was not read | Properties observed 2026-12-13, [CONNECTIVITY.md](../CONNECTIVITY.md) |
| Hosting cost to us | None: tiles are served by CDS and other HiPS servers | Inference from the above |
| Fair use of tile servers | Not stated | Not confirmed |

## Example (not run; the script URL answered 200, 1,838,798 bytes, on 2026-12-13)

```html
<div id="aladin-lite-div" style="width:600px;height:400px"></div>
<script src="https://aladin.cds.unistra.fr/AladinLite/api/v3/latest/aladin.js"></script>
<script>
  A.init.then(() => {
    A.aladin("#aladin-lite-div", { survey: "P/DSS2/color", fov: 60, target: "Orion" });
  });
</script>
```

## Pitfalls

- **Per-survey copyright.** Before a HiPS appears on a public page, read its properties
  file and record its copyright and credit line in the rules table in `SOURCES.md`.
- Aladin Lite is an astronomer's viewer. It may not give the playful, all-ages feel the
  map concept wants; the map designer's concept in `docs/design/` decides whether it is
  the renderer or only a "real sky" layer.
- Relying on CDS servers means their outage is our outage. Acceptable for a personal
  project; note it.

## Role in Star Search

First set for the map: one HiPS colour survey through Aladin Lite (or through any
HiPS-capable renderer the design chooses), after its copyright is checked.

## Consequence for the map

Mellinger's sky is the prettiest whole-sky colour survey, but it is "All rights
reserved": do not use it without written permission. DSS2 colour is usable with its
credit and acknowledgement shown, subject to the STScI DSS terms (to read before
launch). Note the DSS2 tile depth (`hips_order` 9) is far finer than a whole-sky map
needs, so tile traffic stays small at the zoom levels a visitor starts at.
