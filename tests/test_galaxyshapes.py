"""Shapes of galaxies: the matching, and the file that ships.

Study tier: SUPPORTING

Approach and trade-offs:
    A made-up sky of a few galaxies has every case that must be left out. The shipped file is
    checked against what is known of galaxies in general: how wide they are, and that discs are
    turned every which way, so that as many look flat as should.
"""

from pathlib import Path

import numpy as np
import pytest

from starsearch.mapdata import galaxyshapes, space

SPACE = Path(__file__).parent.parent / "web/public/data/space"


def listed(pgc, lon, lat, **more):
    return {
        "PGC": str(pgc), "_Glon": str(lon), "_Glat": str(lat), "RAJ2000": "13 29 52.7",
        "DEJ2000": "-47 11 43", "MType": "SBc", "logD25": "1.00", "logR25": "0.30", "PA": "45",
    } | more  # fmt: skip


def test_only_a_sure_match_gets_a_shape():
    at = [(10, 20), (30, 40), (50, 60), (70, -20), (90, -40)]
    rows = space.encode(*np.array(at, float).T, np.full(5, 3e8))
    lon, lat, _ = space.decode(rows)
    leda = [
        listed(1, lon[0], lat[0]),
        listed(2, lon[1], lat[1] + 30 / 3600),  # too far off
        listed(3, lon[2], lat[2], PA=""),  # flat, and nobody says which way
        listed(4, lon[3], lat[3], PA="", logR25="0.02"),  # as good as round
        listed(5, lon[4], lat[4], logD25="2.5"),  # 2.7 million light years wide
    ]
    who, shape = galaxyshapes.matched(rows, leda)
    assert who["pgc"].tolist() == [1, 4] and who["row"].tolist() == [0, 3]
    # One minute of arc at 300 million light years is 87,000 light years: a radius of 43,600.
    assert 100 * 10 ** (shape[0, 3] / 20) == pytest.approx(43_600, rel=0.07)
    assert shape[0, 4] == 45  # a barred spiral of kind c


def test_two_points_on_one_galaxy_give_it_to_the_closer():
    rows = space.encode([10.0, 10.0], [20.0, 20.004], [3e8, 3e8])
    lon, lat, _ = space.decode(rows)
    who, _ = galaxyshapes.matched(rows, [listed(1, lon[1], lat[1])])
    assert who["row"].tolist() == [1]


def test_the_places_of_hyperleda_are_read():
    assert galaxyshapes.degrees("13 29 52.7", True) == pytest.approx(202.4696, abs=1e-3)
    assert galaxyshapes.degrees("-00 30 00", False) == -0.5


def test_what_ships_looks_like_galaxies():
    shapes = np.fromfile(SPACE / "shapes.bin", np.int8).reshape(-1, 5)
    points = np.fromfile(SPACE / "galaxies.bin", "<u2").reshape(-1, 3)
    assert len(shapes) == len(points)
    have = shapes[:, 3] > 0
    assert have.sum() > 45_000
    radius = 100 * 10 ** (shapes[have, 3] / 20)
    # One galaxy with a name, PGC 1162170, is wider than we take from the lists by ourselves.
    assert 25_000 < np.median(radius) < 60_000 and (radius > 260_000).sum() == 1
    axis = shapes[have, :3].astype(float) / 127
    assert np.abs(np.linalg.norm(axis, axis=1) - 1).max() < 0.02
    # Discs point every way, so as many are seen from the side as there should be.
    tilt = np.abs(np.sum(axis * space.direction(*space.decode(points[have])[:2]), axis=1))
    assert 0.5 < np.median(tilt) < 0.8
