# Black holes that feed on a star

Read and fetched 2026-12-25. Built by `python -m starsearch.mapdata.feeding` into `web/public/data/space/feeding.json` (20 black holes, 8 kB). **Not on the map yet**: the file is ready, the model that draws them is not.

A black hole gives no light. But gas that falls towards one gets so hot that it shines in X-rays, and that is how most of the black holes in our Galaxy were found. The most famous is Cygnus X-1.

## What is in it

| Number | From |
|---|---|
| Weight, orbit and tilt | [Rocha and others 2026](https://iopscience.iop.org/article/10.3847/1538-4365/aea6ab), ApJS 287, 20, CC BY 4.0. Cygnus X-1: [Miller-Jones and others 2021](https://arxiv.org/abs/2102.09091) |
| Distance | Collected by [Nagarajan and El-Badry 2024](https://arxiv.org/abs/2411.16847), Table 1. Cygnus X-1: Miller-Jones and others 2021 |
| Place on the sky | Avakyan and others 2023, J/A+A/675/A199. Cygnus X-1: Fortin and others 2023, J/A+A/671/A149. The two in the Large Magellanic Cloud: Liu and others 2005, J/A+A/442/1135 |
| Heat of the star | From its type (Pecaut and Mamajek 2013). Measured for Cygnus X-1, LMC X-1, LMC X-3 and MAXI J1305-704 |
| Width of the star | Worked out: it fills the room it has beside the black hole (Eggleton 1983). Measured for Cygnus X-1, LMC X-1 and LMC X-3 |

Every number in the file names its source by its place in the list `sources`.

## Rules

- **Weighed, and well placed.** The weight has to be more than a "heavier than", and the distance good to 30%. That leaves out GX 339-4, GS 1354-64 and Swift J1727.8-1613.
- **Surely a black hole.** SS 433 and MWC 656 are left out: astronomers still argue about them.
- **The order is fixed.** New ones go at the end of the table in `feeding.py`.

## How sure

- **The weights were worked out again.** The star's speed and the length of its orbit give the weight by Newton's law. All 20 fall inside the range that the paper gives.
- **The tables were typed by hand,** from the papers' web pages as a reading program gave them. That is why the check above is part of the build: a wrong digit stops it.
- **Three places were wrong in one list or another.** Fortin and others 2024 (J/A+A/684/A124) has GRO J1655-40 off by 108 seconds of arc and MAXI J1305-704 by a third of a degree. Corral-Santana and others 2016 has A0620-00 off by 0.7 degrees. The list we use agrees with a second source each time, and the tests hold those three.
- **Cygnus X-1 weighs 21 Suns here and 14 in Rocha and others.** They used the older tilt and speed; the weight of 21 comes with the newest distance, measured by radio.
- **The tilt is known, the turn is not.** Nobody has measured which way these orbits are turned on the sky, so the file picks one and says `sure: false`. Where the star is on its orbit today is made up too.
- **The distances are of mixed quality.** Five are parallaxes (Cygnus X-1, V404 Cygni, A0620-00, MAXI J1820+070, V4641 Sgr), and GRS 1915+105 was placed by its motion. Most others were judged from how bright the star should be. For A0620-00 an older study gives 3,460 light years, and we show 4,850.
