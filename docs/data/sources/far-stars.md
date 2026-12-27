# Stars of four other galaxies

Fetched 2026-12-26 from ESA's archive (Gaia DR4). Built by `python -m starsearch.mapdata.galaxystars --cache DIR` into `web/public/data/space/far-stars/` (11.3 MB, 20 seconds once everything is downloaded). The page reads it through `web/src/lib/space/farstars.ts`.

| Galaxy | Folder | Stars | Faintest | Whose distance |
|---|---|---|---|---|
| Andromeda | `m31` | 44,770 | what Gaia sees, G about 21 | the galaxy's |
| Triangulum | `m33` | 27,973 | the same | the galaxy's |
| Large Magellanic Cloud | `lmc` | 409,833 | G = 17 | the galaxy's |
| Small Magellanic Cloud | `smc` | 82,615 | G = 17, Cepheids fainter | 4,109 Cepheids have their own; the others by lot, see below |

**These are the brightest stars of each galaxy.** In all four, a star like the Sun would be far too faint for Gaia. Each galaxy has billions more.

## What is measured, and what is not

| | |
|---|---|
| Direction, brightness (G), colour | Measured by Gaia for each star. No step of ours changes the direction |
| That it belongs to the galaxy | Very likely, not sure: we take those that the makers of the lists take, with a chance above 0.01. By their paper about 2% in the Clouds do not belong there, and up to 15% in Andromeda and 18% in Triangulum. They are stars of our own galaxy in front |
| Distance | **Not measured, except for the Cepheids of the Small Cloud.** The star stands where its line of sight meets the galaxy's disc |
| True brightness | From the light we see and that distance. **The dust in front is not taken out**, as in the Milky Way's tiles. So whoever draws them must not dim them again |
| Heat | From the colour, as in the Milky Way's tiles. Dust makes a star look cooler, and the hottest all look alike |

For a card: "Gaia measured its direction, light and colour. Its distance is the galaxy's: we put it in the galaxy's disc."

## The files

`FOLDER/tiles.json` lists the cubes. `version` is 2: the box stands round the galaxy and not round the Sun.

- `origin`: the galaxy's middle, in light years from the Sun along the map's axes. It is the place where `galaxies.bin` has it. `half`: half the edge of the biggest cube, a power of two.
- `nodes`: key, how many, brightest, faintest. Keys and order are those of the Milky Way's tiles ([star-tiles.md](star-tiles.md)): 8,192 stars to a cube, the truly brightest first.
- `KEY.bin`, 8 bytes a star: three u16 for the place inside its own cube (middle + (n / 65535 x 2 - 1) x half of that cube), u8 true brightness (`magnitude`: least value and span), u8 heat (`log10_kelvin`, 0 is unknown).
- `KEY.ids.bin`, 12 bytes: u64 Gaia's number, u16 G x 1000, u8 error of the distance in percent, u8 flags. 4: may be two stars. 8: the distance is the galaxy's. 16: it has its own. 32: depth by lot from the Cepheids near it.
- `named.json`: 20 stars with a story, for the four galaxies together. `at` is the place from `origin`. `cube` is the key and row where the star is in the cubes too, or null. `gone` is the year by which it had surely stopped shining. `hidden` is the year by which its visible light had faded, while astronomers still argue about what is left: M31-2014-DS1 may have become a black hole ([2410.14778](https://arxiv.org/abs/2410.14778)), or two stars merged behind dust ([2601.05317](https://arxiv.org/abs/2601.05317)). Its brightness and heat here are Gaia's, averaged over years that began before it faded. Draw neither as a shining star. `source` is a list of one link or more. Without `true` nobody can see it now, or it is too faint for Gaia.

## How a star gets its place

- **Discs.** Tilts and near sides are the measured ones ([galaxy-shapes.md](galaxy-shapes.md)). Compared with the places in the disc that Gaia's makers worked out for the same stars, scaled to our distances, ours differ by 60 light years in Triangulum and 800 in Andromeda, whose disc we see so slantwise that a tiny step on the sky is a long way in it.
- **Thickness.** Half of the stars lie within 300 light years of the middle plane, by lot. That number is ours, not measured. Young stars (blue and brighter than a B8 star, or brighter than old stars ever get) lie within 100: near us, groups of hot stars thin out by e every 45 parsecs ([Bobylev and Bajkova 2016](https://arxiv.org/abs/1511.08438), table 3). We take that layer over from our own galaxy, which is a guess too. Before 27 December 2026 they had 300 as well, and each young cluster was a column that pointed at the Earth.
- **Andromeda's round middle.** Within 4 minutes of arc the depth is drawn as in a ball.
- **The Small Cloud has no disc.** Its Cepheids beat, and the beat tells how bright each truly is. We fit that law to the Large Cloud's Cepheids (scatter 0.06 magnitudes, 3% in distance) and get the Small Cloud's shape: long, and pointing at us. Every other star takes a depth by lot from the 50 Cepheids nearest to it in the sky.
- **The middle of the Small Cloud** comes out 65.0 kiloparsecs away by that law. We draw it at 63.9, and move its Cepheids there. The most careful measurement is 62.4 (Graczyk and others 2020). The differences come from its stars having fewer metals.
- **The Large Cloud's Cepheids** only check the disc. Averaged over patches of sky they agree with it to about 1,200 light years. One by one they are less sure than the disc is.

## Which middle

The Large Cloud has several. Ours is that of its bar and its light, within 0.14 degrees of the usual one (van der Marel 2001). The stars turn about a point 0.46 degrees north of ours, by the paper of the lists (section 4.2). **More stars to the north are real:** at 3 to 4 degrees there are three times as many as in the south.

## What was left out

- **7,500 stars with a parallax** over five times its error: they are ours, in front.
- **The outskirts of both Clouds.** The list of the Large Cloud is full out to 5 degrees: it has 99.7% of the Cepheids we know there. Then it ends within a degree to the east and west, but goes on to the north and south. Drawn as it is, the Cloud would have two straight sides that are not real. So we thin it out by lot, the same in every direction: from 4 to 7 degrees (35,000 stars), and from 2.5 to 4.5 in the Small Cloud (3,400 stars).
- **Stars of M32 and M110,** two small galaxies beside Andromeda, and what lies over 98,000 light years from Andromeda's middle.

## Stars with a story

Picked by hand in `src/starsearch/mapdata/farnames.py`, each with its source. Gaia's lists leave out several of the most famous: Hubble's own star V1, AE Andromedae and AF Andromedae among them. Every one that Gaia sees lies within a second of arc of its published place. Three have no number of Gaia's: R136a1 (too crowded), M31N 2008-12a (too faint between its blasts) and Sanduleak -69 202 (gone since 1987).

## Traps

- **A chance of a half is the wrong cut.** The program that gave the chances goes by place and motion too. Cut at 0.5, the Large Cloud lost its east and west beyond 3 degrees, and we took that for the end of the list at first. The makers cut at 0.01 and warn of just this (section 2.2). At their cut our counts are theirs: 14,013,185 and 2,356,728 stars in the Clouds, of every brightness, and 28,236 in Triangulum.
- **Missing probabilities count as large.** `probability_smc > 0.5` alone gives 22 million rows. Add `<= 1`.
- **A minute, then nothing.** A question about a whole Cloud is stopped. Gaia's numbers begin with the patch of sky, so ask patch by patch: about 20 seconds each.
- **Numbers of 19 digits.** Joined with signed ones in numpy they turn into floats and lose their last digits. A test caught that.

## Terms

Gaia: [CC BY-NC 3.0 IGO](https://cosmos.esa.int/web/gaia-users/license), non-commercial, with the credit "ESA/Gaia/DPAC". The lists: Gaia Collaboration, Jiménez-Arranz and others 2026, [arXiv 2612.04025](https://arxiv.org/abs/2612.04025).
