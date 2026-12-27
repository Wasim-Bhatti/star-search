"""Famous quasars and blazars, picked by hand.

Study tier: PLUMBING

Our cubes know a quasar only by its number in a survey. These are the ones people know by name,
each with its place and redshift, by which ``famousquasars`` finds it in the cubes. Places and
redshifts are those of Milliquas v8 (Flesch 2023), looked up on 26 December 2026; the redshifts
were compared with Véron-Cetty and Véron 2010 (VizieR VII/258) where that list has the object.

Not here, because our cubes do not hold them: SMSS J2157-3602, SDSS J0100+2802, AO 0235+164, and
the Einstein Cross, of which we have only the galaxy in front. S5 0716+71 is left out because its
distance is disputed.

All stories and weights were read in their sources on 26 and 27 December 2026. A weight is there
only where a study gives one, and ``doubt`` says so where another study disagrees.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal


@dataclass(frozen=True)
class Hole:
    """What its black hole weighs, in Suns."""

    suns: float
    #: ``measured``: from how gas near it moves and how far out that gas is. ``estimated``: by a
    #: rule of thumb, from its light, one line of its spectrum or its galaxy.
    how: Literal["measured", "estimated"]
    source: str
    #: The upper end, where the source gives a range.
    to: float | None = None
    doubt: str = ""
    doubt_source: str = ""


@dataclass(frozen=True)
class Famous:
    name: str
    place: tuple[float, float]  # right ascension and declination, degrees, J2000
    redshift: float
    kind: Literal["quasar", "blazar"]
    what: str
    story: str
    source: tuple[str, ...]
    also: tuple[str, ...] = ()
    hole: Hole | None = None
    #: How many pictures of it our map holds as separate points, side by side.
    pictures: int = 1


ARXIV = "https://arxiv.org/abs/"

FAMOUS = [
    Famous(
        "3C 273", (187.27792, 2.05239), 0.158, "quasar", "The first quasar anyone understood",
        "It looks like a faint star. In 1963 Maarten Schmidt saw how far its light was stretched, "
        "and knew that it was no star but something very bright and very far away.",
        (ARXIV + "1304.3627",), ("PG 1226+023", "PKS 1226+02"),
        Hole(3e8, "measured", ARXIV + "1811.11195"),
    ),
    Famous(
        "TON 618", (187.10403, 31.47712), 2.22, "quasar",
        "One of the heaviest black holes we know of",
        "Its black hole may weigh as much as 66 billion Suns. Nobody has measured that "
        "directly: it comes from how bright it is and how fast its gas seems to whirl.",
        (ARXIV + "astro-ph/0406559",), ("Tonantzintla 618", "B2 1225+31"),
        Hole(6.6e10, "estimated", ARXIV + "astro-ph/0406559"),
    ),
    Famous(
        "3C 48", (24.42208, 33.15974), 0.367, "quasar", "The quasar that was a riddle",
        "In 1960 it was the first radio source that seemed to be a star, and nobody could read "
        "its light. The answer, that it is very far away, seemed too wild until 3C 273 was "
        "understood.",
        (ARXIV + "1304.3627",), ("PKS 0134+329",),
    ),
    Famous(
        "3C 279", (194.04653, -5.78931), 0.538, "blazar", "A jet aimed almost at us",
        "The Event Horizon Telescope, which took the first picture of a black hole, looked at the "
        "foot of its jet. The jet is twisted there, where everyone had expected it to be straight.",
        ("https://www.mpg.de/14660592/archetypal-blazar-3c-279",), ("PKS 1253-05",),
        Hole(8e8, "estimated", ARXIV + "0908.1618"),
    ),
    Famous(
        "3C 454.3", (343.49062, 16.14821), 0.859, "blazar", "A blazar with huge flares",
        "In November 2010 it became about five times brighter in gamma rays than Vela, which is "
        "usually the brightest thing in that sky, although it is billions of light years away.",
        (ARXIV + "1102.0277",), ("PKS 2251+158",),
    ),
    Famous(
        "BL Lacertae", (330.68038, 42.27777), 0.069, "blazar", "The one that gave blazars a name",
        "It was found as a star that changes its brightness, and has a star's name to this day. "
        "Much later it turned out to be the bright heart of another galaxy.",
        ("https://aavso.org/node/73859",), ("BL Lac",),
        Hole(
            4e8, "estimated", ARXIV + "1004.2161", to=6e8,
            doubt="Weighed another way in the same study, it comes out 20 to 30 times lighter.",
            doubt_source=ARXIV + "1004.2161",
        ),
    ),
    Famous(
        "OJ 287", (133.70365, 20.10851), 0.306, "blazar", "Perhaps two black holes",
        "It flares up about every twelve years, and some think a second black hole plunges past "
        "the first. They foretold a flare in 2019 to within four hours. The next one, in "
        "October 2022, did not come.",
        (ARXIV + "2004.13392", ARXIV + "2302.11646"), ("PKS 0851+202",),
        Hole(
            1e8, "estimated", ARXIV + "2302.11646",
            doubt="Those who see two black holes there need one of more than 10 billion Suns.",
            doubt_source=ARXIV + "2302.11646",
        ),
    ),
    Famous(
        "Twin Quasar", (150.33622, 55.89878), 1.416, "quasar", "One quasar, seen twice",
        "A galaxy in front bends its light, so that we see it twice. One picture shows us "
        "every change about 420 days after the other. In 1979 it was the first such mirage "
        "found.",
        (ARXIV + "astro-ph/0102112", "https://pages.astronomy.ua.edu/keel/agn/q0957.html"),
        ("Q0957+561", "QSO 0957+561", "Double Quasar"), pictures=2,
    ),
    Famous(
        "APM 08279+5255", (127.92379, 52.75489), 3.911, "quasar", "A quasar wrapped in water",
        "Astronomers found steam around it: 140 trillion times all the water in the oceans of "
        "the Earth.",
        (
            "https://www.jpl.nasa.gov/news/astronomers-find-largest-most-distant-reservoir-of-water/",
            ARXIV + "1106.4301",
        ),
        hole=Hole(
            1e10, "measured", ARXIV + "1512.03195",
            doubt="A galaxy in front makes it look brighter than it is. A later study that "
            "allows for this finds a lighter one.",
            doubt_source=ARXIV + "1804.10038",
        ),
    ),
    Famous(
        "TXS 0506+056", (77.35819, 5.69315), 0.336, "blazar",
        "Perhaps the source of a ghost particle",
        "On 22 September 2017 a detector in the ice of the South Pole caught a neutrino, a "
        "particle that flies through almost everything. It came from the direction of this "
        "blazar, which was flaring just then.",
        (ARXIV + "1807.08816", ARXIV + "1807.08794"), ("MG J0509+0541",),
    ),
    Famous(
        "J0529-4351", (82.3158, -43.8644), 3.962, "quasar", "A record for brightness",
        "In 2024 it was called the most luminous thing known. Its black hole was thought to "
        "weigh 17 billion Suns and to swallow one Sun a day. A closer look in 2025 found it far "
        "lighter.",
        (ARXIV + "2402.15101", ARXIV + "2509.13911"), ("SMSS J0529-4351",),
        Hole(
            8e8, "measured", ARXIV + "2509.13911",
            doubt="Its light alone had suggested 17 billion Suns.",
            doubt_source=ARXIV + "2402.15101",
        ),
    ),
    Famous(
        "S5 0014+81", (4.28531, 81.58559), 3.387, "blazar", "Real or apparent monster?",
        "Its light looks like that of gas falling into a black hole of 40 billion Suns. Those "
        "who worked it out asked in their title whether it is a real or an apparent monster.",
        (ARXIV + "0906.0575",), ("S5 0014+813",),
        Hole(
            4e10, "estimated", ARXIV + "0906.0575",
            doubt="If its gas is shaped like a funnel it could be lighter, but that fits "
            "its light less well.",
            doubt_source=ARXIV + "0906.0575",
        ),
    ),
    Famous(
        "Cloverleaf", (213.94261, 11.49531), 2.551, "quasar", "One quasar, seen four times",
        "Something heavy in front bends its light into four pictures, so close together that "
        "they look like a clover with four leaves.",
        ("https://www.eso.org/public/news/eso8806",), ("H1413+117", "Cloverleaf Quasar"),
    ),
    Famous(
        "PG 1115+080", (169.57063, 7.76613), 1.736, "quasar", "Four pictures and a clock",
        "A galaxy in front shows it to us four times. The pictures flicker one after the other, "
        "and that delay was used in 1996 to work out how fast space expands.",
        (ARXIV + "astro-ph/9611216",),
    ),
    Famous(
        "HE 0435-1223", (69.56189, -12.28716), 1.689, "quasar",
        "Four pictures that flicker in turn",
        "A galaxy in front turns it into four pictures. Astronomers watched them for 13 years, "
        "to time their flicker and measure how fast space expands.",
        (ARXIV + "1607.01790",),
    ),
    Famous(
        "RX J1131-1231", (172.96493, -12.53302), 0.654, "quasar", "A black hole that spins fast",
        "A galaxy in front works like a magnifying glass. With its help astronomers could tell "
        "that the black hole spins at about 87 per cent of the fastest spin possible.",
        (ARXIV + "1403.4973",),
    ),
    Famous(
        "3C 186", (116.0728, 37.88812), 1.069, "quasar", "Perhaps thrown out of its home",
        "It stands about 36,000 light years from the middle of its galaxy. Perhaps two black "
        "holes merged there, and the kick threw the new one out. That is not certain yet.",
        (ARXIV + "1611.05501", ARXIV + "2204.12499"),
    ),
    Famous(
        "3C 9", (5.1051, 15.68188), 2.019, "quasar", "Once the farthest thing known",
        "In 1965 nothing farther away was known. Its light is stretched to three times its "
        "length, so that light our eyes cannot see arrives as light they can.",
        ("https://calteches.library.caltech.edu/249/1/berry.pdf",), ("PKS 0017+15",),
    ),
    Famous(
        "CTA 102", (338.1517, 11.73081), 1.037, "blazar", "Taken for a message from aliens",
        "In 1965 newspapers in Moscow reported that its radio waves might be a signal from "
        "another civilisation. The band The Byrds made a song about it. It is a black hole with "
        "a jet that points at us.",
        (ARXIV + "2302.06446",), ("PKS 2230+11", "4C +11.69"),
    ),
    Famous(
        "PKS 2155-304", (329.71694, -30.22559), 0.116, "blazar", "Bursts that last minutes",
        "In the night of 28 July 2006 its strongest gamma rays came in bursts of about three "
        "minutes. For something that heavy, that is astonishingly quick.",
        (ARXIV + "0706.0797",),
    ),
    Famous(
        "PKS 0637-752", (98.94378, -75.27134), 0.651, "quasar", "The first thing Chandra saw",
        "The space telescope Chandra looked at this quasar before anything else in the sky. That "
        "first look held a surprise: a long jet that shines in X-rays.",
        (ARXIV + "astro-ph/0005227",), ("PKS 0637-75",),
    ),
    Famous(
        "PG 1302-102", (196.38756, -10.5554), 0.286, "quasar", "It brightens every five years",
        "It grows brighter and fainter again about every five years. Two black holes going "
        "round each other could do that, but it is not certain.",
        (ARXIV + "1501.01375",),
    ),
    Famous(
        "PG 1553+113", (238.92935, 11.1901), 0.36, "blazar", "It seems to keep time",
        "Its gamma rays seem to rise and fall about every two years and two months. Nobody "
        "knows for sure why.",
        (ARXIV + "1509.02063",),
    ),
    Famous(
        "PKS 2000-330", (300.85049, -32.86254), 3.783, "quasar", "The record of 1982",
        "When it was found in 1982 it was the most distant thing anyone knew.",
        ("https://ntrs.nasa.gov/citations/19820022362",),
    ),
    Famous(
        "OQ 172", (221.3186, 9.97669), 3.541, "quasar", "The second one so far away",
        "In 1973 it was only the second quasar found whose light has been stretched to more "
        "than four times its length.",
        ("https://www.nature.com/articles/243336a0",), ("PKS 1442+101",),
    ),
    Famous(
        "H1821+643", (275.48839, 64.3434), 0.297, "quasar", "A giant that spins gently",
        "It sits in a great cluster of galaxies. Its black hole spins at a "
        "moderate speed, which hints that it grew by meals from all sides.",
        (ARXIV + "2205.12974",), ("E1821+643",),
        Hole(1.6e9, "estimated", ARXIV + "2205.12974", to=3.2e10),
    ),
    Famous(
        "Markarian 421", (166.11381, 38.20883), 0.031, "blazar", "First beyond our galaxy",
        "In 1992 a telescope on the ground caught the strongest kind of gamma rays from it. It "
        "was the first source of them found outside our own galaxy.",
        ("https://ned.ipac.caltech.edu/level5/Sept04/Catanese/Catanese4.html",),
        ("Mrk 421", "UGC 6132"),
    ),
    Famous(
        "Markarian 501", (253.46757, 39.76017), 0.033, "blazar", "Found from the ground first",
        "Its strongest gamma rays were found in 1995 with a telescope on the ground, before any "
        "satellite had seen gamma rays from it. That had never happened before.",
        ("https://ned.ipac.caltech.edu/level5/Sept04/Catanese/Catanese4.html",),
        ("Mrk 501", "UGC 10599"),
    ),
    Famous(
        "Markarian 231", (194.05931, 56.87368), 0.041, "quasar", "The nearest quasar",
        "It is the nearest galaxy to us with a quasar in it. In 2015 some astronomers thought "
        "that two black holes circle each other there. Others found that this does not fit its "
        "light.",
        (
            "https://science.nasa.gov/missions/hubble/"
            "hubble-finds-that-the-nearest-quasar-is-powered-by-a-double-black-hole/",
            ARXIV + "1604.03456",
        ),
        ("Mrk 231", "UGC 8058"),
    ),
    Famous(
        "PDS 456", (262.08246, -14.26552), 0.184, "quasar", "The quasar with a storm",
        "It blows gas away at 20 to 30% of the speed of light. A new X-ray telescope, XRISM, saw "
        "that this wind is no even stream: it may be torn into as many as a million clumps.",
        (ARXIV + "2505.09171",), (),
        Hole(1.7e8, "measured", ARXIV + "2401.07676",
             doubt="Rules of thumb had made it ten times heavier.",
             doubt_source=ARXIV + "2401.07676"),
    ),
    Famous(
        "PHL 1811", (328.75630, -9.37343), 0.192, "quasar", "The quasar that hid its X-rays",
        "It is bright, but for over twenty years it gave hardly any X-rays, and nobody knew why. "
        "In 2024 they suddenly flared up. It seems that clouds of its own wind had been in the "
        "way.",
        (ARXIV + "2606.09981",),
    ),
    Famous(
        "Markarian 205", (185.43363, 75.31062), 0.07, "quasar", "Half of an odd couple",
        "In photographs it stands close beside the spiral galaxy NGC 4319, like a neighbour. "
        "In truth it only shines past that galaxy, from more than 14 times as far away.",
        ("https://esahubble.org/images/opo0223a/",), ("Mrk 205",),
    ),
    Famous(
        "3C 249.1", (166.05776, 76.98283), 0.313, "quasar", "The quasar that blew its gas away",
        "Clouds of glowing gas lie far round it, together about as heavy as a thousand million "
        "Suns. Most likely the quasar itself drove them out, over some 10 million years.",
        (ARXIV + "astro-ph/0606502",), ("PG 1100+772",),
    ),
]  # fmt: skip
