"""Measured size, tilt and kind of galaxies, from HyperLEDA.

Study tier: SUPPORTING

Approach and trade-offs:
    Most galaxies on the map come from surveys that say where they are, not what they look
    like. HyperLEDA lists the width, the flatness and the direction of the long side for nearly
    a million galaxies, but not how far they are. Matched by their place on the sky, the two
    give the true width in light years and the way a disc is turned.

    A match has to be within 20 seconds of arc, about the step in which our file stores places.
    HyperLEDA has some 23 galaxies to a square degree, so a wrong one lies that close to about
    one point in 500. A width that no galaxy has is a sign of that, and such a pair is dropped.
    Where the long side has no direction we know how flat a galaxy looks and not which way, so
    it is left out, unless it looks round. A point may have no match: then nothing is said.

    ``matched`` serves the galaxies in cubes too (``galaxytiles.py``). Run by itself, this fills
    gaps among the named ones (``shapes.bin``): ``space.py`` asks only for the larger ones.
"""

from __future__ import annotations

import argparse
from collections.abc import Callable
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

from starsearch.data import vizier
from starsearch.data.http import fetch
from starsearch.mapdata import space
from starsearch.mapdata.build import keeper

NEAR_ARCSEC = 20.0
#: Half the width of the widest galaxies known is about 300,000 light years; few pass this.
WIDEST_LY = 250_000.0
#: The log of long over short side below which the direction of the long side hardly matters.
ROUND = 0.06
COLUMNS = "PGC,_GLON,_GLAT,RAJ2000,DEJ2000,MType,logD25,logR25,PA"
#: Whose shape: the row in the list asked about, and the galaxy's number in HyperLEDA.
WHO = np.dtype([("row", "<u4"), ("pgc", "<u4")])


def degrees(text: str, hours: bool) -> float:
    """From "13 29 52.7" or "-47 11 43"."""
    parts = [abs(float(x)) for x in text.split()]
    value = sum(x / 60**i for i, x in enumerate(parts)) * (15 if hours else 1)
    return -value if text.lstrip().startswith("-") else value


def matched(points: np.ndarray, leda: list[dict[str, str]]) -> tuple[np.ndarray, np.ndarray]:
    """(row and PGC number, five bytes as in ``shapes.bin``), in the order of ``points``."""
    leda = [
        r for r in leda if r["logD25"] and r["logR25"] and (r["PA"] or float(r["logR25"]) < ROUND)
    ]
    place = np.array([[float(r["_Glon"]), float(r["_Glat"])] for r in leda])
    lon, lat, ly = space.decode(points)
    sky = cKDTree(space.direction(place[:, 0], place[:, 1]))
    apart, which = sky.query(space.direction(lon, lat))
    who, shape = [], []
    # Two of our points can lie on one galaxy. The closer one gets it.
    taken: dict[int, int] = {}
    for row in np.flatnonzero(np.degrees(apart) * 3600 < NEAR_ARCSEC):
        other = taken.get(which[row])
        if other is None or apart[row] < apart[other]:
            taken[which[row]] = row
    for i, row in sorted(taken.items(), key=lambda pair: pair[1]):
        r = leda[i]
        radius = ly[row] * np.radians(10 ** float(r["logD25"]) * 0.1 / 60) / 2
        if radius > WIDEST_LY:
            continue
        ra, dec = degrees(r["RAJ2000"], True), degrees(r["DEJ2000"], False)
        axis = space.disc_normal(ra, dec, float(r["PA"] or 0), float(r["logR25"]))
        size = int(np.clip(round(20 * np.log10(max(radius, 100.0) / 100.0)), 1, 127))
        kind = space.kind_of(r["MType"])
        stage = space.stage_of(r["MType"], "") if kind in (3, 4) else 0
        who.append((row, int(r["PGC"])))
        shape.append((*np.round(axis * 127), size, 10 * kind + stage))
    return np.array(who, WHO), np.array(shape, np.int8).reshape(-1, 5)


def ask_leda(ask: dict[str, str]) -> list[dict[str, str]]:
    def get(url: str) -> bytes:
        return fetch(url, timeout=600, retries=1, max_bytes=200_000_000)[1]

    leda = vizier.query(ask, get)[0]
    if len(leda) < 900_000:
        raise ValueError(f"HyperLEDA came with {len(leda):,} galaxies, not some 940,000")
    return leda


def hyperleda(keep: Callable) -> list[dict[str, str]]:
    """All of HyperLEDA's galaxies that have a width."""
    ask = {"-source": "VII/237/pgc", "-out": COLUMNS, "-out.max": "unlimited", "logD25": ">-9"}
    return keep("leda_all", lambda: ask_leda(ask), ask)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--space", type=Path, default=Path("web/public/data/space"))
    p.add_argument("--cache", type=Path, required=True)
    a = p.parse_args(argv)
    leda = hyperleda(keeper(a.cache))
    named = np.fromfile(a.space / "galaxies.bin", "<u2").reshape(-1, 3)
    # Those that space.py found no width for: it asks only for those over 21 seconds of arc.
    have = np.fromfile(a.space / "shapes.bin", np.int8).reshape(-1, 5)
    gaps = np.flatnonzero(have[:, 3] == 0)
    filled, found = matched(named[gaps], leda)
    have[gaps[filled["row"]]] = found
    have.tofile(a.space / "shapes.bin")
    print(f"{len(found):,} named galaxies got a shape; {(have[:, 3] > 0).sum():,} have one now")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
