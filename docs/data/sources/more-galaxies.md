# Galaxies that the big distance list does not have

Read and fetched 2026-12-27, from VizieR's Harvard mirror. Built by `python -m starsearch.mapdata.moregalaxies --data web/public/data --cache DIR`, **after** `neighbours` ([neighbours.md](neighbours.md)) and before `galaxyfaces` and `galaxytiles`.

## Why

Our named galaxies come from Cosmicflows-4. The table that VizieR serves has no row for some of the best known: Messier 61, 77, 81, 86, 90, 98, 99 and 100, NGC 891, NGC 7331, Circinus. Of the 1,047 galaxies wider than three minutes of arc in our sky, 275 were missing. Some stood in the cosmic web as nameless points at a wrong distance: Messier 100 at 91 million light years, which is truly about 50.

## What was added

**4,836 galaxies**, from row 55,933 on, 60,769 in all.

| What | Source |
|---|---|
| Which galaxies, their place, speed and distance | [HECATE](https://arxiv.org/abs/2106.12101) (Kovlakas and others 2021), J/MNRAS/506/1896/hecate |
| Distance of 23 of them | [Anand and others 2021](https://arxiv.org/abs/2012.00757), table A2: the best one there is, picked by hand for the PHANGS survey |
| Width, tilt and kind | HyperLEDA, VII/237, then the Siena atlas, as for all others |

VizieR asks for a citation. Both papers are on the cards.

## Rules

- **A measured distance, not one from speed.** HECATE has 204,733 galaxies. For most it guesses the distance from how fast they move away, and those stay in the cubes. Those with at least one other measurement come here.
- **No good distance, no place.** An error over 30% keeps a galaxy out, as for the dwarfs. That leaves out about 400, UGC 7321 the widest of them.
- **One galaxy, one row.** It is ours already if its PGC number is, or if it stands within half a minute of arc of one of ours. Nearer than one million parsecs everything is ours already, at a better place.
- **No row moves.** The new ones stand at the end. An address such as `#galaxies-14178` goes on working.
- **The name people know.** Nine galaxies we had went by a number and got their spoken name: Messier 95 and 101, Maffei 2, Holmberg I, II, III, IV, V and IX.
- **The nameless twin goes.** The step that builds the cubes knows the PGC number, the place and the speed of each new galaxy, and drops the point it had there.

## How sure

HECATE averages all measurements, old ones too. For 15,875 galaxies that both lists have, two in three agree within 7% and 95 in 100 within 41%; one in ten is more than 30% off.

| Galaxy | Ours, million light years | Wikipedia's article, read 2026-12-27 |
|---|---|---|
| Messier 81 | 12.0 | 12.0 |
| Messier 61 | 55 | 53.7 |
| Messier 77 | 34 | 35.0 |
| Messier 86 | 56 | 52 |
| Messier 90 | 51 | 58.7 |
| Messier 100 | 49 | 55 |
| NGC 891 | 33 | 27.3 |
| NGC 7331 | 47 | 43.8 |
| NGC 1566 | 57 | 69.5 |

## Still missing

- Wider than 5 minutes of arc and with no distance but the one from speed: NGC 1672, 1617, 3263, 3642, 4976, 5078, 6872, UGC 5983, ESO 138-10. They are in the cubes. So are the Cartwheel, Hoag's Object, the Tadpole, Arp 220 and Malin 1.
- HyperLEDA gives a few of them a width that cannot be true, such as 51 minutes of arc for NGC 5078.
- A cube keeps the row of a named galaxy in 16 bits. 4,766 more fit; after that the format has to change.
- A newer HECATE (version 2) has been announced. It was not looked at.
