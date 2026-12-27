# Places inside other galaxies

Made 2026-12-27. Two files: `web/public/data/space/galaxy-places.json`, written by hand, and `web/public/data/space/supernovae.json`, made by `python -m starsearch.mapdata.supernovae --cache ...`. The page reads both with `web/src/lib/space/models/placed.ts`.

| Item | Value | Source |
|---|---|---|
| Places with a story | 98 in 32 galaxies: 32 in the Large Magellanic Cloud, 12 in the Small one, 6 in Messier 101, 5 each in Andromeda and Triangulum | English Wikipedia, one article each; the sentence that a story rests on stands beside it in the file |
| Where they are | Position on the sky of 87 of them | [NASA/IPAC Extragalactic Database](https://ned.ipac.caltech.edu/), its name lookup, 2026-12-27 |
| | Ten of the other eleven, which NED does not know by that name | The box of data in the article; for N49 the middle of the remnant in Badenes and others 2009, table 1 |
| | The eleventh, M51-ULS-1b | The paper that found it, [arXiv 2009.08987](https://arxiv.org/abs/2009.08987); the Chandra Source Catalogue agrees within 0.2 seconds of arc |
| Stars that blew up | 1,506 in 1,202 galaxies, 1885 to 2015 | Asiago Supernova Catalogue (Barbon and others 1999, A&AS 139, 531), table `asiagosn` at [NASA's HEASARC](https://heasarc.gsfc.nasa.gov/w3browse/all/asiagosn.html) |
| What clouds and clusters look like | Widths, angles, ages, weights and half-light radii of 47 of them, as far as measured; the file says for each number who measured it | The papers in `sources` at the top of the file. Tables from VizieR's Harvard copy: `J/MNRAS/389/678`, `J/ApJS/161/304`, `J/MNRAS/430/676`, `J/MNRAS/507/3312`, `J/ApJS/73/661`. Read in the papers themselves: arXiv 0902.2787, astro-ph/0410240, 0905.1158, 2210.02525 |
| Licence | The stories and quotations: CC BY-SA 4.0, as Wikipedia's text. NED and the Asiago list ask to be cited; neither page states a licence that we found | |

NED asks for this line: "This research has made use of the NASA/IPAC Extragalactic Database (NED), which is funded by the National Aeronautics and Space Administration and operated by the California Institute of Technology."

## The hand-written file

`galaxies` has a list for each galaxy, by its name in `deep/names.json` ("Messier 33", not "Triangulum Galaxy"). Each place has `name`, `kind` (cloud, cluster, blast, remnant, hole, pulsar or star), `what` (the plain words that come first), `story`, `l` and `b` (degrees along and off the Milky Way), `page`, `read` and `quote`. A cloud, a cluster or a remnant can have a `look`: `long` and `short` (arcminutes), `angle` (degrees from north towards east), `age` (years), `half` (the half-light radius in light years) and `suns` (its weight), with `from` pointing into `sources`. A field that is missing was not found. The rules are those of [wikipedia.md](wikipedia.md): every number in a story is in its quotation, and `placed.test.ts` checks that.

## The list of explosions

`[year, name, l, b, sort]`, the latest first. `sort` is 1 for a small, dead star that blew up as a whole (type Ia), 2 for a heavy one whose middle fell in, 0 where the catalogue does not say or doubts it.

A star counts only if the catalogue names its galaxy by a number that our list has, nobody marked it as unconfirmed, and it lies within 1.3 radii of that galaxy on our map.

For 557 of its 6,530 stars the catalogue has only the galaxy's place (`position_flag` is G). Where it also has the star's distance from the galaxy's middle, we add the two. For 3,972 stars that have both that and a place of their own, the sum is off by less than 5 seconds of arc for half and less than 12 for nine in ten. In our list 145 stars stand where such a sum puts them. A star with neither is left out. The first version of the file, on 2026-12-27, had put them all at the galaxy's middle.

## What to know

- **Where a story gives a number, that number stands** and not the one in a table, so that a card never shows two. NGC 1866 has 135,000 Suns in its article and 81,000 in McLaughlin & van der Marel. Weights and ages of clusters differ that much between papers.
- **The half-light radii are those of a King model fitted to the light.** That of R136 (17 light years) takes in the stars round it as well; its dense heart is far smaller.
- **The widths of Triangulum's four clouds are circles** that Relaño & Kennicutt drew to hold all their red light, so they are upper limits and say nothing of the shape.
- **No numbers found** for NGC 1761, NGC 206, Mayall II, IC 133, NGC 5455 and NGC 2404. Nowhere did we look up whether a remnant is a shell or filled, or how hot the stars are that light a cloud.

- **The depth of a place is not measured.** A telescope tells its direction. We put it where the line of sight meets the galaxy's disc. In round galaxies, in those that show us their edge, and for places beyond the disc it gets the distance of the galaxy's middle. `standsAt` says which of the two it was, and a card has to call the second a guess.
- **Three places lie outside their galaxy**, where no star is drawn that one could stand beside: Mayall II, NGC 1466 and SN 2007sr.
- **The middle of a galaxy is rounded in our file**, to 10 seconds of arc along the sky and 5 across. In a small galaxy that shifts a place by up to a tenth of the galaxy's radius.
- **No place in a galaxy does not mean that nothing is there.** People look at bright and near galaxies more, and the Asiago list ends in 2015.
- **Fewer names than things.** Lists of single papers hold over 100,000 clouds and clusters in some 50 galaxies, all without names. They would make light that follows the real places and no list to choose from.
