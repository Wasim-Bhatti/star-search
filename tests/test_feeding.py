"""Black holes that feed on a star: the numbers typed by hand, and the file that ships.

Study tier: SUPPORTING

Approach and trade-offs:
    The numbers were typed from papers, so reading them back proves nothing. They are held to two
    laws of nature instead (how fast a star must go round a weight, and how wide it can get beside
    one), and to widths that other papers measured without using either.
"""

import json
from pathlib import Path

import pytest

from starsearch.mapdata import feeding

SHIPPED = json.loads(
    (Path(__file__).parent.parent / "web/public/data/space/feeding.json").read_text("utf-8")
)
BY_NAME = {x["name"]: x for x in SHIPPED["list"]}


@pytest.mark.parametrize("hole", feeding.HOLES, ids=lambda h: h.name)
def test_the_weight_follows_from_the_orbit(hole):
    assert hole.suns[1] <= feeding.weight(hole) <= hole.suns[2]


def test_a_mistyped_digit_is_caught():
    hole = next(h for h in feeding.HOLES if h.name == "V404 Cygni")
    with pytest.raises(ValueError, match="its orbit says"):
        feeding.entry(hole._replace(speed=280.5), 306.0, 33.9, [])  # 208.5 with two digits swapped
    with pytest.raises(ValueError, match="gets no place"):
        feeding.entry(hole._replace(kpc=(2.39, 0.9)), 306.0, 33.9, [])


def test_a_star_fills_the_room_it_has():
    # LMC X-3: Orosz et al. 2014 fitted 4.25 +/- 0.24 Suns to the star's light. Ours comes from the
    # two weights and the orbit alone.
    x, hole = BY_NAME["LMC X-3"], next(h for h in feeding.HOLES if h.name == "LMC X-3")
    wide = feeding.lobe(sum(hole.share) / 2) * x["au"] / feeding.SUN_RADIUS_AU
    assert wide == pytest.approx(4.25, abs=0.24)
    # Two equal stars: 0.379 of their distance, in Eggleton's own table.
    assert feeding.lobe(1) == pytest.approx(0.379, abs=0.001)


@pytest.mark.parametrize(
    ("name", "l", "b"),
    [
        # Two lists put some of these elsewhere, so each is held to a source we do not build from.
        ("Cygnus X-1", 71.3350, 3.0668),  # Neumann et al. 2023, A&A 677, A134
        ("V404 Cygni", 73.1188, -2.0914),  # Corral-Santana et al. 2016
        ("A0620-00", 209.9563, -6.5399),  # Fortin et al. 2024, and Wikipedia
        ("GRO J1655-40", 344.9819, 2.4560),  # its radio place, 16h54m00.137s -39d50m44.90s
        ("MAXI J1305-704", 304.2375, -7.6177),  # Corral-Santana et al. 2016
    ],
)
def test_they_stand_where_they_are_seen(name, l, b):  # noqa: E741
    assert (BY_NAME[name]["l"], BY_NAME[name]["b"]) == pytest.approx((l, b), abs=0.003)


def test_the_file_is_whole_and_says_where_each_number_is_from():
    assert SHIPPED["format"] == "star-search-feeding" and SHIPPED["version"] == 1
    assert [x["name"] for x in SHIPPED["list"]] == [h.name for h in feeding.HOLES]
    for x in SHIPPED["list"]:
        assert 0 < x["off"] <= feeding.MOST_OFF
        assert x["between"][0] <= x["suns"] <= x["between"][1]
        assert x["wide"] * feeding.SUN_RADIUS_AU < x["au"]  # the star does not touch the black hole
        assert x["sure"] is False
        numbers = {"place", "ly", "suns", "star", "days", "tilt", "kelvin", "wide"}
        assert set(x["from"]) == numbers
        assert all(0 <= i < len(SHIPPED["sources"]) for i in x["from"].values())
