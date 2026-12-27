"""Stars of other galaxies with a name or a story, picked by hand.

Study tier: PLUMBING

Gaia's member lists leave out several of the most famous ones: a star that flares up, or stands
in a crowd, looks to a program like no member. So these are named here, each with its place from
the publication given, and checked against Gaia when the files are built: a star that Gaia
sees must lie within a second of arc of it.

``kelvin`` is written down only where a study of the star's spectrum gives it and its colour does
not tell: the hottest stars all have nearly the same colour, and dust reddens them. ``gone`` is
the year by which a star had surely stopped shining, and ``hidden`` the year by which its visible
light had faded while astronomers still argue about what is left. A page must draw neither as a
shining star.
All stories were read in their sources on 26 December 2026.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Named:
    name: str
    galaxy: str  # its key in ``galaxystars.GALAXIES``
    place: str  # right ascension and declination, J2000
    what: str
    story: str
    source: str | tuple[str, ...]  # more than one where they disagree, or each gives a part
    #: Its number in Gaia's fourth release, or None where Gaia does not see it as one star.
    gaia: int | None
    also: str = ""
    kelvin: float | None = None
    #: V, only where Gaia gives no brightness of this star alone.
    visual: float | None = None
    gone: int | None = None
    hidden: int | None = None
    #: How far the glowing gas that its blasts left reaches from it, in light years.
    remains: float | None = None


NAMED = [
    Named(
        "Hubble's star V1", "m31", "00 41 27.30 +41 10 10.4", "A star that beats, a Cepheid",
        "It swells and shrinks in 31 days, and that beat tells how bright it truly is. With it "
        "Edwin Hubble showed about 100 years ago that Andromeda is a galaxy far outside our own.",
        "https://arxiv.org/abs/1111.0262", 381169658804170880, "M31-V1",
    ),
    Named(
        "AE Andromedae", "m31", "00 43 02.52 +41 49 12.2", "A giant blue star that flares up",
        "When it was noticed in 1928 it was the brightest star in its whole galaxy, and it "
        "stayed that bright for about 20 years.",
        "https://arxiv.org/abs/1407.2259", 381314347667942912, "AE And",
    ),
    Named(
        "AF Andromedae", "m31", "00 43 33.086 +41 12 10.3", "A giant blue star that flares up",
        "One of the few very bright stars whose outbursts Edwin Hubble and Allan Sandage "
        "followed for decades. It has flared up at least five times since 1970.",
        "https://arxiv.org/abs/1908.01893", 369256308582621312, "AF And",
    ),
    Named(
        "M31-2014-DS1", "m31", "00 45 13.47 +41 32 33.1", "A star that vanished from sight",
        "By 2022 its visible light had faded to less than a ten thousandth, and nobody saw an "
        "explosion. It may have fallen in on itself and become a black hole. Or two stars merged, "
        "and dust hides what is left.",
        ("https://arxiv.org/abs/2601.05317", "https://arxiv.org/abs/2410.14778"),
        369287369785313152, hidden=2022,
    ),
    Named(
        "M31N 2008-12a", "m31", "00 45 28.89 +41 54 10.2", "A dead star that flares up each year",
        "A white dwarf that draws gas from a neighbour until the gas explodes, about once a "
        "year. The blasts have swept up a shell of gas over 400 light years long. Its length, "
        "width and thickness are measured. Its depth and its threads are drawn by us.",
        "https://arxiv.org/abs/1712.04872", None, remains=250.0,
    ),
    Named(
        "Variable C", "m33", "01 33 35.14 +30 36 00.4", "A giant blue star that flares up",
        "It has flared up again and again since the 1940s, for years at a time. A new outburst "
        "began in 2011.",
        "https://arxiv.org/abs/1407.2259", 303378141692142720, "M33 Var C",
    ),
    Named(
        "Romano's Star", "m33", "01 35 09.712 +30 41 56.55", "A giant star about to change",
        "It was born with about 60 times the mass of the Sun and has lost more than half of "
        "that. Its big outbursts seem to be over, and it is turning into another kind of star.",
        "https://arxiv.org/abs/1603.07284", 303371991297027328, "GR 290",
    ),
    Named(
        "M33 X-7", "m33", "01 33 34.13 +30 32 11.3", "A giant star with a black hole",
        "The star has about 38 times the mass of the Sun. A black hole of about 11 goes round it "
        "in three and a half days, and passes behind it each time.",
        "https://arxiv.org/abs/2208.07773", 303377286991610752,
    ),
    Named(
        "S Doradus", "lmc", "05 18 14.357 -69 15 01.15", "A giant blue star that flares up",
        "A whole kind of giant star is named after it. In outbursts that nobody fully understands "
        "they can throw off as much gas as several Suns.",
        "https://arxiv.org/abs/1709.00160", 4658193814095915776, "S Dor",
    ),
    Named(
        "R136a1", "lmc", "05 38 42.39 -69 06 02.9", "The heaviest star known",
        "It has about 200 times the mass of the Sun. It stands in the middle of the Tarantula "
        "Nebula in such a crowd that Gaia cannot tell it from its nearest neighbour.",
        "https://noirlab.edu/public/news/noirlab2220/", None, "RMC 136a1",
        kelvin=46_000, visual=12.23,
    ),
    Named(
        "Sanduleak -69 202", "lmc", "05 35 27.99 -69 16 11.1", "The star that exploded in 1987",
        "This blue giant became Supernova 1987A, the nearest in almost 400 years. It could be "
        "seen without a telescope. Three rings of gas that the star had shed long before glow "
        "round the place. Their sizes and tilts are measured, the knots in them are drawn by us.",
        ("https://www.sciencenews.org/article/30-year-anniversary-supernova-1987a",
         "https://arxiv.org/abs/1008.3387", "https://arxiv.org/abs/2403.14361"),
        None, "Supernova 1987A", gone=1987, remains=2.2,
    ),
    Named(
        "WOH G64", "lmc", "04 55 10.525 -68 20 30.0", "A red giant near its end",
        "The first star outside our galaxy of which there is a close-up picture, taken in 2024. "
        "It is some 2,000 times as wide as the Sun and wrapped in an egg of dust.",
        ("https://www.eso.org/public/news/eso2417/", "https://arxiv.org/abs/2601.02057"),
        4661527262798576768,
    ),
    Named(
        "VFTS 102", "lmc", "05 37 39.248 -69 09 51.04", "A star that spins very fast",
        "Its surface moves at about two million kilometres an hour, 300 times as fast as the "
        "Sun's. It is close to the point where it would tear itself apart.",
        "https://www.eso.org/public/news/eso1147/", 4657690169119005312, kelvin=36_000,
    ),
    Named(
        "VFTS 352", "lmc", "05 38 28.456 -69 11 19.18", "Two stars that touch",
        "Two hot giants so close that they share about a third of their gas. They go round each "
        "other in little more than a day.",
        ("https://www.eso.org/public/news/eso1540/", "https://arxiv.org/abs/1509.08940"),
        4657678216202797440, kelvin=40_300,
    ),
    Named(
        "Melnick 34", "lmc", "05 38 44.26 -69 06 05.9", "Two of the heaviest stars known",
        "Each has some 130 times the mass of the Sun, and they go round each other in 155 days. "
        "It may be the heaviest pair of stars that anybody has found.",
        "https://arxiv.org/abs/1901.04769", 4657685534828257792, "BAT99-116", kelvin=53_000,
    ),
    Named(
        "R71", "lmc", "05 02 07.394 -71 20 13.12", "A giant star in outburst",
        "It began to flare up in 2005 and grew about six times as bright by 2012. When it was "
        "last studied, in 2017, nothing said that the outburst would end soon.",
        "https://arxiv.org/abs/1709.00160", 4654621505126284288, "HD 269006",
    ),
    Named(
        "LMC X-1", "lmc", "05 39 38.828 -69 44 35.53", "A giant star with a black hole",
        "A black hole of 11 times the mass of the Sun goes round this star in four days. The gas "
        "that falls towards it shines in X-rays.",
        "https://arxiv.org/abs/0810.3447", 4657637156283982336, kelvin=33_200,
    ),
    Named(
        "HD 5980", "smc", "00 59 26.569 -72 09 53.91", "Giant stars that eclipse each other",
        "Two giant stars circle each other in 19 days, and there may be a third. In 1994 one of "
        "them had a great outburst.",
        ("https://arxiv.org/abs/astro-ph/0208289", "https://arxiv.org/abs/1408.0556"),
        4690516883290136832, kelvin=60_000,
    ),
    Named(
        "HV 2112", "smc", "01 10 03.858 -72 36 52.62", "A red giant that puzzled astronomers",
        "For some years it was the best candidate for a star with a dead star hidden inside. A "
        "closer look in 2018 found an old red giant, which is rather more usual.",
        "https://arxiv.org/abs/1806.07399", 4687439865638979712,
    ),
    Named(
        "HV 821", "smc", "00 41 43.45 -73 43 23.9", "One of Henrietta Leavitt's stars",
        "It takes 127 days to swell and shrink. With this and 24 others Henrietta Leavitt found "
        "in 1912 that slower stars are brighter, and so gave astronomers a way to measure space.",
        "https://arxiv.org/abs/2502.17438", 4685821487608191104, "OGLE-SMC-CEP-0417",
    ),
]  # fmt: skip
