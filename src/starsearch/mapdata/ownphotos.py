"""A photograph of its own for each large galaxy near us, made from the raw light of the surveys.

Study tier: SUPPORTING

Approach and trade-offs:
    Some 260 galaxies on our map look wider than 5 minutes of arc. For those the surveys show arms,
    dust and knots of young stars, so none of them needs to borrow the picture of another. The
    surveys' ready-made colour pictures burn out the middles of near galaxies and show coloured
    bars where one filter is missing. So we take the raw light in green and red and develop it
    ourselves, all with one curve. Where no digital survey has looked there are the scanned
    photographic plates of the Digitized Sky Survey, whose middles are white for good.

    Colour comes from green and red alone. The surveys' third filter (z) has its sky taken off too
    deep round large galaxies in the north, which would turn their outskirts cyan.

    Stars of the Milky Way stand in front. Gaia knows which they are: they move, or are near. Each
    is filled evenly from the light at its edge. (We first took the texture of the opposite side
    of the galaxy. Where a lane of dust lay there it left dark round spots, as in NGC 891.) This is
    our repair and no measurement, and the page has to say so.

    A dozen galaxies look narrower than that but are among the wonders of the map, so they get a
    photograph too. Three of them are pairs that crash into each other, with tails thrown out far
    beyond the width that catalogues give. Such a picture is cut out along the light that hangs
    together with its middle, however faint, and it is never laid on a disc, because there is none.

    The photograph also says how the galaxy lies. Where nobody published its tilt
    (``galaxyfaces.py``), the outer edge is measured here and written to ``shapes.bin``, since
    the 3D view lays the photograph on the disc and the two must agree. Run this step last,
    and after it only ``nearphotos.py``, which adds the four that look widest.
"""

from __future__ import annotations

import argparse
import json
import urllib.parse
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import NamedTuple

import cv2
import numpy as np
from scipy import ndimage, sparse
from scipy.sparse import linalg

from starsearch.data import vizier
from starsearch.data.http import fetch
from starsearch.mapdata import space
from starsearch.mapdata.build import keeper
from starsearch.mapdata.galaxyfaces import (
    FACE,
    SIDE_KNOWN,
    TILT_HERE,
    TILT_PHOTO,
    TILT_SPITZER,
    TILT_TURNING,
)
from starsearch.mapdata.pictures import HIPS, Source
from starsearch.mapdata.spoken import number
from starsearch.mapdata.worldmaps import save

#: The least width on the sky (minutes of arc), and the side of the raw picture in pixels.
WIDE, N = 5.0, 1024
#: The picture is this many times wider than the galaxy, so that its outskirts have room.
ROOM = 1.5
#: Pictures of the widest are kept at full size: the map's visitors see them from close by.
BIG = 5.0
SMALL = 64
LEGACY = "https://www.legacysurvey.org/viewer/fits-cutout?"
SURVEYS = {
    "legacy": {
        "name": "DESI Legacy Imaging Surveys",
        "credit": "Legacy Surveys / D. Lang (Perimeter Institute)",
        "licence": "CC BY 4.0",
        "link": "https://www.legacysurvey.org/acknowledgment/",
    },
    "sloan": {
        "name": "Sloan Digital Sky Survey",
        "credit": "Sloan Digital Sky Survey, DR9, through CDS",
        "licence": "CC BY",
        "link": "https://www.sdss.org/collaboration/image-use-policy/",
    },
    "plates": {
        "name": "Digitized Sky Survey 2",
        "credit": "Digitized Sky Survey: STScI/NASA, coloured by CDS",
        "licence": "CC BY-NC-SA 4.0",
        "link": "https://archive.stsci.edu/dss/copyright.html",
    },
}
#: By eye: here another survey does better than the first that has the place.
BETTER = {
    # The Legacy Surveys burnt out these middles, or left steps between their pieces.
    "Messier 81": "sloan", "Messier 106": "sloan", "Messier 63": "sloan", "Messier 94": "sloan",
    "NGC 2841": "sloan", "Messier 101": "sloan", "Messier 66": "sloan",
    "NGC 3079": "sloan", "NGC 4151": "sloan", "NGC 6384": "sloan", "Messier 59": "sloan",
    "Messier 105": "sloan", "NGC 4217": "sloan", "NGC 4051": "sloan",
    # Andromeda's own light, or badly fitted pieces of sky, lie across these.
    "Messier 110": "plates", "Messier 32": "plates", "NGC 7331": "plates", "NGC 5102": "plates",
    "NGC 300": "plates", "NGC 2403": "plates", "NGC 6822": "plates", "NGC 6503": "plates",
    "NGC 5247": "plates",
    "NGC 3842": "sloan",
}  # fmt: skip
#: These have wide photographs of their own (``galaxyphotos.py``), or dust hides them.
LEFT_OUT = {
    "Messier 31", "Messier 33", "Large Magellanic Cloud", "Small Magellanic Cloud",
    "Maffei 2", "UGCA 86",
    # The width in our list is not its own: it does not look wider than 2 minutes of arc.
    "NGC 3102",
    # So near that the pictures show little but its single stars.
    "LGS 3",
}  # fmt: skip
#: Exact places (ra, dec) by NED. Our map rounds places to 10 seconds of arc, which nobody sees
#: beside a wide galaxy, but a small picture would show its middle beside the middle. All of these
#: but NGC 474 are narrower than ``WIDE``, and have a photograph since they are among the wonders.
PLACES = {
    "NGC 474": (20.02786, 3.41550), "NGC 1132": (43.21595, -1.27476),
    "NGC 1275": (49.95067, 41.51170), "NGC 2770": (137.39022, 33.12338),
    "NGC 3842": (176.00896, 19.94982), "NGC 4261": (184.84673, 5.82492),
    "NGC 4622": (190.65683, -40.74418), "NGC 4874": (194.89883, 27.95926),
    "NGC 4889": (195.03388, 27.97692),
}  # fmt: skip
#: A galaxy in the same picture that has its own place on our map: ra, dec, reach (degrees).
BESIDE = {"NGC 474": (19.93685, 3.40983, 0.03)}
#: Galaxies in a crash: the middle of the picture (ra, dec), half its width (degrees), and the
#: power by which faint light is lifted. Chosen by eye, so that the tails are in it and are seen.
CRASHED = {
    "NGC 4038": (180.475, -18.885, 0.2, 0.5),  # the Antennae
    "NGC 6240": (253.2445, 2.401, 0.045, 0.65),
    "NGC 2623": (129.6003, 25.7545, 0.03, 0.65),
}
#: The other galaxy of such a pair, where our map has it. The lists of distances put it 1.4 million
#: light years before the first, and on the way there one flew right through it. The photograph
#: shows both, so this one is drawn no more, and whoever asks for it comes to the pair.
FALLS_INTO = {"NGC 4039": "NGC 4038"}
#: A width too small to be seen (112 light years). None at all would be filled by a guess.
UNSEEN = 1
#: The Spitzer catalogue gives the tilt of the bar here (0.29), not of the galaxy, which HyperLEDA
#: has at 0.89. So the photograph decides.
MISLED = {"IC 1613"}
#: Light counts to a galaxy in a crash where it stands so many times over the noise of the sky.
OVER_NOISE = 4
#: ``neighbours.py`` marks small companions so, which a camera sees as scattered stars alone.
SCATTERED = 11
STARS = "RA_ICRS,DE_ICRS,Gmag,RPlx,pmRA,pmDE,e_pmRA,e_pmDE"


class Galaxy(NamedTuple):
    row: int
    name: str
    ra: float
    dec: float
    wide: float  #: minutes of arc
    flat: float  #: short side over long side
    pa: float  #: degrees from north towards east
    kind: int  #: tens: 1 round, 2 lens-shaped, 3 spiral, 4 barred, 5 no clear shape
    held: bool  #: its tilt was published, so the photograph does not decide it
    lift: float = 0  #: only for one of ``CRASHED``, whose ``flat`` is 0, for no disc at all

    @property
    def half(self) -> float:
        """Half the width of its picture, in degrees."""
        return ROOM * self.wide / 120


def lies(axis: np.ndarray, away: np.ndarray) -> tuple[float, float]:
    """(short over long side, direction of the long side) of a disc with this axis, seen from
    here. ``away`` points at it. The reverse of ``space.disc_normal``."""
    axis = axis / np.linalg.norm(axis) @ space.ICRS_TO_GALACTIC
    away = away @ space.ICRS_TO_GALACTIC
    east = np.cross([0.0, 0.0, 1.0], away)
    east /= np.linalg.norm(east)
    north = np.cross(away, east)
    cos = min(1.0, abs(float(axis @ away)))
    flat = np.sqrt(cos**2 * (1 - space.DISC_THICKNESS**2) + space.DISC_THICKNESS**2)
    pa = (np.degrees(np.arctan2(axis @ east, axis @ north)) + 90) % 180
    return float(flat), float(pa)


def chosen(rows: np.ndarray, shapes: np.ndarray, faces: np.ndarray, names: dict) -> list[Galaxy]:
    """The named galaxies that look wide enough, the widest first."""
    lon, lat, ly = space.decode(rows)
    wide = np.degrees(100 * 10 ** (shapes[:, 3] / 20) / ly) * 120 * (shapes[:, 3] > 0)
    away = space.direction(lon, lat)
    out = []
    for k in np.argsort(-wide, kind="stable"):
        name = names.get(int(k), "")
        if name in CRASHED:
            ra, dec, half, lift = CRASHED[name]
            out.append(Galaxy(int(k), name, ra, dec, half * 120 / ROOM, 0, 0, 5, True, lift))
            continue
        if wide[k] < WIDE and name not in PLACES:
            continue
        if not name or name in LEFT_OUT or shapes[k, 4] == SCATTERED:
            continue
        x, y, z = away[k] @ space.ICRS_TO_GALACTIC
        ra, dec = np.degrees(np.arctan2(y, x)) % 360, np.degrees(np.arcsin(z))
        held = name not in MISLED and (
            bool(faces["flags"][k] & SIDE_KNOWN)
            or faces["flags"][k] & TILT_PHOTO in (TILT_SPITZER, TILT_TURNING)
        )
        ra, dec = PLACES.get(name, (ra, dec))
        flat, pa = lies(shapes[k, :3].astype(float), away[k])
        out.append(Galaxy(int(k), name, ra, dec, wide[k], flat, pa, shapes[k, 4] // 10, held))
    return out


# --- the raw light -----------------------------------------------------------------------------


def slug(name: str) -> str:
    return "".join(c if c.isalnum() else "_" for c in name.lower())


def legacy(source: Source, g: Galaxy) -> np.ndarray | None:
    from astropy.io import fits

    layers = ["ls-dr10", "ls-dr9"] if g.dec < 33 else ["ls-dr9"]
    for layer in [*layers, "ls-dr11-south"]:
        ask = {"ra": round(g.ra, 5), "dec": round(g.dec, 5), "layer": layer, "size": N,
               "pixscale": round(2 * g.half * 3600 / N, 4), "bands": "grz"}  # fmt: skip
        try:
            path = source.file(f"{slug(g.name)}.{layer}.fits", LEGACY + urllib.parse.urlencode(ask))
            with fits.open(path) as hdus:
                light = np.asarray(hdus[0].data, np.float32)
        except (OSError, ValueError, TypeError):
            continue  # this layer has not looked here
        if light.shape == (3, N, N) and (light[:2] != 0).mean(axis=(1, 2)).min() > 0.985:
            return np.nan_to_num(light[:2])
    return None


def sky_map(g: Galaxy, hips: str, kind: str) -> str:
    return HIPS + urllib.parse.urlencode({
        "hips": hips, "width": N, "height": N, "fov": 2 * g.half, "projection": "TAN",
        "coordsys": "icrs", "ra": g.ra, "dec": g.dec, "format": kind,
    })  # fmt: skip


def sloan(source: Source, g: Galaxy) -> np.ndarray | None:
    from astropy.io import fits

    light = []
    for band in "gr":
        path = source.file(f"{slug(g.name)}.sdss-{band}.fits",
                           sky_map(g, f"CDS/P/SDSS9/{band}", "fits"))  # fmt: skip
        with fits.open(path) as hdus:
            light.append(np.asarray(hdus[0].data, np.float32))
    both = np.stack(light)
    seen = np.isfinite(both).all(axis=0) & (both != 0).all(axis=0)
    return np.nan_to_num(both) if seen.mean() > 0.985 else None


def plates(source: Source, g: Galaxy) -> np.ndarray:
    """Blue, green and red as on the scanned plates, with south at the top like the others."""
    photo = source.image(f"{slug(g.name)}.dss.jpg", sky_map(g, "CDS/P/DSS2/color", "jpg"))
    return photo[::-1].astype(np.float32).transpose(2, 0, 1)


def raw(source: Source, g: Galaxy) -> tuple[str, np.ndarray]:
    """(survey, its light): green and red, or for the plates blue, green and red."""
    ways: dict[str, Callable] = {"legacy": legacy, "sloan": sloan, "plates": plates}
    first = BETTER.get(g.name)
    for survey in [first, *(w for w in ways if w != first)] if first else ways:
        light = ways[survey](source, g)
        if light is not None:
            return survey, light
    raise ValueError(f"nobody has looked at {g.name}")


def field(g: Galaxy) -> dict[str, str]:
    """The question for the stars of Gaia DR3 in the picture and a little round it."""
    side = f"{2.1 * g.half:.4f}"
    return {"-source": "I/355/gaiadr3", "-out": STARS, "-out.max": "unlimited",
            "-c": f"{g.ra:.5f} {g.dec:+.5f}", "-c.bd": f"{side}x{side}"}  # fmt: skip


def ask_stars(ask: dict[str, str]) -> list[dict[str, str]]:
    def get(url: str) -> bytes:
        return fetch(url, timeout=300, retries=2, max_bytes=100_000_000)[1]

    stars = vizier.query(ask, get)[0]
    if not stars:
        # why: VizieR can answer with an error page, which reads as an empty list; no field of the
        # sky this wide is without stars.
        raise ValueError(f"no stars came for {ask['-c']}")
    return stars


# --- from light to a picture -------------------------------------------------------------------


def in_front(g: Galaxy, stars: list[dict[str, str]], survey: str) -> np.ndarray:
    """Where stars of our own Milky Way cover the galaxy."""
    mask = np.zeros((N, N), np.uint8)
    pixel = 2 * g.half * 3600 / N
    if g.name in BESIDE:
        ra, dec, reach = BESIDE[g.name]
        x = N / 2 - (ra - g.ra) * np.cos(np.radians(g.dec)) * 3600 / pixel
        y = N / 2 + (dec - g.dec) * 3600 / pixel
        cv2.circle(mask, (round(x), round(y)), round(reach * 3600 / pixel), 1, -1)
    for s in stars:
        ra, dec, mag, near, *move = (float(s[k] or "nan") for k in STARS.split(","))
        moves = np.hypot(move[0] / move[2], move[1] / move[3])
        if not (moves > 6 or near > 5 or mag < 13):
            continue
        x = N / 2 - 0.5 - (ra - g.ra) * np.cos(np.radians(g.dec)) * 3600 / pixel
        y = N / 2 - 0.5 + (dec - g.dec) * 3600 / pixel
        if np.hypot(x - N / 2, y - N / 2) * pixel < 4:
            continue  # the galaxy's own bright middle, which Gaia takes for a star
        # How far a star's light is seen (seconds of arc), read off the pictures.
        plate = survey == "plates"
        reach = 1 + 2.9 * 1.27 ** (18 - mag) if plate else 2.6 + 1.6 * 1.35 ** (19.5 - mag)
        cv2.circle(mask, (round(x * 8), round(y * 8)), round(max(2.2, reach / pixel) * 8), 1, -1,
                   shift=3)  # fmt: skip
        if survey == "legacy" and mag < 13:
            # Charge that ran over along the rows of the chip, east to west.
            long, high = 35 * 1.5 ** (13 - mag) / pixel, max(2.0, 3 / pixel)
            start, end = (int(x - long), int(y - high)), (int(x + long), int(y + high))
            cv2.rectangle(mask, start, end, 1, -1)
    return mask > 0


def repaired(light: np.ndarray, mask: np.ndarray) -> np.ndarray:
    """Covered places are filled as heat would spread into them: evenly, from their edge inwards.

    Each covered pixel becomes the mean of its four neighbours, which is one set of equations."""
    hole = ndimage.binary_dilation(mask)
    ys, xs = np.nonzero(hole)
    count = len(ys)
    at = np.full(hole.shape, -1)
    at[ys, xs] = np.arange(count)
    neighbours, known = np.zeros(count), np.zeros((count, len(light)))
    links = []
    for down, right in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        y, x = ys + down, xs + right
        k = np.flatnonzero((y >= 0) & (y < hole.shape[0]) & (x >= 0) & (x < hole.shape[1]))
        neighbours[k] += 1
        other = at[y[k], x[k]]
        links.append(np.stack([k[other >= 0], other[other >= 0]]))
        edge_of = k[other < 0]
        known[edge_of] += light[:, y[edge_of], x[edge_of]].T
    row, column = np.hstack(links)
    each = np.arange(count)
    equations = sparse.csc_matrix(
        (np.r_[neighbours, -np.ones(len(row))], (np.r_[each, row], np.r_[each, column])),
        shape=(count, count),
    )
    out = light.copy()
    if count:
        out[:, ys, xs] = linalg.spsolve(equations, known).reshape(count, -1).T
    return out


def ellipse(
    flat: float, pa: float, n: int = N, wide: float = N / 2 / ROOM, least: float = 0.3
) -> np.ndarray:
    """How far each pixel lies from the middle along this ellipse, in half widths of the galaxy
    (``wide`` pixels) of a picture with the side ``n``."""
    y, x = np.mgrid[:n, :n] - (n - 1) / 2
    turn = np.radians(pa)
    along, across = -x * np.sin(turn) + y * np.cos(turn), x * np.cos(turn) + y * np.sin(turn)
    return np.hypot(along, across / max(flat, least)) / wide


def off_sky(light: np.ndarray, use: np.ndarray, tilted: bool) -> np.ndarray:
    """Takes off the sky, as seen in ``use``: one value, or for the plates a slanting plane."""
    if not tilted:
        return light - np.median(light[:, use], axis=1)[:, None, None]
    y, x = np.mgrid[-1 : 1 : N * 1j, -1 : 1 : N * 1j]
    terms = np.stack([np.ones_like(x), x, y])
    out = []
    for band in light:
        keep = use & (np.abs(band - np.median(band[use])) < 25)
        fit = np.linalg.lstsq(terms[:, keep].T, band[keep], rcond=None)[0]
        out.append(band - np.tensordot(fit, terms, 1))
    return np.stack(out)


def edge(light: np.ndarray, start: Galaxy) -> tuple[float, float]:
    """(short over long side, direction) of the outer parts, from regions of equal brightness.

    Several depths are taken and averaged, so no single arm or neighbour decides."""
    soft = cv2.GaussianBlur(light, (0, 0), 6)
    half, middle = N / 2 / ROOM, N // 2
    found = []
    most = soft[middle - 3 : middle + 3, middle - 3 : middle + 3].max()
    for level in most * 0.8 ** np.arange(3, 45):
        parts, _ = ndimage.label(soft > level)
        mine = parts[middle, middle]
        if mine == 0:
            continue
        y, x = np.nonzero(ndimage.binary_fill_holes(parts == mine))
        values, axes = np.linalg.eigh(np.cov(x, y))
        long = 2 * np.sqrt(values[1])
        if long > 1.05 * half:
            break
        if long > 0.55 * half:
            pa = np.arctan2(-axes[0, 1], axes[1, 1])
            found.append((np.sqrt(values[0] / values[1]), np.cos(2 * pa), np.sin(2 * pa)))
    if len(found) < 2:
        return start.flat, start.pa
    flat, cos, sin = np.mean(found, axis=0)
    return float(flat), float(np.degrees(np.arctan2(sin, cos)) / 2 % 180)


#: Red over green light: 1.5 is sunlight. What galaxies of each sort have, for the plates' colours.
USUAL = {1: 2.05, 2: 2.0, 3: 1.7, 4: 1.7, 5: 1.4}


def unburnt(light: np.ndarray) -> np.ndarray:
    """A chip that was full at the galaxy's very middle shows a dark or blue dot there. It gets
    the light of the ring round it."""
    y, x = np.mgrid[:N, :N] - (N - 1) / 2
    away = np.hypot(x, y)
    ring = np.median(light[:, (away > 9) & (away < 13)], axis=1)
    warmth = np.clip(light[1] / np.maximum(light[0], 1e-9) * ring[0] / max(ring[1], 1e-9), 0.1, 10)
    middle = away < 9
    dot = middle & ((light < ring[:, None, None]).any(axis=0) | (np.abs(np.log(warmth)) > 0.35))
    out = light.copy()
    # Only a spot at the very middle, not dust or a knot of young stars that lies near it.
    if dot[away < 3].any() and dot.sum() < 200:
        dot = ndimage.binary_dilation(dot)
        good = light[:, middle & ~dot]
        most = np.percentile(good, 90, axis=1) if good.size else ring
        out[:, dot] = np.maximum(ring, most)[:, None]
    return out


def coloured(light: np.ndarray, far: np.ndarray, white: float = 99.9) -> np.ndarray:
    """Green and red light to blue, green and red on the screen, 0 to 1. ``white`` is the share of
    the picture (percent) that is darker than full white."""
    green, red = (np.clip(cv2.GaussianBlur(x, (0, 0), 2), 1e-7, None) for x in light)
    ratio = np.clip(red / green, 0.7, 3.2)
    # Where there is hardly any light, a sky taken off slightly wrong decides the colour. There
    # it goes over to the galaxy's own.
    enough = 0.35 * np.percentile(red[far < 1], 60)
    sure = np.clip(np.minimum(red, green * 1.5) / enough, 0, 1)
    inner = (far < 0.7) & (sure >= 1)
    own = np.median(ratio[inner]) if inner.sum() > 50 else 1.5
    ratio = np.exp(np.log(own) * (1 - sure) + np.log(ratio) * sure)
    seen = np.clip(light[0] * ratio + light[1], 0, None) / 2
    usual, most = np.percentile(seen[far < 1], (93, white))
    # Faint arms and bright middles together: straight at first, then ever flatter.
    bright = np.arcsinh(12 * seen / usual) / np.arcsinh(12 * most / usual)
    warm = (ratio / 1.5) ** 0.75
    return np.dstack([bright / warm, bright, bright * warm])


def recoloured(light: np.ndarray, far: np.ndarray, kind: int) -> np.ndarray:
    """The plates' three colours, as warm or blue as galaxies of this sort are."""
    image = np.clip(light / 235, 0, None).transpose(1, 2, 0)
    blue, _, red = (np.median(image[(far < 0.6) & (image[..., 1] > 0.08)], axis=0)
                    if ((far < 0.6) & (image[..., 1] > 0.08)).any() else (1, 1, 1))  # fmt: skip
    shift = np.sqrt((USUAL.get(kind, 1.5) / 1.5) ** 1.5 / max(red / max(blue, 1e-3), 1e-3))
    image *= np.clip([1 / shift, 1, shift], 0.6, 1.6)
    # Faint ones came out dark on the plates. All get the same middle brightness, as far as the
    # grain of the film allows.
    image /= max(np.percentile(image[far < 1].max(axis=1), 99.5), 0.2)
    usual = np.percentile(image[..., 1][far < 0.7], 60)
    return np.clip(image, 0, 1) ** np.clip(np.log(0.35) / np.log(max(usual, 0.05)), 0.55, 1)


def hanging_together(light: np.ndarray, rim: np.ndarray) -> np.ndarray:
    """The light that hangs together with what is in the middle, down to the noise of the sky,
    which is measured in ``rim``."""
    soft = cv2.GaussianBlur(light, (0, 0), 5)
    noise = 1.48 * np.median(np.abs(soft[rim] - np.median(soft[rim])))
    parts, _ = ndimage.label(soft > OVER_NOISE * noise)
    middle = parts[N * 7 // 16 : N * 9 // 16, N * 7 // 16 : N * 9 // 16]
    mine = np.bincount(middle[middle > 0], minlength=1).argmax()
    if mine == 0:
        raise ValueError("there is no galaxy in the middle of this picture")
    return ndimage.binary_fill_holes(parts == mine)


def crashed(g: Galaxy, survey: str, light: np.ndarray, stars: list[dict[str, str]]) -> np.ndarray:
    """The picture of galaxies in a crash, 0 to 1, with south at the top like the others."""
    y, x = np.mgrid[:N, :N] - (N - 1) / 2
    away = np.hypot(x, y) / (N / 2)
    mask = in_front(g, stars, survey) | ndimage.binary_dilation((light == 0).all(axis=0))
    rim = (away > 0.9) & (away < 1.3) & ~mask
    clean = repaired(off_sky(light, rim, False), mask)
    mine = hanging_together(clean.sum(axis=0), rim)
    image = np.clip(coloured(unburnt(clean), np.where(mine, 0.5, 2.0)) - 0.03, 0, None)
    # Red dust in the middle: cut off at white, all of it would be one flat orange spot.
    image /= max(np.percentile(image[mine].max(axis=1), 99.9), 1e-6)
    image = (np.clip(image, 0, 1) ** g.lift) * 0.92
    soft = cv2.GaussianBlur(
        ndimage.binary_dilation(mine, iterations=6).astype(np.float32), (0, 0), 6
    )
    return (
        image * (np.clip(1.3 * soft - 0.15, 0, 1) * np.clip((0.98 - away) / 0.1, 0, 1))[..., None]
    )


def developed(g: Galaxy, survey: str, light: np.ndarray, stars: list[dict[str, str]]):
    """(picture with north up, short over long side, direction of the long side)."""
    if g.lift:
        return (crashed(g, survey, light, stars) * 255).round().astype(np.uint8)[::-1], 0.0, 0.0
    y, x = np.mgrid[:N, :N] - (N - 1) / 2
    away = np.hypot(x, y) / (N / 2)
    mask = in_front(g, stars, survey) | ndimage.binary_dilation((light == 0).all(axis=0))
    flat, pa = g.flat, g.pa
    for _ in range(2):
        far = ellipse(flat, pa)
        clean = off_sky(light, (far > 1.25) & (away < 1.3) & ~mask, survey == "plates")
        clean = repaired(clean, mask)
        if g.held:
            break
        flat, pa = edge(clean.sum(axis=0), g)
    far = ellipse(flat, pa)
    image = recoloured(clean, far, g.kind) if survey == "plates" else coloured(unburnt(clean), far)
    # Under white, so that the light of the model's own middle can be added.
    image = np.clip(image - 0.03, 0, None) / 0.97
    most = image.max(axis=2, keepdims=True)
    image = (image / np.maximum(most, 1)) ** 0.8 * 0.92
    fade = np.clip((1.45 - far) / 0.45, 0, 1) * np.clip((0.98 - away) / 0.12, 0, 1)
    image *= (fade * fade * (3 - 2 * fade))[..., None]
    return (image * 255).round().astype(np.uint8)[::-1], flat, pa


def listed(folder: Path, surveys: dict, made: list[tuple[list, np.ndarray]]) -> None:
    """Puts photographs that other steps made (their line of the list, and the picture) on the
    list and the small sheet, each in its old place if it was there before."""
    path = folder / "photos.json"
    legend = json.loads(path.read_text("utf-8"))
    legend["surveys"] |= surveys
    entries = legend["photos"]
    sheet = cv2.imread(str(folder / "photos.webp"))
    for entry, image in made:
        rows = [e[0] for e in entries]
        cell = rows.index(entry[0]) if entry[0] in rows else len(entries)
        entries[cell : cell + 1] = [entry]
        y, x = (SMALL * k for k in divmod(cell, 16))
        if y >= len(sheet):
            sheet = np.vstack([sheet, np.zeros_like(sheet[:SMALL])])
        small = cv2.resize(image, (SMALL, SMALL), interpolation=cv2.INTER_AREA)
        sheet[y : y + SMALL, x : x + SMALL] = small
    save(folder / "photos.webp", sheet, 92)
    write_list(path, legend)


def write_list(path: Path, legend: dict) -> None:
    text = json.dumps(legend, separators=(",", ":")).replace("],[", "],\n[")
    path.write_text(text + "\n", encoding="utf-8")


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--data", type=Path, default=Path("web/public/data"))
    p.add_argument("--cache", type=Path, required=True)
    p.add_argument("--only", help="names, with commas between them; the other photographs stay")
    a = p.parse_args(argv)
    folder = a.data / "space"
    rows = np.fromfile(folder / "galaxies.bin", "<u2").reshape(-1, 3)
    shapes = np.fromfile(folder / "shapes.bin", np.int8).reshape(-1, 5)
    faces = np.fromfile(folder / "faces.bin", FACE)
    named = json.loads((a.data / "deep/names.json").read_text("utf-8"))["galaxies"]
    names = {row: number("galaxies", name) for row, name in enumerate(named)}
    todo = chosen(rows, shapes, faces, names)
    if a.only:
        todo = [g for g in todo if g.name in a.only.split(",")]
    source, keep = Source(a.cache / "photos"), keeper(a.cache / "photos")
    into = folder / "photos"
    into.mkdir(exist_ok=True)

    def make(g: Galaxy) -> tuple[Galaxy, str, np.ndarray, float, float]:
        ask = field(g)
        stars = keep(f"stars_{slug(g.name)}", lambda: ask_stars(ask), ask)
        survey, light = raw(source, g)
        image, flat, pa = developed(g, survey, light, stars)
        side = N if 60 * g.half > BIG else N // 2
        image = cv2.resize(image, (side, side), interpolation=cv2.INTER_AREA)
        save(into / f"{g.row}.webp", image, 90)
        return g, survey, cv2.resize(image, (SMALL, SMALL), interpolation=cv2.INTER_AREA), flat, pa

    with ThreadPoolExecutor(3) as pool:
        made = list(pool.map(make, todo))
    rows_of = {name: row for row, name in names.items()}
    second = {rows_of[b]: rows_of[a] for a, b in FALLS_INTO.items()}
    entries = []
    for g, survey, _, flat, pa in made:
        if not g.held:
            shapes[g.row, :3] = np.round(space.disc_normal(g.ra, g.dec, pa, -np.log10(flat)) * 127)
            faces["flags"][g.row] = faces["flags"][g.row] & ~np.uint8(TILT_HERE) | TILT_PHOTO
        entries.append([g.row, round(g.half, 5), survey, round(max(flat, 0.0), 3), round(pa, 1)])
        if g.row in second:
            entries[-1].append(second[g.row])
            shapes[second[g.row], 3] = UNSEEN
    shapes.tofile(folder / "shapes.bin")
    faces.tofile(folder / "faces.bin")
    small = [m[2] for m in made]
    if a.only:
        listed(into, SURVEYS, list(zip(entries, small, strict=True)))
        return 0
    small += [np.zeros_like(small[0])] * (-len(small) % 16)
    sheet = np.vstack([np.hstack(small[k : k + 16]) for k in range(0, len(small), 16)])
    save(into / "photos.webp", sheet, 90)
    legend = {
        "format": "star-search-photos", "version": 1, "surveys": SURVEYS,
        "columns": ["row", "half width in degrees", "survey", "short over long side",
                    "long side, degrees from north towards east",
                    "row of a second galaxy that it shows, if any"],
        "photos": entries,
    }  # fmt: skip
    write_list(into / "photos.json", legend)
    count = {s: sum(e[2] == s for e in entries) for s in SURVEYS}
    print(f"{len(made)} photographs, {count}, {sum(not g.held for g, *_ in made)} tilts measured")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
