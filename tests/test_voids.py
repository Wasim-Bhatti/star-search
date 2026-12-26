"""Voids: the numbers typed by hand, and the file that ships.

Study tier: SUPPORTING

Approach and trade-offs:
    The best test of a void is whether it is empty. The build compares each with the galaxies
    on our map; here we check that this comparison can tell a hole from a crowd, that old
    distances were brought to the map's scale, and that what ships kept to the rule.
"""

import json
from pathlib import Path

import numpy as np
import pytest

from starsearch.mapdata import space, voids

SPACE = Path(__file__).parent.parent / "web/public/data/space"
SHIPPED = json.loads((SPACE / "voids.json").read_text("utf-8"))["voids"]
BY_NAME = {v["name"]: v for v in SHIPPED}


def test_a_hole_is_told_from_a_crowd():
    rng = np.random.default_rng(5)
    middle = space.direction(40, 30) * 5e8
    at = middle + rng.uniform(-2.5e8, 2.5e8, (60_000, 3))
    away = np.linalg.norm(at - middle, axis=1)
    at = at[(away > 1e8) | (rng.random(len(at)) < 0.1)]
    ly = np.linalg.norm(at, axis=1)
    rows = space.encode(
        np.degrees(np.arctan2(at[:, 1], at[:, 0])), np.degrees(np.arcsin(at[:, 2] / ly)), ly
    )
    hole = {"l": 40, "b": 30, "ly": 5e8, "radius_ly": 1e8}
    nowhere = {"l": 220, "b": -30, "ly": 5e8, "radius_ly": 1e8}
    share = voids.emptiness([hole, nowhere], rows)
    assert share[0] == pytest.approx(0.1, abs=0.05)
    assert np.isnan(share[1])


def test_the_bootes_void_is_on_the_maps_scale():
    """Galaxies seen in it have redshifts around 0.052, which is 740 million light years here."""
    v = BY_NAME["Boötes Void"]
    assert v["ly"] == pytest.approx(738e6, rel=0.01)
    # The same paper calls it 3,000 km/s from middle to rim: 145 million light years.
    assert v["radius_ly"] == pytest.approx(3000 / voids.MAP_H0 * voids.LY_PER_MPC, rel=0.05)


def test_the_local_void_begins_next_door():
    v = BY_NAME["Local Void"]
    assert 0 < v["ly"] - v["radius_ly"] < 12e6


def test_what_ships_is_emptier_than_its_surroundings():
    share = [v["crowd"] for v in SHIPPED if "crowd" in v]
    assert len(share) > 700 and max(share) <= voids.EMPTY_ENOUGH
    assert np.median(share) < 0.25
    assert "Hercules Void" not in BY_NAME


def test_every_void_has_a_source_and_a_name_of_its_own():
    assert len(BY_NAME) == len(SHIPPED)
    assert all(v["source"] and v["ly"] > 0 and v["radius_ly"] > 0 for v in SHIPPED)
