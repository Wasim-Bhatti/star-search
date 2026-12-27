# What planets of other stars look like

Nobody has a picture of a planet of another star that shows more than a dot. The 3D view draws
them all the same, and says on each card that it is an artist's impression. This page says what
the drawing rests on. The code is `web/src/lib/space/models/otherworlds.ts` (which numbers) and
`web/src/lib/space/gl/otherworlds.ts` (how they become a face).

## What decides a face

| Known of the planet | What follows from it |
| --- | --- |
| Heat without air, and its star's heat | Which clouds can form, whether rock melts or water freezes, whether it shines by itself |
| Width | Rock below about 1.8 Earths, deep air above, a giant above 6 |
| Weight over width | How high its air stands. WASP-193 b, light as candy floss, has a wide soft edge |
| Length of its year, and its star | Whether it always shows its star the same side: then it has an endless day and an endless night |
| How it was found | A planet seen by its own glow is young and hot on every side |

The kinds of giants by heat follow Sudarsky and others 2003 (ApJ 588, 1121). The smog of small
warm planets follows Gao and others 2020 (Nature Astronomy 4, 951), who found it below about 950 K.

**Rules of thumb of ours, not measurements:** the year below which a planet keeps one side to its
star; how much of the heat the winds of a giant carry to the night (within 20% of the measured
day and 50% of the measured night for the ten giants where both are known, which a test checks);
30 degrees of warming by air on worlds that might have seas; and how strongly a dark side at
800 to 2,000 K glows for an eye that has got used to the dark. By Planck's law that glow is far
weaker than daylight, so it is drawn on the night side.

**Brighter than they are:** bare dark rock and cold lava send back about a tenth of their light. Drawn
so, seven worlds (GJ 1132 b, LHS 3844 b, K2-137 b and others) could hardly be seen against the
sky. Their ground is drawn 1.5 to 2.5 times as bright, as an eye used to the dark would see it.

**Made up:** belts, storms, coasts, craters, cracks, and the exact colours. They are dice thrown
from the planet's name, so they are the same on every visit.

## What telescopes found on single planets

These win over the rules. Each stands on the planet's card, and its papers among its sources.

| Planet | Day | Night | Else | Paper |
| --- | --- | --- | --- | --- |
| HD 189733 b | 1,192 K | 928 K | Deep blue: sends back blue, swallows green | Evans 2013; Bell 2021 |
| HD 209458 b | 1,499 K | 972 K | Sends back 10% | Bell 2021; Jones 2026 |
| WASP-43 b | 1,524 K | 863 K | Clouds over the night | Bell 2024 |
| WASP-19 b | 2,357 K | 1,180 K | 17% | Bell 2021; Jones 2026 |
| HAT-P-7 b | 2,682 K | 1,010 K | 9% | Bell 2021; Jones 2026 |
| WASP-12 b | 2,854 K | 1,340 K | 13%, on the 2013 visit | Bell 2021; Jones 2026 |
| WASP-18 b | 3,050 K | 980 K | Close to nothing | Bell 2021; Jones 2026 |
| WASP-103 b | 3,154 K | 1,440 K | | Bell 2021 |
| WASP-33 b | 3,209 K | 1,500 K | Close to nothing | Bell 2021; Jones 2026 |
| KELT-9 b | 4,566 K | 2,556 K | | Bell 2021 |
| WASP-121 b | 2,765 K | 1,122 K | 26% | Mikal-Evans 2023; Jones 2026 |
| WASP-189 b | | | 20% | Jones 2026 |
| TrES-2 b | | | 1% | Jones 2026 |
| Kepler-7 b | | | 35%, clouds on the western day side | Demory 2013 |
| LTT 9779 b | 2,260 K | below 1,330 K (drawn 1,200) | White clouds in the west, 79% there | Coulombe 2025 |
| GJ 1214 b | 553 K | 437 K | Half of all light sent back | Kempton 2023 |
| 55 Cancri e | 2,700 K | 1,380 K | Hottest 41 degrees east of noon; later looks found 1,796 K and changes within days | Demory 2016; Hu 2024; Patel 2024 |
| K2-141 b | 2,049 K | not seen (below 1,712 K) | 29% | Zieba 2022; Coy 2026 |
| LHS 3844 b | 1,040 K | not seen | Bare rock | Kreidberg 2019 |
| GJ 367 b | 1,728 K | not seen | Bare rock | Zhang 2024; Lin 2026 |
| GJ 1132 b | 709 K | not measured (drawn cold) | Bare rock, likely | Xue 2024 |
| TRAPPIST-1 b | 490 K | not measured (drawn cold) | Bare rock, likely | Greene 2023; Lin 2026 |
| HIP 99770 b | about 1,350 K | the same | Glows from its birth | Currie 2023 |
| AB Aurigae b | about 2,200 K | the same | Perhaps only now being born; some of its light may be its star's | Currie 2022 |
| WASP-17 b | | | Clouds of quartz | Grant 2023 |

Heats are those of the glow at 4.5 micrometres or longer waves, as an average over the side. The
share of light is the geometric albedo in the band the telescope saw. Bell 2021 names for each
planet the paper whose observations it used again.

## Three worlds that are something else

| Planet | What is drawn | Paper |
| --- | --- | --- |
| K2-22 b | At most 0.71 Earths wide (NASA's list says 2.3, a limit from 2015). Rock boils off it, and most of the dust flies ahead of it: it thins out over 0.19 to 0.48 of its star's half width, and we take the middle | Sanchis-Ojeda 2015 (tail, [arXiv 1504.04379](https://arxiv.org/abs/1504.04379)); Schlawin 2021 (width, [arXiv 2106.07648](https://arxiv.org/abs/2106.07648)) |
| Kepler-1520 b | At most 0.72 Earths wide (NASA's list says 5.77, as if all the light were blocked by a ball). Its dust trails behind and thins out over 10 to 15 degrees of the orbit | van Lieshout and Rappaport 2017 (tail, [arXiv 1708.00633](https://arxiv.org/abs/1708.00633), table 1); van Werkhoven 2014 (width, [arXiv 1311.5688](https://arxiv.org/abs/1311.5688)) |
| PSR J1719-1438 b | At most 4.4 Earths wide: a wider one would be pulled apart by its pulsar. Denser than any planet, so it is probably the carbon heart of a star | Bailes 2011 ([arXiv 1108.5201](https://arxiv.org/abs/1108.5201)) |

**Not known of the tails:** how thick the dust is, its colour, its clumps, and how it spreads sideways. By
[van Lieshout and others 2016](https://arxiv.org/abs/1609.00275) the first few Earth widths behind Kepler-1520 b may be
opaque and the rest is thin. We draw it so that the world still shows through. The weaker tail behind K2-22 b is one of two pictures that fit:
Sanchis-Ojeda and others need none behind it, and allow one. The 4.4 Earths of the pulsar's planet hold for the
least weight it can have. If its orbit is tilted it is heavier, and may be a little wider.

## Terms

Single numbers read from open papers (arXiv), each cited. No table is copied whole.
