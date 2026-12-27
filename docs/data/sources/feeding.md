# Black holes that feed on a star

Read and fetched 2026-12-25. Built by `python -m starsearch.mapdata.feeding` into `web/public/data/space/feeding.json` (21 black holes, 9 kB). On the map since the same day, at the end of the list of places (`#mark-47` to `#mark-67`). M33 X-7, in another galaxy, came on 2026-12-27.

A black hole gives no light. But gas that falls towards one gets so hot that it shines in X-rays, and that is how most of the black holes in our Galaxy were found. The most famous is Cygnus X-1.

## What is in it

| Number | From |
|---|---|
| Weight, orbit and tilt | [Rocha and others 2026](https://iopscience.iop.org/article/10.3847/1538-4365/aea6ab), ApJS 287, 20, CC BY 4.0. Cygnus X-1: [Miller-Jones and others 2021](https://arxiv.org/abs/2102.09091) |
| Distance | Collected by [Nagarajan and El-Badry 2024](https://arxiv.org/abs/2411.16847), Table 1. Cygnus X-1: Miller-Jones and others 2021 |
| Place on the sky | Avakyan and others 2023, J/A+A/675/A199. Cygnus X-1: Fortin and others 2023, J/A+A/671/A149. M33 X-7: its star in Gaia DR4. The two in the Large Magellanic Cloud: Liu and others 2005, J/A+A/442/1135 |
| Heat of the star | From its type (Pecaut and Mamajek 2013). Measured for Cygnus X-1, LMC X-1, LMC X-3 and MAXI J1305-704 |
| Width of the star | Worked out: it fills the room it has beside the black hole (Eggleton 1983). Measured for Cygnus X-1, LMC X-1 and LMC X-3 |

Every number in the file names its source by its place in the list `sources`.

## Rules

- **Weighed, and well placed.** The weight has to be more than a "heavier than", and the distance good to 30%. That leaves out GX 339-4, GS 1354-64 and Swift J1727.8-1613.
- **Surely a black hole.** SS 433 and MWC 656 are left out: astronomers still argue about them.
- **The order is fixed.** New ones go at the end of the table in `feeding.py`.

## How sure

- **The weights were worked out again.** The star's speed and the length of its orbit give the weight by Newton's law. All 21 fall inside the range that the paper gives.
- **The tables were typed by hand,** from the papers' web pages as a reading program gave them. That is why the check above is part of the build: a wrong digit stops it.
- **Three places were wrong in one list or another.** Fortin and others 2024 (J/A+A/684/A124) has GRO J1655-40 off by 108 seconds of arc and MAXI J1305-704 by a third of a degree. Corral-Santana and others 2016 has A0620-00 off by 0.7 degrees. The list we use agrees with a second source each time, and the tests hold those three.
- **Cygnus X-1 weighs 21 Suns here and 14 in Rocha and others.** They used the older tilt and speed; the weight of 21 comes with the newest distance, measured by radio.
- **M33 X-7 weighs 11.4 Suns here and 15.65 in most books.** Those are from 2007. [Ramachandran and others 2022](https://arxiv.org/abs/2208.07773) saw its star in ultraviolet and found 38 Suns for it, not 70. Its width there, 20.5 Suns, is more than the room it has, so it is drawn as wide as it can be. It stands at the distance of its galaxy on our map (853,000 parsecs), and not at the 840,000 of the paper, or it would hang outside of it.
- **The tilt is known, the turn is not.** Nobody has measured which way these orbits are turned on the sky, so the file picks one and says `sure: false`. Where the star is on its orbit today is made up too.
- **The distances are of mixed quality.** Five are parallaxes (Cygnus X-1, V404 Cygni, A0620-00, MAXI J1820+070, V4641 Sgr), and GRS 1915+105 was placed by its motion. Most others were judged from how bright the star should be. For A0620-00 an older study gives 3,460 light years, and we show 4,850.

## How they are drawn

- **The star's shape** follows from the weights and the width: Roche's surface, the same as for other close pairs (`gl/pair.ts`).
- **Cygnus X-1, LMC X-1 and M33 X-7 get a wind, the others a stream.** Cygnus X-1: the lines in its X-ray light fit a wind drawn together towards the hole ([Miller and others 2002](https://arxiv.org/abs/astro-ph/0208463), who add that a stream may matter too). LMC X-1: the star fills about nine tenths of its room, so nothing spills, and the paper treats the hole as fed by the wind ([Orosz and others 2009](https://arxiv.org/abs/0810.3447)). The page tells the two kinds apart by the star's weight: over 10 Suns means wind.
- **The disc is drawn for all of them,** also for those that are resting now. Most rest for years to centuries (Corral-Santana and others 2016), and we do not know from day to day which one is awake. The card says so.
- **How wide the disc is** follows a rule: up to eight tenths of the hole's own room, where the star's pull tears it apart. For a wind, three tenths: a guess.
- **The colours are not true.** Real discs run from a few thousand degrees at the rim to millions at the hole. We show red for the outer edge of what is in view and blue-white for its middle, at every distance.
