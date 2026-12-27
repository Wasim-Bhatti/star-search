# Own photographs for the galaxies that look widest

Fetched and made 2026-12-27 by `python -m starsearch.mapdata.ownphotos --cache DIR`: three minutes once everything is downloaded, several hours before that. It comes **after** `galaxyfaces` ([galaxy-shapes.md](galaxy-shapes.md)), since it corrects the tilts of galaxies that nobody has measured.

Until then every named galaxy but eight wore the photograph of another of its kind, so many looked the same. Now 252 wear their own. Four of them are so wide that they are made in another way (below). The other 248 are all we have by name that are at least 5 minutes of arc wide, a sixth of the full Moon.

## The files, in `web/public/data/space/photos/`

| File | Holds |
|---|---|
| `ROW.webp` | One galaxy each, `ROW` as in `galaxies.bin`. 1,024 pixels where half the picture is wider than 5 minutes of arc, else 512; 2,048 for the widest four. Fetched only when one comes near |
| `photos.webp` | All of them at 64 pixels, 16 in a line, in the order of the list, for seeing them from afar |
| `photos.json` | For each: row, half the picture's width in degrees, survey, short side over long side, direction of the long side. And for each survey its name, credit, licence and link |

North is up and east is left, the galaxy is in the middle, and round it is black. The brightest point is 92% of white, so that the model can add the light of its own middle.

## Where the pictures come from

| Survey | Galaxies | Licence |
|---|---|---|
| [DESI Legacy Imaging Surveys](https://www.legacysurvey.org/acknowledgment/), DR10 in the south and DR9 in the north | 197 | CC BY 4.0, with the credit "Legacy Surveys / D. Lang (Perimeter Institute)" word for word |
| [Sloan Digital Sky Survey](https://www.sdss.org/collaboration/image-use-policy/) DR9, through CDS | 15 | CC BY |
| [Digitized Sky Survey 2](https://archive.stsci.edu/dss/copyright.html), photographic plates, coloured by CDS | 36 | **CC BY-NC-SA 4.0: not for profit**, and what is made from it carries the same licence |

A site that earns money would have to leave out the 36 of the last line. `photos.json` says which they are.

Stars in front: Gaia DR3 through VizieR (`I/355/gaiadr3`), one question a galaxy.

## What is done to a picture

1. **Raw light, not a ready-made picture.** The surveys' own colour pictures burn out the middle of a near galaxy and leave coloured bars where one filter is missing. From the raw measurements the dust in the middle can be seen.
2. **Stars of our own galaxy are painted out.** A star that Gaia sees moving, or with a distance, stands in front. Its place is filled evenly from the light at its edge. (Until 27 December 2026 we took the texture of the opposite side of the galaxy. Where a lane of dust lay there, that left dark round spots, most of all in NGC 891.) That filling is ours and no measurement, so a card should say "stars of our own galaxy painted out".
3. **The sky is taken off**, measured outside the galaxy.
4. **Colour.** From how much brighter it is in red than in green. For the plates, which were never measured in that way, the balance is set to what galaxies of its kind have: those 36 colours are likely and not measured.
5. **Tilt.** Where nobody has published one, it is measured on the picture (69 galaxies) and written into `shapes.bin`, with the flag `tilt_from_photo`. So a picture always lies on the disc it belongs to.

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
- **Maffei 2 and UGCA 86**, which dust hides. **IC 1613 and LGS 3**, of which the pictures show little but single stars. **NGC 474 and NGC 3102**, whose listed width is not that of the galaxy.

## How sure

- All 248 were looked at by eye before they went in. For 23 the first survey had steps, bars or a burnt middle, and another was taken (`BETTER` in the code).
- A bright knot of new stars can be mistaken for a star in front, and then it is painted out. The test for motion and distance keeps that rare.
- Which edge of a disc is nearer to us, a photograph does not say.
