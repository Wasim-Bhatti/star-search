# Own photographs for the galaxies that look widest

Fetched and made 2026-12-27 by `python -m starsearch.mapdata.ownphotos --cache DIR`: three minutes once everything is downloaded, several hours before that. It comes **after** `galaxyfaces` ([galaxy-shapes.md](galaxy-shapes.md)), since it corrects the tilts of galaxies that nobody has measured.

Until then every named galaxy but eight wore the photograph of another of its kind, so many looked the same. Now 265 wear their own. Four of them are so wide that they are made in another way (below). Of the other 261, 250 are all we have by name that are at least 5 minutes of arc wide, a sixth of the full Moon, and 11 are narrower but among the wonders of the map.

## The files, in `web/public/data/space/photos/`

| File | Holds |
|---|---|
| `ROW.webp` | One galaxy each, `ROW` as in `galaxies.bin`. 1,024 pixels where half the picture is wider than 5 minutes of arc, else 512; 2,048 for the widest four. Fetched only when one comes near |
| `photos.webp` | All of them at 64 pixels, 16 in a line, in the order of the list, for seeing them from afar |
| `photos.json` | For each: row, half the picture's width in degrees, survey, short side over long side, direction of the long side, and for a pair the row of its second galaxy. And for each survey its name, credit, licence and link |

North is up and east is left, the galaxy is in the middle, and round it is black. The brightest point is 92% of white, so that the model can add the light of its own middle.

## Where the pictures come from

| Survey | Galaxies | Licence |
|---|---|---|
| [DESI Legacy Imaging Surveys](https://www.legacysurvey.org/acknowledgment/), DR10 in the south and DR9 in the north | 208 | CC BY 4.0, with the credit "Legacy Surveys / D. Lang (Perimeter Institute)" word for word |
| [Sloan Digital Sky Survey](https://www.sdss.org/collaboration/image-use-policy/) DR9, through CDS | 17 | CC BY |
| [Digitized Sky Survey 2](https://archive.stsci.edu/dss/copyright.html), photographic plates, coloured by CDS | 36 | **CC BY-NC-SA 4.0: not for profit**, and what is made from it carries the same licence |

A site that earns money would have to leave out the 36 of the last line. `photos.json` says which they are.

Stars in front: Gaia DR3 through VizieR (`I/355/gaiadr3`), one question a galaxy.

## What is done to a picture

1. **Raw light, not a ready-made picture.** The surveys' own colour pictures burn out the middle of a near galaxy and leave coloured bars where one filter is missing. From the raw measurements the dust in the middle can be seen.
2. **Stars of our own galaxy are painted out.** A star that Gaia sees moving, or with a distance, stands in front. Its place is filled evenly from the light at its edge. (Until 27 December 2026 we took the texture of the opposite side of the galaxy. Where a lane of dust lay there, that left dark round spots, most of all in NGC 891.) That filling is ours and no measurement, so a card should say "stars of our own galaxy painted out".
3. **The sky is taken off**, measured outside the galaxy.
4. **Colour.** From how much brighter it is in red than in green. For the plates, which were never measured in that way, the balance is set to what galaxies of its kind have: those 36 colours are likely and not measured.
5. **Tilt.** Where nobody has published one, it is measured on the picture (77 galaxies) and written into `shapes.bin`, with the flag `tilt_from_photo`. So a picture always lies on the disc it belongs to.

## Galaxies in a crash

The Antennae (NGC 4038 and 4039), NGC 6240 and NGC 2623 are pairs that fall into each other. Their tails reach far beyond the width that catalogues give: those of the Antennae five times as far. So these three are made in another way (`CRASHED` in the code).

- The middle and the width of the picture are chosen by eye, so that the tails are in it.
- **Everything that hangs together with the middle stays**, down to four times the noise of the sky. What does not touch it, such as galaxies far behind, is left out.
- **The tails are drawn brighter than they are** beside the bodies. How much is our choice.
- **NGC 4039**, the second of the Antennae, has a place of its own on our map, which the lists of distances put 1.4 million light years before the first: on the way there one flew right through it. The photograph shows both, so it is not drawn by itself any more, and whoever asks for it comes to the pair. Its place in the files is as before.
- There is no disc, so the list says 0 for short over long side and the picture is never laid on one. It faces us, and from the side the 3D view shows a made-up galaxy of the same type: nobody has measured the depth of these tails.

## The ten that needed care

- **Small pictures have exact places.** Our map rounds places to 10 seconds of arc. Beside a galaxy five minutes wide nobody sees that, but the Backward Galaxy had a second bright middle beside its own. Nine have the place that [NED](https://ned.ipac.caltech.edu) gives (`PLACES`).
- **NGC 474**: its shells of stars show, and so its listed width (7.6 minutes), which is that of the shells, is right after all. NGC 470 beside it is taken out, since it has its own place on our map.
- **IC 1613**: the Spitzer catalogue gives its tilt as 0.29, short over long side. HyperLEDA has 0.89, and the picture says 0.81. We took the picture's.

## The four that look widest

Andromeda, Triangulum and the two Magellanic Clouds, made on 2026-12-27 by `python -m starsearch.mapdata.nearphotos --cache DIR` ([nearphotos.py](../../../src/starsearch/mapdata/nearphotos.py)). It runs after `ownphotos` and adds itself to the same list. Every modern survey saw them in pieces and took part of the galaxy off as if it were sky, so each picture is made of two sources.

| Galaxy | Fine detail | How bright each part is, and colour |
|---|---|---|
| Andromeda, Triangulum | Digitized Sky Survey 2, blue and red plates | [Northern Sky Narrowband Survey](https://www.simg.de) DR0.2, continuum light (`simg.de/P/NSNS/DR0_2/vc`). Colour from the two plates, on a course from warm to blue that **we chose by eye** |
| Large and Small Cloud | The light of single stars: Gaia DR3's blue and red flux, summed by CDS (`CDS/P/DM/flux-Bp` and `-Rp/I/355/gaiadr3`) | The same, so colours are measured. Glowing gas from the red plates; how pink and how strong it shows is **our choice** |

- **Licence.** Plates and NSNS: CC BY-NC-SA 4.0. Gaia: CC BY-NC 3.0 IGO. So these four are not for profit either.
- **Stars in front**: those of Gaia DR3 down to magnitude 17.5 that are near or do not move with the galaxy, asked patch by patch (96 questions, some 7 minutes). Gaia's errors are too small in the crowded bar of the Large Cloud; with a tight limit half of the bar went as strangers.
- **Taken out as well**: Messier 32 and Messier 110 in Andromeda's picture, 47 Tucanae and NGC 362 in the Small Cloud's. Each has its own place on our map.
- **The plates' darkness is no measure of light.** Compared with NSNS each darkness stands for one brightness to within about 15%, up to where the film was full.
- **Tried and not used**: SDSS, Pan-STARRS and ZTF of Andromeda (steps, or the galaxy taken off as sky), SkyMapper and the Legacy Surveys' eleventh release of the Clouds (holes and coloured bricks).

## Which were left out

- **Scattered dwarfs** (kind 11): on a photograph they are a handful of dots.
- **Maffei 2 and UGCA 86**, which dust hides. **LGS 3**, of which the pictures show little but single stars. **NGC 3102**, whose listed width is not that of the galaxy.
- **Rubin's Galaxy** (UGC 2885): only the old photographic plates have it, and on them it is 250 grains wide. The made-up one is the better picture.

## How sure

- All 261 were looked at by eye before they went in. For 24 the first survey had steps, bars or a burnt middle, and another was taken (`BETTER` in the code).
- A bright knot of new stars can be mistaken for a star in front, and then it is painted out. The test for motion and distance keeps that rare.
- Which edge of a disc is nearer to us, a photograph does not say.
