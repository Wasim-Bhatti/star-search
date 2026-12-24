# What is inside: the numbers and where they come from

The radii (kilometres from the middle to the top of each layer) used when a world is cut open in the 3D view. `web/src/lib/space/field.test.ts` checks that this table and the code (`web/src/lib/space/interiors.ts`) agree. For the Sun, the number is a share of its radius.

**How sure.** Earth, Moon and Mars: from quakes. The Earth's borders are good to a few kilometres, the Moon's core to some tens, Mars's core to about 30 (its solid inner core, reported in September 2025 as 613 ± 67 km, rests on a few quakes and is still debated). The Sun: from its vibrations; the foot of the boiling zone is at 0.713 ± 0.001 of the radius. Mercury, the Galilean moons, Enceladus and Titan: from their pull on spacecraft, which fixes a few combinations of layers and not each one. Venus, Uranus, Neptune, Pluto, Charon and Triton: from size and weight, with little else. Other stars: textbook models.

**Looked up for this version (24 December 2026).** Mars: Bi et al. 2025, Nature 645, 67. Mercury: Hauck et al. 2013 (top of the liquid core 2,020 ± 30 km); Genova et al. 2019 (inner core 0.3 to 0.7 of that). Saturn: Mankovich and Fuller 2021 (diffuse core to about 60% of the radius). Jupiter: Militzer et al. 2022 and Miguel et al. (dilute core to some 60%). Enceladus: Čadek et al. 2016 (core 180 to 185 km, ice 18 to 22 km). Titan: Petricca et al. 2025, Nature 648, 556 (no global ocean; an ice shell over 150 km thick). Io: no shallow magma ocean (Park et al. 2024; Nimmo et al. 2026). The rest is from memory of the papers named and **should be checked against them by a person before release**.

| World | Layer | Top (km) | Source |
| --- | --- | --- | --- |
| Earth | Inner core | 1,221.5 | Dziewonski and Anderson 1981 |
| Earth | Outer core | 3,480 | Dziewonski and Anderson 1981 |
| Earth | Lower mantle | 5,701 | Dziewonski and Anderson 1981 |
| Earth | Upper mantle | 6,346.6 | Dziewonski and Anderson 1981 |
| Earth | Crust | 6,371 | Dziewonski and Anderson 1981 |
| Moon | Inner core | 240 | Weber and others 2011; Wieczorek and others 2013 |
| Moon | Outer core | 330 | Weber and others 2011; Wieczorek and others 2013 |
| Moon | Soft layer | 480 | Weber and others 2011; Wieczorek and others 2013 |
| Moon | Mantle | 1,698 | Weber and others 2011; Wieczorek and others 2013 |
| Moon | Crust | 1,737.4 | Weber and others 2011; Wieczorek and others 2013 |
| Mars | Inner core | 613 | Bi and others 2025; Khan and others 2023; Knapmeyer-Endrun and others 2021 |
| Mars | Outer core | 1,675 | Bi and others 2025; Khan and others 2023; Knapmeyer-Endrun and others 2021 |
| Mars | Molten layer | 1,825 | Bi and others 2025; Khan and others 2023; Knapmeyer-Endrun and others 2021 |
| Mars | Mantle | 3,340 | Bi and others 2025; Khan and others 2023; Knapmeyer-Endrun and others 2021 |
| Mars | Crust | 3,389.5 | Bi and others 2025; Khan and others 2023; Knapmeyer-Endrun and others 2021 |
| Mercury | Inner core | 1,000 | Genova and others 2019; Hauck and others 2013 |
| Mercury | Outer core | 2,020 | Genova and others 2019; Hauck and others 2013 |
| Mercury | Mantle | 2,404 | Genova and others 2019; Hauck and others 2013 |
| Mercury | Crust | 2,439.4 | Genova and others 2019; Hauck and others 2013 |
| Venus | Core | 3,500 | Margot and others 2021 |
| Venus | Mantle | 6,020 | Margot and others 2021 |
| Venus | Crust | 6,051.8 | Margot and others 2021 |
| Jupiter | Heavy middle | 14,000 | Wahl and others 2017; Militzer and others 2022 |
| Jupiter | Fuzzy core | 44,000 | Wahl and others 2017; Militzer and others 2022 |
| Jupiter | Metal hydrogen | 59,400 | Wahl and others 2017; Militzer and others 2022 |
| Jupiter | Hydrogen and helium | 69,911 | Wahl and others 2017; Militzer and others 2022 |
| Saturn | Fuzzy core | 34,900 | Mankovich and Fuller 2021 |
| Saturn | Metal hydrogen | 38,000 | Mankovich and Fuller 2021 |
| Saturn | Hydrogen and helium | 58,232 | Mankovich and Fuller 2021 |
| Uranus | Core | 5,000 | Helled and others 2020 |
| Uranus | Hot, dense ices | 17,800 | Helled and others 2020 |
| Uranus | Hydrogen and helium | 25,362 | Helled and others 2020 |
| Neptune | Core | 5,400 | Helled and others 2020 |
| Neptune | Hot, dense ices | 19,000 | Helled and others 2020 |
| Neptune | Hydrogen and helium | 24,622 | Helled and others 2020 |
| Pluto | Core | 850 | Nimmo and others 2016 |
| Pluto | Sea | 950 | Nimmo and others 2016 |
| Pluto | Ice shell | 1,188.3 | Nimmo and others 2016 |
| Charon | Core | 420 | Nimmo and others 2017 |
| Charon | Ice | 606 | Nimmo and others 2017 |
| Io | Core | 900 | Anderson and others 2001; Park and others 2024 |
| Io | Mantle | 1,790 | Anderson and others 2001; Park and others 2024 |
| Io | Crust | 1,821.5 | Anderson and others 2001; Park and others 2024 |
| Europa | Core | 500 | Anderson and others 1998; Nimmo and others 2026 |
| Europa | Rock | 1,430 | Anderson and others 1998; Nimmo and others 2026 |
| Europa | Sea | 1,540 | Anderson and others 1998; Nimmo and others 2026 |
| Europa | Ice shell | 1,560.8 | Anderson and others 1998; Nimmo and others 2026 |
| Ganymede | Core | 700 | Anderson and others 1996; Nimmo and others 2026 |
| Ganymede | Rock | 1,750 | Anderson and others 1996; Nimmo and others 2026 |
| Ganymede | Dense ice | 2,350 | Anderson and others 1996; Nimmo and others 2026 |
| Ganymede | Sea | 2,480 | Anderson and others 1996; Nimmo and others 2026 |
| Ganymede | Ice shell | 2,631.2 | Anderson and others 1996; Nimmo and others 2026 |
| Callisto | Rock and ice | 2,100 | Anderson and others 2001; Nimmo and others 2026 |
| Callisto | Sea | 2,260 | Anderson and others 2001; Nimmo and others 2026 |
| Callisto | Ice shell | 2,410.3 | Anderson and others 2001; Nimmo and others 2026 |
| Enceladus | Core | 183 | Čadek and others 2016 |
| Enceladus | Sea | 232 | Čadek and others 2016 |
| Enceladus | Ice shell | 252.1 | Čadek and others 2016 |
| Titan | Core | 2,080 | Petricca and others 2025 |
| Titan | Slushy ice | 2,400 | Petricca and others 2025 |
| Titan | Ice shell | 2,574.8 | Petricca and others 2025 |
| Triton | Core | 600 | Hammond and others 2018 |
| Triton | Rock | 1,000 | Hammond and others 2018 |
| Triton | Sea | 1,200 | Hammond and others 2018 |
| Triton | Ice shell | 1,352.6 | Hammond and others 2018 |
| Sun | Core | 0.2 | Basu and Antia 1997; Christensen-Dalsgaard and others 1996 |
| Sun | Still zone | 0.7 | Basu and Antia 1997; Christensen-Dalsgaard and others 1996 |
| Sun | Boiling zone | 1 | Basu and Antia 1997; Christensen-Dalsgaard and others 1996 |
