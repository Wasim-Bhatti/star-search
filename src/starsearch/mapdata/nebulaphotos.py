"""Pictures of the nebulae with the stars taken out, for the 3D view to spread out in depth.

Study tier: SUPPORTING

Approach and trade-offs:
    A nebula is glowing gas, and each gas has a few colours of its own. The Northern Sky Narrowband
    Survey took the whole northern sky in the light of hydrogen, oxygen and sulphur, and took the
    light of the stars off with a second picture beside each line. What is left is the gas alone,
    measured, and that is what a cloud in space needs: a star left in the picture would become a
    bright rod through the cloud. We give each gas a colour close to the one it glows in.

    That survey sees 6 seconds of arc, too coarse for the small shells of dying stars, and it does
    not reach the far south. There we take published photographs of single nebulae, from Hubble,
    Webb and telescopes on the ground, whose pages say where each points, how wide it is and how
    it is turned, so that it can be turned north up and laid on its place. What exploded stars
    left behind shines most in X-rays, so seven of those come from Chandra. Four more come from
    surveys that have the whole sky as one picture.

    Stars are covered with the light round them: Gaia says where they stand. Where they are too
    many or not in Gaia, colour tells them from gas (``red_only``, ``greener``), and some
    forty spots are covered by hand. That is our repair and no measurement, and the page has to
    say so.

    Every picture comes out square, north up, in the screen's own curve, black at its edge, so that
    the cloud ends inside it. Where the edge of a cloud lies is a judgement for those that hang
    together with a wider glow; the widths below were set by eye on the pictures.
"""

from __future__ import annotations

import argparse
import csv
import html
import io
import json
import re
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import NamedTuple

import cv2
import numpy as np

from starsearch.data.gaia import TAP_SYNC
from starsearch.data.http import fetch
from starsearch.mapdata import space
from starsearch.mapdata.build import keeper
from starsearch.mapdata.pictures import HIPS, Source
from starsearch.mapdata.worldmaps import save, to_screen

#: Pixels on a side.
N = 1024
SURVEYS = {
    "gas": {
        "name": "Northern Sky Narrowband Survey, DR0.2",
        "credit": "Northern Sky Narrowband Survey, Stefan Ziegenbalg, through CDS",
        "licence": "CC BY-NC-SA 4.0",
        "link": "https://www.simg.de/nebulae3/index.html",
    },
    "hubble": {
        "name": "ESA/Hubble",
        "credit": "",
        "licence": "CC BY 4.0",
        "link": "https://esahubble.org/copyright/",
    },
    "webb": {
        "name": "ESA/Webb, in the infrared",
        "credit": "",
        "licence": "CC BY 4.0",
        "link": "https://esawebb.org/copyright/",
    },
    "eso": {
        "name": "European Southern Observatory",
        "credit": "",
        "licence": "CC BY 4.0",
        "link": "https://www.eso.org/public/outreach/copyright/",
    },
    "noirlab": {
        "name": "NOIRLab",
        "credit": "",
        "licence": "CC BY 4.0",
        "link": "https://noirlab.edu/public/copyright/",
    },
    "chandra": {
        "name": "Chandra X-ray Observatory, in X-rays",
        "credit": "",
        "licence": "free to use with credit",
        "link": "https://chandra.harvard.edu/photo/image_use.html",
    },
    "sdss": {
        "name": "Sloan Digital Sky Survey, DR9",
        "credit": "Sloan Digital Sky Survey, through CDS",
        "licence": "CC BY 4.0",
        "link": "https://www.sdss.org/collaboration/#image-use",
    },
    "spitzer": {
        "name": "Spitzer Space Telescope, in the infrared",
        "credit": "NASA/JPL-Caltech, through CDS",
        "licence": "free to use with credit",
        "link": "https://www.jpl.nasa.gov/jpl-image-use-policy/",
    },
    "decaps": {
        "name": "DECam Plane Survey, DR2",
        "credit": "DECam Plane Survey (Saydjari et al. 2023), through CDS",
        "licence": "CC BY 4.0",
        "link": "http://decaps.skymaps.info/",
    },
}
PAGES = {
    "hubble": ("https://esahubble.org/images/{}/", "https://cdn.esahubble.org/archives/images/"),
    "webb": ("https://esawebb.org/images/{}/", "https://cdn.esawebb.org/archives/images/"),
    "eso": ("https://www.eso.org/public/images/{}/", "https://cdn.eso.org/images/"),
    "noirlab": (
        "https://noirlab.edu/public/images/{}/",
        "https://storage.noirlab.edu/media/archives/images/",
    ),
}
#: What each gas looks like in light (red, green, blue): hydrogen's red with a little of its own
#: blue, the blue-green of oxygen, and sulphur, which is as red as hydrogen, moved to gold so that
#: the two can be told apart.
COLOURS = {"halpha": (1.0, 0.27, 0.17), "oiii": (0.04, 0.72, 1.05), "sii": (1.0, 0.50, 0.02)}


class Shot(NamedTuple):
    half: float  #: half the picture's width, minutes of arc
    east: float = 0.0  #: how far its middle lies from the place on our map, minutes of arc
    north: float = 0.0
    soft: float = 0.0  #: blurred by this many pixels, where the glow is so faint that it is grainy
    lift: float = 6.0  #: how strongly the faint parts are raised: more for even glows with a core


GAS = {
    "Orion Nebula": Shot(40, 0, -4, lift=300),
    "Rosette Nebula": Shot(62),
    "Heart Nebula": Shot(80),
    "Soul Nebula": Shot(70),
    "Veil Nebula": Shot(125, 8, -20),
    "Simeis 147": Shot(142, 10, -4),
    "California Nebula": Shot(155, 30, -18),
    "North America Nebula": Shot(150, -25, -20),
    "Jellyfish Nebula": Shot(34, -6, -4),
    "Crescent Nebula": Shot(12, -1.3, -1.5),
    "Eagle Nebula": Shot(45, 3, -12, lift=60),
    "Omega Nebula": Shot(28, 4, 0, lift=100),
    "Flame Nebula": Shot(17, 2, -1),
    "IC 1396": Shot(95),
    "Pacman Nebula": Shot(22, -3, -2),
    "Cocoon Nebula": Shot(8),
    "Flaming Star Nebula": Shot(40, -5, 5),
    "Thor's Helmet": Shot(14, -2, 0),
    "Cone Nebula": Shot(160),
    "Tulip Nebula": Shot(16, 6.6, -15),
    "W3": Shot(15, lift=60),
    "Medusa Nebula": Shot(8.5),
    "NGC 7538": Shot(6, -1.5, 0.5),
    "Manatee Nebula": Shot(90, soft=4),
}


class Photo(NamedTuple):
    place: str  #: whose page it is on
    id: str
    half: float  #: half the width to keep, minutes of arc
    east: float = 0.0
    north: float = 0.0
    floor: float = 0.04  #: how bright the empty sky is in it, 0 to 1 on the screen's scale
    oxygen: bool = False  #: green stands for oxygen in it; we give that its own blue-green
    size: str = "large"  #: which of the files on the page: some of the largest are a gigabyte
    ends: bool = False  #: the glow goes on beyond the picture, so it is faded by brightness
    red: int = 0  #: all gas in it is red, so what is not is a star, up to this many pixels wide
    bluer: float = 0.86  #: what a star is there: more blue than this share of the red
    gone: tuple[tuple[float, float, float], ...] = ()
    #: stars that none of the rules finds, covered by hand: right, down and radius, as shares of N
    core: float = 0.0  #: what lies this close to the middle, minutes of arc, is no star
    behind: bool = False  #: dust hides every star that Gaia knows there, so none is asked for


PHOTOS = {
    "Ring Nebula": Photo("hubble", "heic1310a", 1.0),
    "Helix Nebula": Photo(
        "hubble", "heic0307a", 13.0, gone=((0.773, 0.337, 0.012), (0.625, 0.75, 0.012))
    ),
    "Dumbbell Nebula": Photo("eso", "eso9846a", 3.4, oxygen=True),
    "Crab Nebula": Photo("hubble", "heic0515a", 3.8),
    "Cassiopeia A": Photo("hubble", "heic0609a", 3.4),
    "Kepler's Supernova": Photo("hubble", "opo0429b", 2.45),
    "Bubble Nebula": Photo("hubble", "heic1608a", 2.7),
    "Cat's Eye Nebula": Photo("hubble", "heic0414a", 0.56),
    "Southern Ring Nebula": Photo("webb", "southernring2", 0.95),
    "Saturn Nebula": Photo("hubble", "opo9738g", 0.40, oxygen=True),
    "Eskimo Nebula": Photo("hubble", "heic9910a", 0.6),
    "Ghost of Jupiter": Photo("hubble", "opo9738c3", 0.29, oxygen=True),
    "Blue Snowball Nebula": Photo("hubble", "opo9738c20", 0.30, oxygen=True),
    "Skull Nebula": Photo("eso", "eso2019a", 3.4, gone=((0.699, 0.25, 0.035),)),
    "Stingray Nebula": Photo("hubble", "heic1618a", 0.055),
    "Spirograph Nebula": Photo("hubble", "opo0028a", 0.18),
    "Retina Nebula": Photo("hubble", "opo0214a", 0.9),
    "Engraved Hourglass Nebula": Photo("hubble", "opo9607a", 0.22),
    "Crystal Ball Nebula": Photo("webb", "weic2508a", 2.1),
    "Crimson Butterfly Nebula": Photo("hubble", "opo9935d", 1.15),
    "NGC 5189": Photo("hubble", "heic1220a", 1.4),
    "Little Dumbbell Nebula": Photo("hubble", "heic2408a", 2.2),
    "Glowing Eye Nebula": Photo("hubble", "opo0012a", 0.29),
    "Blinking Planetary": Photo("hubble", "opo9738d", 0.29, oxygen=True),
    "NGC 7027": Photo("hubble", "heic2011c", 0.45),
    "Abell 39": Photo("noirlab", "noao0102a", 2.0, 0.05, 0.1, floor=0.3),
    "Carina Nebula": Photo("noirlab", "noao0136a", 39, 0, 0, ends=True),
    "Lagoon Nebula": Photo(
        "noirlab", "noirlab2521b", 34, -45, -40, size="publicationjpg", ends=True
    ),
    "Trifid Nebula": Photo(
        "noirlab", "noirlab2521ah", 11.5, 0, 0, size="publicationjpg", ends=True
    ),
    "Cat's Paw Nebula": Photo(
        "noirlab", "noao-ngc6334", 17.5, size="publicationjpg", ends=True, red=40
    ),
    "Lobster Nebula": Photo(
        "noirlab", "noirlab2221a", 38, -4, 14, size="publicationjpg", ends=True, red=400, bluer=0.55
    ),
    "Vela Supernova Remnant": Photo(
        "noirlab", "noirlab2406a", 80, size="publicationjpg", ends=True
    ),
    "Running Chicken Nebula": Photo(
        "eso",
        "eso2320a",
        45,
        size="publicationjpg",
        ends=True,
        red=300,
        bluer=1.45,
        gone=((0.452, 0.39, 0.05), (0.187, 0.338, 0.02), (0.262, 0.63, 0.02), (0.21, 0.70, 0.02)),
    ),
    "NGC 3603": Photo("eso", "eso1425a", 9, 8.5, -3, size="publicationjpg", ends=True, red=60),
    "Butterfly Nebula": Photo("hubble", "heic0910h", 1.15),
    "Ant Nebula": Photo("hubble", "heic0101a", 0.8, core=0.3),
    "Twin Jet Nebula": Photo("hubble", "heic1518a", 0.5),
    "Red Spider Nebula": Photo("hubble", "heic0109a", 0.8, core=0.15),
    "NGC 2440": Photo("hubble", "heic0703a", 0.62),
    "Little Ghost Nebula": Photo("hubble", "opo0225a", 0.42),
    "Hubble 5": Photo("hubble", "opo9738f", 0.5),
    "Egg Nebula": Photo("hubble", "heic2604a", 0.6),
    "Red Rectangle Nebula": Photo("hubble", "potw1007a", 0.26),
    "Calabash Nebula": Photo(
        "hubble",
        "potw1705a",
        0.65,
        core=0.5,
        gone=(
            (0.184, 0.413, 0.03),
            (0.368, 0.668, 0.025),
            (0.632, 0.53, 0.02),
            (0.503, 0.297, 0.012),
        ),
    ),
    "Westbrook Nebula": Photo("hubble", "potw1110a", 0.17),
    "Homunculus Nebula": Photo("hubble", "heic1912a", 0.3),
    "M1-67": Photo(
        "webb",
        "weic2307a",
        1.15,
        gone=((0.389, 0.687, 0.035), (0.366, 0.816, 0.025), (0.374, 0.608, 0.02)),
    ),
    "Pillars of Creation": Photo(
        "hubble", "heic1501a", 1.5, ends=True, gone=((0.508, 0.255, 0.04),)
    ),
    "Cosmic Cliffs": Photo(
        "webb",
        "weic2205a",
        3.4,
        ends=True,
        gone=(
            (0.255, 0.15, 0.03),
            (0.337, 0.637, 0.035),
            (0.297, 0.695, 0.025),
            (0.766, 0.758, 0.02),
            (0.27, 0.24, 0.012),
        ),
    ),
    "Westerlund 2": Photo("hubble", "heic1509a", 3.8, ends=True),
    "Celestial Snow Angel": Photo(
        "hubble", "heic1118a", 1.6, gone=((0.745, 0.403, 0.035), (0.526, 0.08, 0.025))
    ),
    "Horsehead Nebula": Photo("eso", "eso0202a", 3.6, ends=True),
    "Iris Nebula": Photo("hubble", "heic0915b", 11, ends=True),
    "Messier 78": Photo(
        "eso",
        "eso1105a",
        15,
        ends=True,
        gone=((0.805, 0.58, 0.025), (0.49, 0.28, 0.015), (0.2, 0.724, 0.02)),
    ),
    "NGC 1999": Photo("hubble", "potw2243a", 1.3, ends=True),
    "Rho Ophiuchi Cloud": Photo(
        "webb", "weic2316a", 3.4, ends=True, gone=((0.74, 0.19, 0.04), (0.716, 0.75, 0.04))
    ),
    "NGC 1333": Photo(
        "webb",
        "potm2408b",
        2.6,
        0.0,
        -0.2,
        ends=True,
        gone=(
            (0.887, 0.376, 0.03),
            (0.666, 0.626, 0.05),
            (0.776, 0.708, 0.05),
            (0.605, 0.732, 0.02),
            (0.9, 0.68, 0.02),
            (0.632, 0.39, 0.02),
            (0.68, 0.79, 0.015),
            (0.513, 0.205, 0.015),
        ),
    ),
    "Hubble's Variable Nebula": Photo("hubble", "opo9935c", 1.3),
    "Serpens Nebula": Photo("webb", "weic2415a", 3.4, ends=True),
    "L1527": Photo("webb", "weic2219a", 1.2, behind=True),
    "HH 211": Photo(
        "webb", "weic2322a", 1.0, floor=0.25, gone=((0.753, 0.666, 0.05), (0.442, 0.1, 0.04))
    ),
}


class Rays(NamedTuple):
    file: str  #: below chandra.harvard.edu/photo/
    ra: float  #: of the picture's middle, degrees, as its page says; north is up in all of them
    dec: float
    wide: float  #: the picture's width, minutes of arc
    half: float
    credit: str
    east: float = 0.0
    north: float = 0.0
    floor: float = 0.04
    soft: float = 0.0  #: blurred by this many pixels, where single X-rays would show as grain


RAYS = {
    "SN 1006": Rays("2013/sn1006/sn1006_lg", 226.0417, -41.8958, 34, 17.5,
                    "NASA/CXC/Middlebury College/F. Winkler"),
    "Tycho's Supernova": Rays("2011/tycho2/tycho2_lg", 6.3208, 64.1436, 10, 5.2,
                              "NASA/CXC/Chinese Academy of Sciences/F. Lu et al."),
    "3C 58": Rays("2004/3c58/3c58_xray_3color", 31.4042, 64.83, 12.1, 5.5,
                  "NASA/CXC/SAO/P. Slane et al."),
    "Kes 75": Rays("2008/kes75/kes75_lg", 281.6042, -2.9751, 4.5, 2.2,
                   "NASA/CXC/GSFC/F. P. Gavriil et al.", floor=0.13),
    "Puppis A": Rays("2014/puppisa/puppisa_lg", 125.784, -42.6948, 90, 36,
                     "NASA/CXC/IAFE/G. Dubner et al. and ESA/XMM-Newton"),
    "Supernova 185": Rays("2011/rcw86/rcw86_xray", 221.2596, -62.3422, 60, 25,
                          "NASA/CXC/SAO and ESA"),
    "W49B": Rays("2013/w49b/w49b_xray", 287.7792, 9.1, 8.5, 2.8,
                 "NASA/CXC/MIT/L. Lopez et al.", soft=1.6),
}  # fmt: skip


class Sky(NamedTuple):
    survey: str
    hips: str  #: its ready-made colour picture at CDS
    half: float
    east: float = 0.0
    north: float = 0.0
    floor: float = 0.08
    lines: bool = False  #: its green holds hydrogen's light and its blue oxygen's
    crowd: bool = False  #: too many stars to cover: only what is greener than stars are is kept
    red: int = 0
    core: float = 0.0  #: what lies this close to the middle, minutes of arc, is no star
    lift: float = 0.0  #: as in Shot, for faint shells round a bright core


SKIES = {
    "Owl Nebula": Sky("sdss", "CDS/P/SDSS9/color", 2.3, lines=True),
    "Abell 30": Sky("sdss", "CDS/P/SDSS9/color", 1.3, floor=0.02, lines=True, core=0.3, lift=60),
    "W51": Sky("spitzer", "CDS/P/SPITZER/color", 14, red=56),
    "SuWt 2": Sky("decaps", "CDS/P/DECaPS/DR2/color", 1.2, floor=0.0, crowd=True),
}


def middle(l_deg: float, b_deg: float, shot: Shot) -> tuple[float, float]:
    """Right ascension and declination of the picture's middle, in degrees."""
    x, y, z = space.direction(l_deg, b_deg) @ space.ICRS_TO_GALACTIC
    ra, dec = np.degrees(np.arctan2(y, x)), np.degrees(np.arcsin(z))
    return (ra + shot.east / 60 / np.cos(np.radians(dec))) % 360, dec + shot.north / 60


def line_map(line: str, ra: float, dec: float, half: float) -> str:
    return HIPS + urllib.parse.urlencode({
        "hips": f"simg.de/P/NSNS/DR0_2/{line}", "width": N, "height": N, "fov": half / 30,
        "projection": "TAN", "coordsys": "icrs", "ra": round(ra, 5), "dec": round(dec, 5),
        "format": "fits",
    })  # fmt: skip


def specks(light: np.ndarray, wide: int) -> np.ndarray:
    """Dots and holes no wider than this many pixels: what is left where a star was taken off."""
    around = cv2.medianBlur(light.astype(np.float32), 5)
    for _ in range(max(0, wide // 5)):
        around = cv2.medianBlur(around, 5)
    off = np.abs(light - around)
    usual = cv2.blur(off, (41, 41)) + 1e-6
    spot = (off > 4 * usual).astype(np.uint8)
    # A thread of gas is long; only what is about as long as it is wide goes.
    count, parts, stats, _ = cv2.connectedComponentsWithStats(spot, connectivity=8)
    w, h, area = (stats[:, k] for k in (cv2.CC_STAT_WIDTH, cv2.CC_STAT_HEIGHT, cv2.CC_STAT_AREA))
    dot = (
        (np.maximum(w, h) <= 2 * wide)
        & (area > 0.45 * w * h)
        & (np.maximum(w, h) < 1.8 * np.minimum(w, h) + 1)
    )
    dot[0] = False
    mask = cv2.dilate(dot[parts].astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    return np.where(mask, around, light)


def window() -> np.ndarray:
    """1 in the middle, 0 at the rim, without a visible edge."""
    y, x = np.mgrid[:N, :N] - (N - 1) / 2
    fade = np.clip((0.98 - np.hypot(x, y) / (N / 2)) / 0.3, 0, 1)
    return fade * fade * (3 - 2 * fade)


def away() -> np.ndarray:
    """How far each pixel lies from the middle: 1 at the middle of each side."""
    y, x = np.mgrid[:N, :N] - (N - 1) / 2
    return np.hypot(x, y) / (N / 2)


def ended(light: np.ndarray) -> np.ndarray:
    """A cloud that goes on beyond its picture must not end in a circle. So towards the rim ever
    more light is taken off, and what is left there are the brightest wisps, in their own shape."""
    r = away()
    ramp = np.clip((r - 0.45) / 0.5, 0, 1) ** 2
    soft = cv2.GaussianBlur(light.max(axis=2), (0, 0), 6)
    beyond = np.percentile(soft[(r > 0.8) & (r < 0.95)], 97)
    share = soft**2 / np.maximum(soft**2 + (1.5 * ramp * beyond) ** 2, 1e-12)
    return light * share[..., None] * window()[..., None]


def gas(bands: dict[str, np.ndarray], lift: float) -> tuple[np.ndarray, float]:
    """(picture in light, red green blue, 0 to 1; how many times the brightest spot outshines the
    cloud's usual brightness)"""
    r = away()
    dark = {k: np.percentile(v[r < 0.98], 3) for k, v in bands.items()}
    light = sum(np.clip(bands[k] - dark[k], 0, None)[..., None] * np.array(c)
                for k, c in COLOURS.items())  # fmt: skip
    light = ended(light)
    total = light.max(axis=2)
    most = np.percentile(total, 99.8)
    usual = np.percentile(total[total > 0.03 * most], 50)
    # Each colour by itself, as on film: the brightest parts turn pale, the faint ones keep colour.
    screen = np.minimum(np.arcsinh(lift * light / most) / np.arcsinh(lift), 1)
    grey = screen.mean(axis=2, keepdims=True)
    screen = np.clip(grey + 1.45 * (screen - grey), 0, 1)
    return screen**2.2, float(most / usual)


class Page(NamedTuple):
    ra: float
    dec: float
    wide: float  #: the picture's width, minutes of arc
    turn: float  #: how far north is turned from straight up, to the left, degrees
    credit: str


def read_page(text: str) -> Page:
    """Where a picture points, how wide it is and how it is turned, as its page says."""

    def said(what: str) -> str:
        found = re.search(what + r":\s*</t[hd]>\s*<td[^>]*>(.*?)</td>", text, re.S)
        if not found:
            raise ValueError(f"the page does not say its {what}")
        return re.sub(r"\s+", " ", html.unescape(found[1])).strip()

    h, m, s = map(float, said(r"Position \(RA\)").split())
    d, dm, ds = re.findall(r"[\d.]+", said(r"Position \(Dec\)"))
    down = -1 if "-" in said(r"Position \(Dec\)") else 1
    degrees, side = re.search(
        r"North is (-?[\d.]+)\s*°\s*(left|right)", said("Orientation")
    ).groups()
    credit = re.search(r'class="credit"[^>]*>(.*?)</div>', text, re.S)
    words = (
        re.sub(r"\s+", " ", html.unescape(re.sub("<[^>]+>", " ", credit[1]))).strip()
        if credit
        else ""
    )
    return Page(
        15 * (h + m / 60 + s / 3600), down * (float(d) + float(dm) / 60 + float(ds) / 3600),
        float(re.match(r"[\d.]+", said("Field of view"))[0]),
        float(degrees) * (1 if side == "left" else -1),
        # One page goes on with the names of everybody who planned the pictures.
        re.sub(r"^Credit:?\s*", "", words).split(" The original observations")[0],
    )  # fmt: skip


def turned(image: np.ndarray, page: Page, ra: float, dec: float, half: float) -> np.ndarray:
    """The part of a picture round this place, north up, N pixels on a side. Black where the
    picture ends."""
    high, wide = image.shape[:2]
    per = page.wide / wide  # minutes of arc to a pixel
    step = 2 * half / N
    if step > 2 * per:  # averaging first, or thin threads would break up into dots
        small = per / step * 1.5
        image = cv2.resize(image, None, fx=small, fy=small, interpolation=cv2.INTER_AREA)
        high, wide = image.shape[:2]
        per = page.wide / wide
    east = ((ra - page.ra + 180) % 360 - 180) * np.cos(np.radians(dec)) * 60
    north = (dec - page.dec) * 60
    t = np.radians(page.turn)
    cos, sin = np.cos(t), np.sin(t)
    # From a pixel of the new picture to one of the old: right is west, down is south.
    k = step / per
    turn = np.array([[k * cos, k * sin], [-k * sin, k * cos]])
    # The new picture's middle lies this far right and down of the old one's middle.
    right, down = -east / per, -north / per
    old = np.array([cos * right + sin * down, -sin * right + cos * down])
    shift = np.array([(wide - 1) / 2, (high - 1) / 2]) + old - turn @ np.array([(N - 1) / 2] * 2)
    return cv2.warpAffine(
        image, np.column_stack([turn, shift]), (N, N),
        flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderValue=(0, 0, 0),
    )  # fmt: skip


def star_question(ra: float, dec: float, half: float) -> str:
    """Gaia's stars in this square, for its archive; in a wide picture only those bright enough
    to show in it. Built from our own numbers alone."""
    wide = 1.05 * half / 60
    along = wide / np.cos(np.radians(dec))
    faintest = 21 - 2.4 * max(0.0, np.log2(half / 9))
    return (
        "SELECT TOP 300000 ra, dec, phot_g_mean_mag, parallax FROM gaiadr3.gaia_source "
        f"WHERE phot_g_mean_mag < {faintest:.1f} "
        f"AND ra BETWEEN {ra - along:.5f} AND {ra + along:.5f} "
        f"AND dec BETWEEN {dec - wide:.5f} AND {dec + wide:.5f}"
    )


def ask_gaia(question: str) -> list[dict[str, str]]:
    body = {"REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "csv", "QUERY": question}
    data = urllib.parse.urlencode(body).encode()
    text = fetch(TAP_SYNC, data=data, method="POST", timeout=300, retries=2)[1].decode("utf-8")
    stars = list(csv.DictReader(io.StringIO(text)))
    if not stars:
        raise ValueError("no stars came; no field this wide is without")
    return stars


def starless(image: np.ndarray, stars: list, ra: float, dec: float, half: float, sharp: float):
    """The picture with Gaia's stars covered by the light round them. ``sharp``: how wide a star
    can look in this picture, seconds of arc."""
    grey = cv2.GaussianBlur(image.max(axis=2).astype(np.float32), (0, 0), 1)
    per = 2 * half * 60 / N  # seconds of arc to a pixel
    seen = []
    for s in stars:
        if not s["phot_g_mean_mag"].strip():
            continue
        x = (N - 1) / 2 - (float(s["ra"]) - ra) * np.cos(np.radians(dec)) * 3600 / per
        y = (N - 1) / 2 - (float(s["dec"]) - dec) * 3600 / per
        if 0 <= x < N and 0 <= y < N:
            seen.append((x, y, float(s["phot_g_mean_mag"]), bool(s["parallax"].strip())))
    right, down = nudge(grey, seen)
    y0, x0 = np.mgrid[:N, :N]
    mask = np.zeros((N, N), np.uint8)
    for x, y, mag, placed in seen:
        x, y = x + right, y + down
        most = int(np.clip((2 + 1.6 * 1.3 ** (20 - mag)) / per, 5, N / 12))
        top, left = max(0, int(y) - 2 * most), max(0, int(x) - 2 * most)
        part = np.s_[top : max(0, int(y)) + 2 * most + 1, left : max(0, int(x)) + 2 * most + 1]
        away_from = np.hypot(x0[part] - x, y0[part] - y)
        light = grey[part]
        if not (away_from < 1.6).any():
            continue
        ring = [np.median(light[(away_from >= r - 0.5) & (away_from < r + 1.5)])
                if ((away_from >= r - 0.5) & (away_from < r + 1.5)).any() else 0.0
                for r in range(most + 1)]  # fmt: skip
        core = light[away_from < 1.6].max()
        around = np.median(light[(away_from >= most) & (away_from < 1.6 * most + 1)])
        if core - around < 10:
            continue  # not to be seen in this picture
        # A star is a sharp point, or a white disc where it was too bright for the camera. Gaia
        # also lists knots of gas, for which it finds no distance; those are wider and stay.
        disc = min(sharp * 1.4 ** max(0, 18 - mag), 4.5 * sharp) / per if placed else 0
        half_way = next((r for r, v in enumerate(ring) if v - around < 0.5 * (core - around)), most)
        if half_way > max(2.5, disc) and not (placed and around < 30):  # nothing else is there
            continue
        ends = next((r for r, v in enumerate(ring) if v - around < 0.12 * (core - around)), most)
        ends = min(ends, 4 * half_way + 2)
        cv2.circle(mask, (round(x * 8), round(y * 8)), round((1.35 * ends + 2) * 8), 1, -1, shift=3)
    if not mask.any():
        return image
    known = (mask == 0).astype(np.float32)
    soft = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 1.2)
    out = around_it(image.astype(np.float32), known)
    cover = np.clip(2 * soft, 0, 1)[..., None]
    return np.clip(image * (1 - cover) + out * cover, 0, 255).round().astype(np.uint8)


def red_only(image: np.ndarray, widest: int, bluer: float = 0.86) -> np.ndarray:
    """A picture (blue, green, red) in which all gas is red, without what is not: the stars and
    their halos. Only up to this width, since the brightest gas is burnt white as well. ``bluer``:
    from what share of blue in red a thing counts as a star."""
    blue, green, red = (
        cv2.GaussianBlur(image[..., k].astype(np.float32), (0, 0), 1) for k in range(3)
    )
    star = (blue > bluer * red) | (green > max(bluer, 0.95) * red)
    other = (star & (np.maximum(blue, green) > 25)).astype(np.uint8)
    other = cv2.morphologyEx(other, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    _, parts, stats, _ = cv2.connectedComponentsWithStats(other, connectivity=8)
    small = np.maximum(stats[:, cv2.CC_STAT_WIDTH], stats[:, cv2.CC_STAT_HEIGHT]) <= widest
    small[0] = False
    mask = small[parts].astype(np.uint8)
    # A halo reaches farther than its white middle, and the more so the larger it is.
    size = cv2.distanceTransform(mask, cv2.DIST_L2, 5)
    wide = cv2.dilate(mask, np.ones((7, 7), np.uint8))
    for r in (6, 14, 30):
        if (size > r).any():
            disc = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (4 * r, 4 * r))
            wide |= cv2.dilate((size > r).astype(np.uint8), disc)
    out = around_it(image.astype(np.float32), (wide == 0).astype(np.float32))
    cover = np.clip(2 * cv2.GaussianBlur(wide.astype(np.float32), (0, 0), 1.5), 0, 1)[..., None]
    return np.clip(image * (1 - cover) + out * cover, 0, 255).round().astype(np.uint8)


def covered(image: np.ndarray, spots: tuple[tuple[float, float, float], ...]) -> np.ndarray:
    """The picture with these discs filled by the light round them."""
    mask = np.zeros((N, N), np.uint8)
    for x, y, r in spots:
        cv2.circle(mask, (round(x * N), round(y * N)), round(r * N), 1, -1)
    out = around_it(image.astype(np.float32), (mask == 0).astype(np.float32))
    cover = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 2)[..., None]
    return np.clip(image * (1 - cover) + out * cover, 0, 255).round().astype(np.uint8)


def in_lines(light: np.ndarray) -> np.ndarray:
    """Light (red, green, blue) of a survey whose green filter lets hydrogen's light through and
    its blue one oxygen's, in the colours these gases have."""
    hydrogen, oxygen = light[..., 1:2], light[..., 2:3]
    both = hydrogen * np.array(COLOURS["halpha"]) + 0.8 * oxygen * np.array(COLOURS["oiii"])
    return np.clip(both, 0, 1).astype(np.float32)


def greener(image: np.ndarray) -> np.ndarray:
    """Hydrogen's light alone from a picture (blue, green, red) whose green filter holds it: a star
    shines in all three, so what the other two have as well goes."""
    blue, green, red = (image[..., k].astype(np.float32) for k in range(3))
    more = np.clip(green - 0.5 * (blue + red), 0, None)
    most = cv2.dilate(image.max(axis=2), np.ones((5, 5), np.uint8))
    dark = most < np.percentile(most, 45)  # between the stars, where the gas can be seen
    seen = cv2.GaussianBlur(dark.astype(np.float32), (0, 0), 13)
    more = cv2.GaussianBlur(more * dark, (0, 0), 13) / (seen + 0.02)
    more = np.clip(more - np.percentile(more, 80), 0, None)
    more = more / max(np.percentile(more, 99.7), 1e-6)
    r, g, b = (np.clip(more * c, 0, 1) for c in COLOURS["halpha"])
    return (255 * np.dstack([b, g, r]) ** (1 / 1.6)).round().astype(np.uint8)


def around_it(image: np.ndarray, known: np.ndarray) -> np.ndarray:
    """The light round each pixel, from the known ones only; wider where none are near."""
    out, sure = np.zeros_like(image), np.zeros_like(known)
    for wide in (3, 7, 18, 50, 140):
        step = max(1, wide // 6)  # wide blurs are done on a small copy: the same and much faster
        size = (N // step, N // step)
        part = [
            cv2.resize(x, size, interpolation=cv2.INTER_AREA)
            for x in (image * known[..., None], known)
        ]
        light, weight = (cv2.resize(cv2.GaussianBlur(x, (0, 0), wide / step), (N, N)) for x in part)
        take = np.clip(weight / 0.2, 0, 1) * (1 - sure)
        out += (take / np.maximum(weight, 1e-6))[..., None] * light
        sure += take
    return out / np.maximum(sure, 1e-6)[..., None]


def nudge(grey: np.ndarray, stars: list[tuple[float, float, float, bool]]) -> tuple[int, int]:
    """How many pixels the picture lies right and down of where its page puts it: the shift at
    which most of Gaia's stars fall on a point of light. (0, 0) where there are too few to say."""
    sure = [(x, y) for x, y, mag, placed in stars if placed and mag < 18.5]
    if len(sure) < 4:
        return 0, 0
    wide = 40
    sharp = np.clip(grey - cv2.medianBlur(grey.astype(np.uint8), 21), 0, 60)
    padded = np.pad(sharp, wide)
    total = np.zeros((2 * wide + 1, 2 * wide + 1))
    for x, y in sure:
        top, left = int(y), int(x)
        total += padded[top : top + 2 * wide + 1, left : left + 2 * wide + 1]
    if total.max() < 3 * np.median(total) + 5 * len(sure):
        return 0, 0
    down, right = np.unravel_index(total.argmax(), total.shape)
    return int(right) - wide, int(down) - wide


def inside(light: np.ndarray, frame: np.ndarray) -> np.ndarray:
    """The light, gone at the published picture's own border. As in ``ended``, the brightest wisps
    reach farthest out, so that no straight edge shows."""
    bare = np.pad((frame.max(axis=2) > 127).astype(np.uint8), 1)
    depth = cv2.distanceTransform(bare, cv2.DIST_L2, 5)[1:-1, 1:-1] / N
    soft = cv2.GaussianBlur(light.max(axis=2), (0, 0), 6)
    near = (depth > 0) & (depth < 0.1)
    if not near.any():
        return light
    bright = np.percentile(soft[near], 97)
    ramp = np.clip(1 - depth / 0.12, 0, 1) ** 2
    share = soft**2 / np.maximum(soft**2 + (1.5 * ramp * bright) ** 2, 1e-12)
    return light * (share * np.clip(depth / 0.03, 0, 1))[..., None]


def developed(
    image: np.ndarray, floor: float, frame: np.ndarray | None = None, ends: bool = False
) -> tuple[np.ndarray, float]:
    """A published picture as light, with its empty sky taken off and its rim faded out."""
    screen = np.clip(image.astype(np.float32) / 255 - floor, 0, None) / (1 - floor)
    light = np.where(screen <= 0.04045, screen / 12.92, ((screen + 0.055) / 1.055) ** 2.4)
    total = light.max(axis=2)
    most = np.percentile(total, 99.9)
    usual = np.percentile(total[total > 0.03 * most], 50)
    light = ended(light) if ends else light * window()[..., None]
    if frame is not None:
        light = inside(light, frame)
    return light, float(most / usual)


def main(argv: list[str] | None = None) -> int:
    from astropy.io import fits

    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--data", type=Path, default=Path("web/public/data"))
    p.add_argument("--cache", type=Path, required=True)
    p.add_argument("--out", type=Path)
    p.add_argument("--only", help="names, with commas between them")
    a = p.parse_args(argv)
    clouds = json.loads((a.data / "space/nebulae.json").read_text("utf-8"))["list"]
    source = Source(a.cache / "nebulae")
    into = a.out or a.data / "space/nebulae"
    into.mkdir(exist_ok=True, parents=True)
    both = {**GAS, **PHOTOS, **RAYS, **SKIES}
    todo = [(k, c, both[c["name"]]) for k, c in enumerate(clouds) if c["name"] in both]
    if a.only:
        todo = [t for t in todo if t[1]["name"] in a.only.split(",")]
    keep = keeper(a.cache / "nebulae")

    def from_gas(name: str, c: dict, shot: Shot) -> tuple:
        ra, dec = middle(c["l"], c["b"], shot)
        bands = {}
        for line in COLOURS:
            tag = f"{name}.{line}.{shot.half:g}.{shot.east:g}.{shot.north:g}.fits"
            path = source.file(tag, line_map(line, ra, dec, shot.half))
            with fits.open(path) as hdus:
                light = np.nan_to_num(np.asarray(hdus[0].data, np.float32))[::-1]
            light = specks(light, max(2, round(14 / (shot.half * 120 / N))))
            bands[line] = cv2.GaussianBlur(light, (0, 0), shot.soft) if shot.soft else light
        return ra, dec, *gas(bands, shot.lift), "gas", SURVEYS["gas"]["credit"]

    def uncrowded(tag: str, image: np.ndarray, ra: float, dec: float, half: float, sharp: float):
        ask = star_question(ra, dec, half)
        stars = keep(f"stars_{tag}_{half:g}", lambda: ask_gaia(ask), ask)
        image = starless(image, stars, ra, dec, half, sharp)
        return np.dstack([specks(image[..., k], 3) for k in range(3)])

    def from_rays(_: str, __: dict, shot: Rays) -> tuple:
        name = shot.file.rsplit("/", 1)[1]
        image = source.image(f"{name}.jpg", f"https://chandra.harvard.edu/photo/{shot.file}.jpg")
        page = Page(shot.ra, shot.dec, shot.wide, 0, shot.credit)
        ra = shot.ra + shot.east / 60 / np.cos(np.radians(shot.dec))
        dec = shot.dec + shot.north / 60
        frame = turned(np.full((*image.shape[:2], 3), 255, np.uint8), page, ra, dec, shot.half)
        image = turned(image, page, ra, dec, shot.half)
        image = np.dstack([specks(image[..., k], 5) for k in range(3)])
        if shot.soft:
            image = cv2.GaussianBlur(image, (0, 0), shot.soft)
        return (
            ra,
            dec,
            *developed(image[..., ::-1], shot.floor, frame),
            f"chandra/{name}",
            shot.credit,
        )

    def from_sky(name: str, c: dict, shot: Sky) -> tuple:
        ra, dec = middle(c["l"], c["b"], shot)
        ask = {
            "hips": shot.hips, "width": N, "height": N, "fov": shot.half / 30, "projection": "TAN",
            "coordsys": "icrs", "ra": round(ra, 5), "dec": round(dec, 5), "format": "jpg",
        }  # fmt: skip
        url = HIPS + urllib.parse.urlencode(ask)
        image = source.image(f"{shot.survey}_{name}_{shot.half:g}.jpg", url)
        whole = image
        image = greener(image) if shot.crowd else uncrowded(name, image, ra, dec, shot.half, 1.2)
        if shot.core:
            image = np.where(away()[..., None] < shot.core / shot.half, whole, image)
        if shot.red:
            image = red_only(image, shot.red)
        light, peak = developed(image[..., ::-1], shot.floor, ends=bool(shot.red))
        if shot.lines:
            light = in_lines(light)
        if shot.lift:
            light = np.minimum(np.arcsinh(shot.lift * light) / np.arcsinh(shot.lift), 1) ** 2.2
        return ra, dec, light, peak, shot.survey, SURVEYS[shot.survey]["credit"]

    def from_photo(_: str, __: dict, shot: Photo) -> tuple:
        about, files = PAGES[shot.place]
        text = source.file(f"{shot.id}.html", about.format(shot.id)).read_text("utf-8")
        page = read_page(text)
        # The places in our list are rounded for some; the picture knows better where its middle is.
        ra = page.ra + shot.east / 60 / np.cos(np.radians(page.dec))
        dec = page.dec + shot.north / 60
        image = source.image(f"{shot.id}.jpg", f"{files}{shot.size}/{shot.id}.jpg")
        frame = turned(np.full((*image.shape[:2], 3), 255, np.uint8), page, ra, dec, shot.half)
        image = turned(image, page, ra, dec, shot.half)
        if not shot.behind:
            sharp = 0.6 if shot.place in ("hubble", "webb") else 1.2
            bare = uncrowded(shot.id, image, ra, dec, shot.half, sharp)
            near = np.clip((shot.core / shot.half - away()) / 0.04, 0, 1)[..., None]
            image = (image * near + bare * (1 - near)).round().astype(np.uint8)
        if shot.red:
            image = red_only(image, shot.red, shot.bluer)
        if shot.gone:
            image = covered(image, shot.gone)
        light, peak = developed(image[..., ::-1], shot.floor, frame, shot.ends)
        if shot.oxygen:
            red, green, blue = np.moveaxis(light, 2, 0)
            light = np.dstack([np.clip(red - 0.6 * green, 0, None) + 0.15 * green, 0.8 * green,
                               np.maximum(blue, 0.95 * green)])  # fmt: skip
        return ra, dec, light, peak, f"{shot.place}/{shot.id}", page.credit, page.turn

    ways = {Shot: from_gas, Photo: from_photo, Rays: from_rays, Sky: from_sky}

    def make(one: tuple[int, dict, Shot | Photo]) -> list:
        _, c, shot = one
        name = "".join(ch if ch.isalnum() else "_" for ch in c["name"].lower())
        ra, dec, light, peak, origin, credit, *turn = ways[type(shot)](name, c, shot)
        save(into / f"{name}.webp", to_screen(light)[..., ::-1], 88)
        return [c["name"], round(float(ra) % 360, 5), round(float(dec), 5), shot.half,
                round(peak, 1), origin, credit, *(round(t, 1) for t in turn)]  # fmt: skip

    with ThreadPoolExecutor(3) as pool:
        made = list(pool.map(make, todo))
    if a.only:
        return 0
    legend = {
        "format": "star-search-nebula-photos", "version": 1, "surveys": SURVEYS,
        "columns": ["name", "right ascension of the middle, degrees", "declination, degrees",
                    "half the width, minutes of arc", "brightest spot over the usual brightness",
                    "survey, and the picture's id", "credit",
                    "how far north was turned to the left as it was published, degrees"],
        "photos": made,
    }  # fmt: skip
    text = json.dumps(legend, ensure_ascii=False, separators=(",", ":")).replace("],[", "],\n[")
    (into / "photos.json").write_text(text + "\n", encoding="utf-8")
    print(f"{len(made)} pictures")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
