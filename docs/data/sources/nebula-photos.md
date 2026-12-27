# Own pictures for the nebulae among the wonders

Fetched and made 2026-12-27 by `python -m starsearch.mapdata.nebulaphotos --cache DIR`: about ten minutes, half of it downloading. It reads `nebulae.json` ([nebulae.md](nebulae.md)) for the names and places.

Until then a cloud was drawn from its kind and its width alone, so a dozen shells of dying stars looked like the same pink ball. Now 96 clouds have a picture of their own gas, 69 of them from our lists and 27 that [moreclouds.py](nebulae.md) added. The one without is the Bow Tie Nebula: the only survey picture of it we may use is burnt out.

## The files, in `web/public/data/space/nebulae/`

| File | Holds |
|---|---|
| `NAME.webp` | One cloud each: 1,024 pixels square, north up and east left, stars taken out, black at the rim, in the screen's own curve. Fetched only when one comes near |
| `photos.json` | For each: name as in `nebulae.json`, right ascension and declination of the picture's middle, half its width in minutes of arc, how many times its brightest spot outshines the cloud's usual brightness, survey with the picture's own id, credit, and for published pictures how far north was turned to the left in them: the 3D view first shows each cloud as upright as people know it. For each survey its name, licence and link |

The middle is the picture's and not that of `nebulae.json`, where the places of remnants are rounded to a tenth of a degree: the Crab stood 2.7 minutes of arc off.

## Where the pictures come from

| Source | Clouds | Licence |
|---|---|---|
| [Northern Sky Narrowband Survey](https://www.simg.de/nebulae3/index.html) DR0.2, by Stefan Ziegenbalg, through CDS | 24 | **CC BY-NC-SA 4.0: not for profit**, and what is made from it carries the same licence |
| [ESA/Hubble](https://esahubble.org/copyright/) | 39 | CC BY 4.0 |
| [ESA/Webb](https://esawebb.org/copyright/), in the infrared | 9 | CC BY 4.0 |
| [European Southern Observatory](https://www.eso.org/public/outreach/copyright/) | 6 | CC BY 4.0 |
| [NOIRLab](https://noirlab.edu/public/copyright/): Carina, Lagoon, Trifid, Cat's Paw, Lobster, Vela, Abell 39 | 7 | CC BY 4.0 |
| [Chandra X-ray Observatory](https://chandra.harvard.edu/photo/image_use.html): Tycho's supernova, SN 1006, Supernova 185, 3C 58, Kes 75, Puppis A, W49B | 7 | "No claim to copyright is being asserted"; credit is asked for. Two of them hold light from ESA's XMM-Newton too |
| [Sloan Digital Sky Survey](https://www.sdss.org/collaboration/#image-use) DR9: Owl, Abell 30 | 2 | CC BY 4.0 |
| Spitzer Space Telescope: W51, in the infrared | 1 | [NASA/JPL-Caltech](https://www.jpl.nasa.gov/jpl-image-use-policy/), free with credit |
| DECam Plane Survey DR2 (Saydjari and others 2023): SuWt 2 | 1 | CC BY 4.0 |

A site that earns money would have to leave out the 24 of the first line. `photos.json` says which they are.

Stars in front: Gaia DR3 from ESA's archive, one question a cloud, about 5 s each.

## What is done to a picture

1. **Stars go.** The first survey took them off itself, with a second picture beside each colour. In the others each star that Gaia lists, and that stands out as a sharp point, is covered with the light round it. Knots inside a dying star's shell are in Gaia too, without a distance, and stay.
2. **Where Gaia does not help**, colour does. In five clouds all gas is red, so whatever is not is a star or its halo. In SuWt 2, before a wall of stars, only light that is greener than any star is kept, and so its ring is soft. About forty spots were covered by hand, most of them stars with long spikes in Webb's pictures.
3. **The empty sky is taken off**, and towards the rim ever more light, so that a cloud that goes on beyond its picture does not end in a circle.
4. **Colour.** The 24 of the first survey get close to the colour their gases have: hydrogen red, oxygen blue-green. Sulphur is as red as hydrogen, so it is moved to gold. X-rays and infrared light have no colour an eye could see: there the colours are the publisher's.

What is covered is ours and no measurement, and so is all depth: a picture is flat. A card has to say both.

## How sure

- All were looked at by eye, each beside its original.
- A picture is laid where its page says. Where four or more of Gaia's stars can be seen in it, the stars tell how far off that is, up to 40 pixels, and they are covered where they are.
- Where the edge of a cloud lies is a judgement for those that hang together with a wider glow, such as Carina or the North America Nebula.
