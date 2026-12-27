"""Photographs, 2,048 pixels wide, of the four galaxies that look widest: M31, M33 and the Clouds.

Study tier: SUPPORTING

Approach and trade-offs:
    These four are so wide that every modern survey saw them in pieces and took part of the
    galaxy off as if it were sky. Old photographic plates hold each of them whole, but burnt out
    in the middle, stepped where two plates meet, and with a darkness that is not in proportion to
    the light. So no single source will do, and each picture is made of two.

    Andromeda and Triangulum: the plates give the fine detail, and a small camera's survey of the
    whole northern sky (NSNS), which measures light in proportion, gives how bright each part is.
    What darkness on the plate stands for which light is read off by comparing the two.

    The Clouds of Magellan are near enough that Gaia measured their stars one by one: the picture
    is the sum of that starlight in blue and in red, so its colours are measured and it has no
    seams. Gaia saw no glowing gas. That comes from the red plates: whatever they show beyond the
    starlight. How strong and how pink it is drawn is our choice.

    Stars of the Milky Way are taken out by how they move, as Gaia measured it, and the places are
    filled from around. So are other clusters and galaxies in the picture that have a place of
    their own on our map. Both are repairs and no measurement.
"""

from __future__ import annotations

import argparse
import csv
import io
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import NamedTuple

import cv2
import numpy as np
from scipy import ndimage

from starsearch.data import gaiajobs
from starsearch.mapdata import space
from starsearch.mapdata.build import keeper
from starsearch.mapdata.ownphotos import coloured, ellipse, lies, listed, repaired
from starsearch.mapdata.pictures import HIPS, Source
from starsearch.mapdata.worldmaps import save

N = 2048


class Near(NamedTuple):
    name: str
    row: int  #: in the list of named galaxies
    ra: float
    dec: float
    half: float  #: half the width of the picture, degrees
    wide: float  #: half the width of the galaxy, degrees
    flat: float  #: short over long side, and below the direction of the long side (degrees from
    pa: float  #: north towards east), as our disc lies: the picture has to end where it ends
    moves: tuple[float, float]  #: its own motion, thousandths of a second of arc a year
    #: Red over green light in its middle and at its rim (1.5 is sunlight), from Sloan's pictures.
    warmth: tuple[float, float] = (1.5, 1.5)
    #: By eye, 1 for as measured: how strongly fine detail and colour show, and how much darker
    #: the faint outer light is than the usual curve makes it.
    strong: float = 1.0
    lifted: float = 1.0
    #: Others in the picture that have their own place on our map: ra, dec, reach in degrees.
    others: tuple[tuple[float, float, float], ...] = ()


NEAR = [
    Near("Messier 31", 486, 10.6847, 41.2688, 1.7, 1.55, 0.266, 37, (0.05, -0.03), (1.95, 1.35),
         1.5, 0.95, ((10.092, 41.685, 0.14), (10.6743, 40.8652, 0.085))),
    Near("Messier 33", 1182, 23.4621, 30.6602, 0.62, 0.55, 0.574, 31, (0.03, 0.02), (1.6, 1.3),
         1, 1.3),
    Near("Large Magellanic Cloud", 3395, 80.89, -69.76, 4.6, 4.4, 1, 0, (1.85, 0.3), lifted=1.6),
    Near("Small Magellanic Cloud", 584, 13.16, -72.8, 2.7, 2.6, 1, 0, (0.72, -1.23), lifted=1.5,
         others=((6.024, -72.081, 0.62), (15.809, -70.849, 0.22))),
]  # fmt: skip
#: Where the light comes from, for the card. Both sources of each pair ask that nobody earns money.
SURVEYS = {
    "wide": {
        "name": "Digitized Sky Survey 2 and Northern Sky Narrowband Survey",
        "credit": "Digitized Sky Survey: STScI/NASA; NSNS DR0.2; put together by Star Search",
        "licence": "CC BY-NC-SA 4.0",
        "link": "https://archive.stsci.edu/dss/copyright.html",
    },
    "starlight": {
        "name": "The stars of Gaia's third release, and the gas of the Digitized Sky Survey 2",
        "credit": "ESA/Gaia/DPAC; Digitized Sky Survey: STScI/NASA; put together by Star Search",
        "licence": "CC BY-NC-SA 4.0",
        "link": "https://www.cosmos.esa.int/web/gaia-users/license",
    },
}
#: The faintest star of the Milky Way that is taken out.
FAINTEST = 17.5
#: Gaia's numbers of stars run patch by patch over the sky (HEALPix, 32 patches along a side). One
#: question for a whole picture would run out of the archive's time.
PATCHES = 32
#: Red over blue light of the Sun as Gaia counts it, from BP - RP = 0.82 and its zero points.
SUN_GAIA = 1.235


def patches(g: Near) -> list[int]:
    from astropy import units
    from astropy_healpix import HEALPix

    sky = HEALPix(nside=PATCHES, order="nested")
    middle, reach = (g.ra * units.deg, g.dec * units.deg), g.half * 1.42 * units.deg
    return sorted(int(k) for k in sky.cone_search_lonlat(*middle, radius=reach))


def foreground(g: Near, patch: int) -> str:
    """The question for stars in this patch that are near, or do not move with the galaxy.

    With room for how a galaxy turns and for the errors: in the crowded middle of the Large Cloud
    these are larger than Gaia says, and half of the bar would go as strangers."""
    east, north = g.moves
    size = 2**59 // (PATCHES * PATCHES)
    return (
        "SELECT ra, dec, phot_g_mean_mag FROM gaiadr3.gaia_source WHERE "
        f"source_id BETWEEN {patch * size} AND {(patch + 1) * size - 1} "
        f"AND phot_g_mean_mag < {FAINTEST} AND (parallax > 7 * parallax_error OR "
        f"POWER(pmra - {east}, 2) / (2 + 49 * POWER(pmra_error, 2)) + "
        f"POWER(pmdec - {north}, 2) / (2 + 49 * POWER(pmdec_error, 2)) > 1)"
    )


def numbers(text: bytes) -> np.ndarray:
    """ra, dec, brightness of each star."""
    rows = csv.reader(io.StringIO(text.decode("ascii")))
    next(rows)
    return np.array([[float(x) for x in r] for r in rows], np.float64).reshape(-1, 3)


def seen_at(g: Near, ra: np.ndarray, dec: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Where on the picture (pixels, north at the bottom) these places lie: the flat projection
    that the sky maps use, since on 9 degrees a simpler rule would be off by many pixels."""
    a, d, d0 = np.radians(np.asarray(ra) - g.ra), np.radians(dec), np.radians(g.dec)
    depth = np.sin(d0) * np.sin(d) + np.cos(d0) * np.cos(d) * np.cos(a)
    x = np.cos(d) * np.sin(a) / depth
    y = (np.cos(d0) * np.sin(d) - np.sin(d0) * np.cos(d) * np.cos(a)) / depth
    scale = N / 2 / np.tan(np.radians(g.half))
    return (N - 1) / 2 - x * scale, (N - 1) / 2 + y * scale


def covered(g: Near, stars: np.ndarray, reach: np.ndarray) -> np.ndarray:
    """Where stars that shine ``reach`` seconds of arc wide lie, and the others of the list."""
    mask = np.zeros((N, N), np.uint8)
    pixel = 2 * g.half * 3600 / N
    x, y = seen_at(g, stars[:, 0], stars[:, 1])
    for cx, cy, r in zip(x, y, np.maximum(1.0, reach / pixel), strict=True):
        if -r < cx < N + r and -r < cy < N + r:
            cv2.circle(mask, (round(cx * 8), round(cy * 8)), round(r * 8), 1, -1, shift=3)
    for ra, dec, wide in g.others:
        cx, cy = seen_at(g, np.array([ra]), np.array([dec]))
        cv2.circle(mask, (round(cx[0]), round(cy[0])), round(wide * 3600 / pixel), 1, -1)
    return mask > 0


def soft(light: np.ndarray, sigma: float, use: np.ndarray | None = None) -> np.ndarray:
    """Blurred; with ``use``, out of those places alone."""
    if use is None:
        return cv2.GaussianBlur(light, (0, 0), sigma)
    weight = use.astype(np.float32)
    top = cv2.GaussianBlur(light * weight, (0, 0), sigma)
    return top / np.maximum(cv2.GaussianBlur(weight, (0, 0), sigma), 1e-6)


def step(x: np.ndarray, start: float, end: float) -> np.ndarray:
    t = np.clip((x - start) / (end - start), 0, 1)
    return t * t * (3 - 2 * t)


def to_light(plate: np.ndarray, light: np.ndarray, use: np.ndarray, sigma: float) -> np.ndarray:
    """The plate's darkness as light: for each darkness, the middle value of the true light there.

    Both are blurred alike first, since the two cameras are not equally sharp."""
    a, b = soft(plate, sigma, use)[::2, ::2], soft(light, sigma, use)[::2, ::2]
    a, b = a[use[::2, ::2]], b[use[::2, ::2]]
    edges = np.quantile(a, np.r_[np.linspace(0.02, 0.98, 60), np.linspace(0.981, 0.9998, 40)])
    part = np.digitize(a, edges)
    points = [(np.median(a[part == k]), np.median(b[part == k])) for k in range(1, len(edges))
              if (part == k).sum() > 20]  # fmt: skip
    x, y = np.array(points).T
    y = np.maximum.accumulate(y)
    slope = (y[-1] - y[-6]) / (x[-1] - x[-6])
    return np.interp(plate, x, y).astype(np.float32) + slope * np.clip(plate - x[-1], 0, None)


def sky(g: Near, survey: str, source: Source) -> np.ndarray:
    from astropy.io import fits

    ask = {"hips": survey, "width": N, "height": N, "fov": 2 * g.half, "projection": "TAN",
           "coordsys": "icrs", "ra": g.ra, "dec": g.dec, "format": "fits"}  # fmt: skip
    name = f"near_{g.row}_{survey.replace('/', '_')}.fits"
    with fits.open(source.file(name, HIPS + urllib.parse.urlencode(ask))) as hdus:
        return np.nan_to_num(np.asarray(hdus[0].data, np.float32))


def darkened(image: np.ndarray, how: float) -> np.ndarray:
    """1 leaves it as it is; more makes faint places darker, with their colour kept."""
    return image * np.clip(image.max(axis=2, keepdims=True), 1e-3, 1) ** (how - 1)


def spiral(g: Near, source: Source, stars: np.ndarray) -> np.ndarray:
    """Andromeda or Triangulum, 0 to 1: blue, green, red; north at the bottom."""
    pixel = 2 * g.half * 3600 / N
    # Fainter ones fill less than a pixel, and to cover them all would cover the galaxy.
    stars = stars[1 + 2.9 * 1.27 ** (18 - stars[:, 2]) > 0.9 * pixel]
    away = 1.27 ** (18 - stars[:, 2])
    blue, red = (sky(g, f"CDS/P/DSS2/{c}", source) for c in ("blue", "red"))
    broad = sky(g, "simg.de/P/NSNS/DR0_2/vc", source)
    on_plate, on_broad = covered(g, stars, 1 + 2.9 * away), covered(g, stars, 9 + 5 * away)
    far = ellipse(g.flat, g.pa, N, N / 2 * g.wide / g.half, 0.1)
    y, x = np.mgrid[-1 : 1 : N * 1j, -1 : 1 : N * 1j]
    outside = (far > 1.15) & ~on_broad
    terms = np.stack([np.ones_like(x), x, y]).astype(np.float32)
    fit = np.linalg.lstsq(terms[:, outside][:, ::7].T, broad[outside][::7], rcond=None)[0]
    broad = repaired((broad - np.tensordot(fit, terms, 1))[None], on_broad)[0].astype(np.float32)
    good = ~(on_plate | on_broad)
    plates = [repaired(p[None], on_plate)[0].astype(np.float32) for p in (blue, red)]
    burnt = step(np.maximum(*[soft(p, 2) for p in plates]), 17000, 21000)
    blue, red = (np.clip(to_light(p, broad, good, 14 / pixel), 0, None) for p in plates)
    # How much brighter or darker each spot is than its surroundings, from the plates; how bright
    # the surroundings are, from the survey. Where there is little light the grain of the film
    # would show, so there the detail fades.
    around = 90 / pixel
    both = (blue + red) / 2
    faint = np.percentile(broad[far < 1], 12)
    level = np.clip(soft(broad, around), 0, None)
    detail = both / np.maximum(soft(both, around), 1e-3 * faint)
    trust = level / (level + faint)
    fine = level * np.exp(g.strong * trust * np.log(np.clip(detail, 0.15, 12)))
    light = fine * (1 - burnt) + np.clip(broad, 0, None) * burnt
    # Colour: how red a spot is against others as bright, on the galaxy's own course from a
    # warm middle to a bluer rim.
    course = g.warmth[1] + (g.warmth[0] - g.warmth[1]) * np.exp(-3.2 * far)
    lean = (soft(red, 1.5) + 0.3 * faint) / (soft(blue, 1.5) + 0.3 * faint)
    # The film of one plate is a little redder at one end than at the other.
    lean /= np.maximum(soft(lean, 1500 / pixel, (far < 1.2) & good), 0.1)
    ratio = course * np.clip(lean, 0.5, 2) ** (g.strong**0.4 * trust * (1 - burnt))
    image = coloured(
        np.stack([2 * light / (1 + ratio), 2 * light * ratio / (1 + ratio)]), far, 99.995
    )
    image = darkened(image, g.lifted)
    return image * step(far, 1.05, 0.5)[..., None]


def without(g: Near, light: np.ndarray) -> np.ndarray:
    """In place of the others in the picture comes the sky beside them, as far from the middle.
    An even filling would lie among thousands of single stars like a coin."""
    out = light.copy()
    for ra, dec, wide in g.others:
        cx, cy = (float(v[0]) - (N - 1) / 2 for v in seen_at(g, np.array([ra]), np.array([dec])))
        r = wide / g.half * N / 2
        angle = 2.3 * r / np.hypot(cx, cy)
        turn = np.array([[np.cos(angle), -np.sin(angle)], [np.sin(angle), np.cos(angle)]])
        middle = np.full(2, (N - 1) / 2)
        move = np.c_[turn, middle - turn @ middle].astype(np.float64)
        beside = cv2.warpAffine(light, move, (N, N), flags=cv2.INTER_NEAREST | cv2.WARP_INVERSE_MAP)
        y, x = np.mgrid[:N, :N] - (N - 1) / 2
        share = step(np.hypot(x - cx, y - cy).astype(np.float32), r, 0.8 * r)
        out = out * (1 - share) + beside * share
    return out


def cloud(g: Near, source: Source, stars: np.ndarray) -> np.ndarray:
    """One of the Clouds of Magellan, like ``spiral``."""
    pixel = 2 * g.half * 3600 / N
    bright = 18 - stars[:, 2]
    alone = g._replace(others=())
    hidden = covered(alone, stars, np.where(bright > 5, 2.4, 1.5) * pixel)
    light = []
    for band in ("Bp", "Rp"):
        x = sky(g, f"CDS/P/DM/flux-{band}/I/355/gaiadr3", source)
        # One star of the Cloud can outshine all others in its pixel a thousand times.
        x = np.minimum(x, np.percentile(x[~hidden], 99.97))
        near, wide = soft(x, 3, ~hidden), soft(x, 40, ~hidden)
        some = soft((~hidden).astype(np.float32), 3)
        light.append(without(g, np.where(hidden, np.where(some > 0.05, near, wide), x)))
    y, x = np.mgrid[:N, :N] - (N - 1) / 2
    away = (np.hypot(x, y) / (N / 2)).astype(np.float32)
    light = [soft(b - np.median(soft(b, 12)[(away > 0.97) & (away < 1.2)]), 0.7) for b in light]
    blue, red = (np.clip(b, 0, None) for b in light)
    ratio = 1.5 * np.clip((red + 1) / (blue + 1) / SUN_GAIA, 0.3, 3) ** 0.65
    total = blue + red
    image = coloured(np.stack([total / (1 + ratio), total * ratio / (1 + ratio)]), away)
    image = darkened(image, g.lifted)
    # The glow of gas: where the red plate is darker than it is elsewhere behind as much
    # starlight. Bright stars have wide halos on the film, which are no gas.
    shine = covered(g, stars, 1 + 4 * 1.27**bright)
    plate = cv2.medianBlur(sky(g, "CDS/P/DSS2/red", source), 5)
    there = np.log(soft(total, 8) + 1)
    level = np.clip(np.digitize(there, np.quantile(there, np.linspace(0, 1, 60))), 1, 59)
    usual = ndimage.median(plate[~shine], level[~shine], np.arange(1, 60))
    more = plate - soft(usual[level - 1].astype(np.float32), 4)
    # The film grows darker more slowly the more light falls on it, much as our eyes do.
    glow = np.clip((more - 500) / 9000, 0, 1) * step(away, 0.95, 0.8)
    glow = np.where(covered(g, stars[:0], bright[:0]), 0, repaired(glow[None], shine)[0])
    image = 1 - (1 - np.clip(image, 0, 1)) * (1 - np.clip(glow[..., None] * (0.55, 0.42, 1), 0, 1))
    return image * step(away, 0.98, 0.4)[..., None]


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--data", type=Path, default=Path("web/public/data"))
    p.add_argument("--cache", type=Path, required=True)
    p.add_argument("--only", help="names, with commas between them")
    a = p.parse_args(argv)
    folder, into = a.data / "space", a.data / "space/photos"
    source, keep = Source(a.cache / "photos"), keeper(a.cache / "photos")

    # On the list stands how our disc lies, since the photograph is laid on that.
    rows = np.fromfile(folder / "galaxies.bin", "<u2").reshape(-1, 3)
    away = space.direction(*space.decode(rows)[:2])
    axes = np.fromfile(folder / "shapes.bin", np.int8).reshape(-1, 5)[:, :3]
    made = []

    def in_patch(g: Near, patch: int) -> bytes:
        adql = foreground(g, patch)
        return keep(f"front_{g.row}_{patch}", lambda: gaiajobs.ask(adql, pause_s=3), adql)

    for g in NEAR:
        if a.only and g.name not in a.only.split(","):
            continue
        with ThreadPoolExecutor(4) as pool:
            parts = list(pool.map(lambda k, g=g: in_patch(g, k), patches(g)))
        stars = np.vstack([numbers(part) for part in parts])
        image = (cloud if "Cloud" in g.name else spiral)(g, source, stars)
        most = image.max(axis=2, keepdims=True)
        image = np.clip(image / np.maximum(most, 1), 0, 1) ** 0.8 * 0.92
        picture = (image * 255).round().astype(np.uint8)[::-1]
        size = save(into / f"{g.row}.webp", picture, 82)
        survey = "starlight" if "Cloud" in g.name else "wide"
        flat, pa = lies(axes[g.row].astype(float), away[g.row])
        made.append(([g.row, g.half, survey, round(flat, 3), round(pa, 1)], picture))
        print(f"{g.name}: {len(stars)} stars in front, {size // 1000} kB")
    listed(into, SURVEYS, made)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
