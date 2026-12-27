"""The names people say: the table, and what ships.

Study tier: SUPPORTING

Approach and trade-offs:
    A wrong pair in the table would put a true story on the wrong thing, and no test can see that.
    What a test can see is that each number is on the map once, and still leads to its thing.
"""

import json
from pathlib import Path

from starsearch.mapdata.nebulae import said
from starsearch.mapdata.spoken import SPOKEN, number, others, spoken

DATA = Path("web/public/data")


def test_a_name_goes_there_and_back():
    assert spoken("globulars", "NGC 7089") == "Messier 2"
    assert number("globulars", "Messier 2") == "NGC 7089"
    assert others("globulars", "NGC 7089") == ["NGC 7089"]
    assert others("clusters", "NGC 6405") == ["Messier 6", "NGC 6405"]
    assert spoken("clusters", "NGC 188") == number("clusters", "NGC 188") == "NGC 188"
    assert others("clusters", "NGC 188") == []


def test_a_cloud_keeps_its_number_and_does_not_repeat_its_name():
    cloud = {"name": "NGC 2264", "also": "Cone Nebula, Christmas Tree Cluster", "ly": 2283}
    named = {"name": "Cone Nebula", "also": "Christmas Tree Cluster, NGC 2264", "ly": 2283}
    assert said(cloud) == named
    assert said(named) == named


def shipped() -> dict[str, list[str]]:
    names = json.loads((DATA / "deep" / "names.json").read_text("utf-8"))
    clouds = json.loads((DATA / "space" / "nebulae.json").read_text("utf-8"))["list"]
    return {**names, "nebulae": [c["name"] for c in clouds]}


def test_every_card_has_its_spoken_name_and_the_guide_knows_the_number():
    guide = json.loads((DATA / "guide" / "names.json").read_text("utf-8"))["names"]
    also = {key: others for key, _, *others in guide}
    ours = shipped()
    for layer, names in SPOKEN.items():
        for old, new in names.items():
            assert ours[layer].count(new) == 1, new
            assert old not in ours[layer]
            assert old in also[f"{layer}:{new}"], new
