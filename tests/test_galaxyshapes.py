"""Shapes for galaxies that were only a point: the matching, and the two files that ship.

Study tier: SUPPORTING

Approach and trade-offs:
    A made-up sky of a few galaxies has every case that must be left out. The shipped files are
    checked against what is known of galaxies in general: how wide they are, and that discs are
    turned every which way, so that as many look flat as should.
"""

from pathlib import Path

import numpy as np
import pytest

from starsearch.mapdata import galaxyshapes, space

SPACE = Path(__file__).parent.parent / "web/public/data/space"
WHO = np.fromfile(SPACE / "cosmos-who.bin", galaxyshapes.WHO)
SHAPES = np.fromfile(SPACE / "cosmos-shapes.bin", np.int8).reshape(-1, 5)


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


def test_no_galaxy_stands_in_two_places():
    """A galaxy that we have by name must not get a second body at the point of the deep map."""
    named, cosmos = (
        np.fromfile(SPACE / f, "<u2").reshape(-1, 3) for f in ("galaxies.bin", "cosmos.bin")
    )
    assert galaxyshapes.not_named(cosmos[WHO["row"]], named).all()
    assert not galaxyshapes.not_named(named[:5], named).any()


def test_what_ships_fits_together():
    points = (SPACE / "cosmos.bin").stat().st_size // 6
    assert len(WHO) == len(SHAPES) > 75_000
    assert WHO["row"].max() < points and (np.diff(WHO["row"].astype(int)) > 0).all()
    numbers = WHO["pgc"][WHO["pgc"] > 0]  # 0: a galaxy of the Siena atlas without such a number
    assert len(np.unique(numbers)) == len(numbers) > 0.99 * len(WHO)


def test_what_ships_looks_like_galaxies():
    radius = 100 * 10 ** (SHAPES[:, 3] / 20)
    assert 30_000 < np.median(radius) < 60_000 and radius.max() < 260_000
    length = np.linalg.norm(SHAPES[:, :3].astype(float), axis=1) / 127
    assert np.abs(length - 1).max() < 0.02
    # Discs point every way: the middle of the axes of all of them is near nothing.
    from_us = space.decode(np.fromfile(SPACE / "cosmos.bin", "<u2").reshape(-1, 3)[WHO["row"]])
    tilt = np.abs(np.sum(SHAPES[:, :3] / 127 * space.direction(*from_us[:2]), axis=1))
    assert 0.5 < np.median(tilt) < 0.8
