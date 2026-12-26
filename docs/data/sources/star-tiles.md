# Two million stars

Fetched 2026-12-26 from ESA's archive (Gaia DR3) and VizieR. Built by `python -m starsearch.mapdata.startiles --release gaiadr3 --cache DIR` into `web/public/data/space/tiles.json` (the index, 24 kB) and `tiles/` (886 cubes, 43 MB, loaded one by one as the view needs them).

## What is in it

| Stars | From | Why |
|---|---|---|
| All brighter than G = 11.5 whose distance is good to a tenth: 1,892,262 | [Gaia DR3](https://gea.esac.esa.int/archive/documentation/GDR3/), `gaia_source` | From most places within some thousand light years, they are the stars an eye would see |
| All within 326 light years, however faint | Gaia Catalogue of Nearby Stars, J/A+A/649/A6, those good to a tenth: 324,471 | Small faint stars are the most common kind, and only near us can they be counted |

Together 2,163,575. We took out 17,057 that the map has in its own list, with names and cards. That leaves **2,146,518**.

## What is missing, said plainly

- **Small stars beyond 326 light years.** Most stars of the Galaxy are red dwarfs, and past that distance we leave them out. Empty-looking space out there is not empty.
- **Stars behind thick dust,** and the crowded middle of the Galaxy.
- **Stars whose distance is poorly known.** They are left out, not guessed at.
- **The very brightest** are in our own list instead: Gaia is dazzled by them.

## Each number

| In the file | How |
|---|---|
| Distance | One over the parallax, after taking off Gaia's known offset of -0.017 thousandths of a second of arc (Lindegren and others 2021, A&A 649, A4). For the nearby stars, the distance of their own catalogue |
| Brightness | V, from G and the colour BP - RP with ESA's relation ([documentation](https://gea.esac.esa.int/archive/documentation/GDR3/Data_processing/chap_cu5pho/cu5pho_sec_photSystem/cu5pho_ssec_photRelations.html), tables 5.9 and 5.10; scatter 0.03 magnitudes). The dust in front of a star is not taken out |
| Heat | From the colour: the usual temperature of 100,000 nearby stars of that colour, by Gaia's own measurement. Dust makes a star look redder, so far ones come out too cool. 7,600 stars have no colour, and the file says so |
| Gaia's number, brightness, error of the distance | As in the catalogue, in the second file of each cube, asked for only when someone taps a star |
| "May be two stars" | Gaia's measure of a poor fit (`ruwe`) is over 1.4. True for 17 of 100 |

## Why not the fourth release yet

It came out on 2 December 2026 and its distances are about twice as sharp. On 26 December its table was too busy: even a question for 14,000 stars ran past the archive's limit of 60 seconds, while the third release answered in ten. The builder already knows both. `--release gaiadr4` builds the same files from the new one when it answers, with its own correction of each parallax and its own flag for unreliable ones.

## Traps

- **A silent limit.** Without `MAXREC` the archive stops at 50,000 rows and does not say so.
- **60 seconds, then nothing.** So we ask in narrow slices of brightness, one at a time.
- **The same star twice.** Our list says where stars stood in 2000, Gaia where they stood in 2016. Near stars have moved by then, so ours are carried forward before the two are compared.

## Terms

Gaia: [CC BY-NC 3.0 IGO](https://cosmos.esa.int/web/gaia-users/license), non-commercial, with the credit "ESA/Gaia/DPAC". The nearby stars: cite Gaia Collaboration, Smart and others 2021.
