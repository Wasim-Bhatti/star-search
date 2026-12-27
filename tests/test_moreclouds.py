"""The famous clouds that no list of ours has: their rule, their place, and that links keep.

Study tier: SUPPORTING

Approach and trade-offs:
    The table is written by hand, so a slip in a number is the likely fault. Places are held to the
    pictures the clouds wear, whose pages say where they point: two sources that a slip in one of
    them would set apart. Real widths are held to what such a thing can be.
"""

import json
import math
from pathlib import Path

import numpy as np
import pytest

from starsearch.mapdata import moreclouds, nebulae, space

DATA = Path(__file__).parent.parent / "web/public/data/space"
SHIPPED = json.loads((DATA / "nebulae.json").read_text("utf-8"))
LIST = SHIPPED["list"]
PHOTOS = {p[0]: p for p in json.loads((DATA / "nebulae/photos.json").read_text("utf-8"))["photos"]}
OURS = LIST[-len(moreclouds.SIGHTS) :]


def test_they_stand_at_the_end_since_links_count_rows():
    assert [x["name"] for x in OURS] == [s.name for s in moreclouds.SIGHTS]


@pytest.mark.parametrize("x", OURS, ids=lambda x: x["name"])
def test_each_stands_where_its_picture_points(x):
    _, ra, dec, half, *_ = PHOTOS[x["name"]]
    way = space.direction(x["l"], x["b"]) @ space.ICRS_TO_GALACTIC
    a, d = math.radians(ra), math.radians(dec)
    picture = np.array([math.cos(d) * math.cos(a), math.cos(d) * math.sin(a), math.sin(d)])
    off = math.degrees(math.acos(min(1.0, float(way @ picture)))) * 60
    assert off < 0.4 * half


@pytest.mark.parametrize("x", OURS, ids=lambda x: x["name"])
def test_each_is_as_wide_as_such_a_thing_can_be(x):
    wide = x["ly"] * math.radians(x["long"] / 60)
    least, most = {"planetary": (0.1, 6), "shed": (0.3, 10), "birth": (0.02, 1)}.get(
        x["kind"], (0.1, 40)
    )
    assert least < wide < most


def test_the_pillars_stand_in_their_own_nebula():
    by = {x["name"]: x for x in LIST}
    pillars, eagle = by["Pillars of Creation"], by["Eagle Nebula"]
    assert pillars["ly"] == eagle["ly"]
    assert math.hypot(pillars["l"] - eagle["l"], pillars["b"] - eagle["b"]) * 60 < eagle["long"] / 2


def test_an_unsure_distance_gets_no_place():
    unsure = moreclouds.SIGHTS[0]._replace(parsecs=1000, error=1000 * nebulae.MOST_OFF + 1)
    with pytest.raises(ValueError, match="too unsure"):
        moreclouds.row(unsure, {}, [])


def test_running_it_again_changes_nothing(tmp_path):
    (tmp_path / "space").mkdir()
    file = tmp_path / "space/nebulae.json"
    before = (DATA / "nebulae.json").read_text("utf-8")
    file.write_text(before, "utf-8")
    moreclouds.main(["--data", str(tmp_path)])
    assert file.read_text("utf-8") == before
