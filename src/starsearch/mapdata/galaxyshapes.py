"""Measured size, tilt and kind for galaxies that were only a point on our map.

Study tier: SUPPORTING

Approach and trade-offs:
    Half a million galaxies on the map (``cosmos.bin``) come from surveys that say where they
    are, not what they look like. HyperLEDA lists the width, the flatness and the direction of
    the long side for nearly a million galaxies, but not how far they are. Matched by their
    place on the sky, the two give the true width in light years and the way a disc is turned.

    A match has to be within 20 seconds of arc, about the step in which our file stores places.
    HyperLEDA has some 23 galaxies to a square degree, so a wrong one lies that close to about
    one point in 500. A width that no galaxy has is a sign of that, and such a pair is dropped.
    Where the long side has no direction we know how flat a galaxy looks and not which way, so
    it is left out, unless it looks round. A point may have no match: then nothing is said.
"""

from __future__ import annotations

import argparse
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
#: Whose shape: the row in ``cosmos.bin``, and the galaxy's number in HyperLEDA.
WHO = np.dtype([("row", "<u4"), ("pgc", "<u4")])


def degrees(text: str, hours: bool) -> float:
    """From "13 29 52.7" or "-47 11 43"."""
    parts = [abs(float(x)) for x in text.split()]
    value = sum(x / 60**i for i, x in enumerate(parts)) * (15 if hours else 1)
    return -value if text.lstrip().startswith("-") else value


def matched(cosmos: np.ndarray, leda: list[dict[str, str]]) -> tuple[np.ndarray, np.ndarray]:
    """(row and PGC number, five bytes as in ``shapes.bin``), in the order of ``cosmos``."""
    leda = [
        r for r in leda if r["logD25"] and r["logR25"] and (r["PA"] or float(r["logR25"]) < ROUND)
    ]
    place = np.array([[float(r["_Glon"]), float(r["_Glat"])] for r in leda])
    lon, lat, ly = space.decode(cosmos)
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


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--space", type=Path, default=Path("web/public/data/space"))
    p.add_argument("--cache", type=Path, required=True)
    a = p.parse_args(argv)
    ask = {"-source": "VII/237/pgc", "-out": COLUMNS, "-out.max": "unlimited", "logD25": ">-9"}

    def get(url: str) -> bytes:
        return fetch(url, timeout=600, retries=1, max_bytes=200_000_000)[1]

    leda = keeper(a.cache)("leda_all", lambda: vizier.query(ask, get)[0], ask)
    if len(leda) < 900_000:
        raise ValueError(f"HyperLEDA came with {len(leda):,} galaxies, not some 940,000")
    who, shape = matched(np.fromfile(a.space / "cosmos.bin", "<u2").reshape(-1, 3), leda)
    who.tofile(a.space / "cosmos-who.bin")
    shape.tofile(a.space / "cosmos-shapes.bin")
    kinds = np.bincount(shape[:, 4] // 10, minlength=6)
    print(f"{len(who):,} shapes, {(who.nbytes + shape.nbytes) // 1024} kB; kinds {kinds.tolist()}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
