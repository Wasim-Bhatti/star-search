"""Tests for the small galaxies near us (``mapdata/neighbours.py``).

Study tier: SUPPORTING

Approach and trade-offs:
    The rules are tried on made-up rows, where the right answer is plain. The files in the site
    are checked too, against distances and widths that other people measured by other means
    (named beside each), because a rule can be right and still be fed the wrong table.
"""

import json
from collections import Counter
from pathlib import Path

import numpy as np
import pytest

from starsearch.mapdata import neighbours as near
from starsearch.mapdata import space

BUILT = Path(__file__).parents[1] / "web/public/data"


@pytest.mark.parametrize(
    ("listed", "ours"),
    [
        ("Bootes (I)", "Bootes I"),
        ("Draco", "Draco Dwarf"),
        ("Leo I", "Leo I"),
        ("LGS 3 (Local Group Suspect 3)", "LGS 3"),
        ("ESO 410- G 005", "ESO 410-5"),
        ("Sagittarius dSph", "Sagittarius Dwarf"),
        ("Sagittarius dIrr", "Sagittarius Dwarf Irregular"),
    ],
)
def test_names_as_people_say_them(listed, ours):
    assert near.everyday_name(listed) == ours


def test_the_best_known_name_wins():
    assert near.listed_name("UGC668  MCG0-03-070  DDO8  IC1613") == "IC 1613"
    assert near.listed_name("ESO56-115  ESO-LV561150") == "ESO 56-115"
    assert near.listed_name("NGC0547") == "NGC 547"
    assert near.listed_name("MCG0-03-070  [RC2]A0051-73") == ""


def test_a_faint_dwarf_is_told_from_other_round_galaxies():
    assert [near.kind_of(t) for t in ("dSph", "dSph?", "cE", "dE/dSph", "dIrr/dSph", "Irr")] == [
        11, 11, 10, 10, 50, 50,
    ]  # fmt: skip


def row(name, ra, dec, dm, **more):
    return {"name": name, "ra": ra, "dec": dec, "dm": dm, "half": 5.0, "squash": 0.0,
            "angle": 0.0, "kind": 11, "sure": True, "also": [], **more}  # fmt: skip


def test_a_galaxy_in_both_lists_is_counted_once():
    first = [row("Draco", 260.0, 57.9, 19.4)]
    second = [row("Draco", 260.05, 57.92, 19.5, angle=89.0), row("Leo T", 143.7, 17.05, 23.1)]
    both = near.joined(first, second)
    assert [r["name"] for r in both] == ["Draco", "Leo T"]
    assert both[0]["dm"] == 19.4 and both[0]["angle"] == 89.0


def test_place_and_distance_decide_what_is_new():
    ours = [
        {"pgc": 1, "ra": 10.0, "dec": 0.0, "dm": 24.4},
        {"pgc": 2, "ra": 50, "dec": 0, "dm": 35},
    ]
    found = [
        row("here already", 10.01, 0.0, 24.5),
        row("not here", 30.0, 0.0, 20.0),
        row("in front of another", 50.0, 0.01, 21.0),
        row("badly measured", 70.0, 0.0, 20.0, sure=False),
    ]
    known, new, odd = near.sort_out(found, ours)
    assert {i: r["name"] for i, r in known.items()} == {0: "here already"}
    assert [r["name"] for r in new] == ["not here"]
    assert odd == ["in front of another"]


def test_poor_distances_and_a_doubtful_galaxy_are_not_sure():
    base = {"OName": "", "MType": "dSph", "RAJ2000": "17 20 12.4", "DEJ2000": "+57 54 55",
            "R1": "10", "PA": "", "Ell": ""}  # fmt: skip
    rows = [
        {**base, "Name": "good", "(m-M)": "19.4", "E_(m-M)": "0.17", "e_(m-M)": "0.17"},
        {**base, "Name": "one side bad", "(m-M)": "24.5", "E_(m-M)": "0.74", "e_(m-M)": "0.24"},
        {**base, "Name": "no error", "(m-M)": "21.3", "E_(m-M)": "", "e_(m-M)": ""},
        {**base, "Name": "Canis Major", "(m-M)": "14.3", "E_(m-M)": "0.3", "e_(m-M)": "0.3"},
        {**base, "Name": "The Galaxy", "(m-M)": "", "E_(m-M)": "", "e_(m-M)": ""},
    ]
    assert [(r["name"], r["sure"]) for r in near.group(rows)] == [
        ("good", True), ("one side bad", False), ("no error", False),
    ]  # fmt: skip


def test_no_name_is_lost_or_given_twice():
    ours = [{"pgc": 7, "name": "NGC 7"}, {"pgc": 8, "name": ""}, {"pgc": 9, "name": ""}]
    called = near.names(ours, {}, [row("Draco", 0, 0, 19)], {8: "NGC7", 9: "UGC9"})
    assert called == ["NGC 7", "PGC 8", "UGC 9", "Draco Dwarf"]


def test_width_is_twice_the_half_light_radius_on_each_side():
    # 10 arc minutes at 250,000 light years is 727 light years, so the edge is at 1,454.
    code = near.shape(row("x", 260.0, 57.9, 19.4, half=10.0), 250_000.0)
    assert 100 * 10 ** (code[3] / 20) == pytest.approx(1454, rel=0.07)
    assert code[4] == 11
    assert not near.shape(row("x", 0, 0, 19.4, half=None), 1e5)[:4].any()


class TestBuilt:
    names = json.loads((BUILT / "deep/names.json").read_text("utf-8"))["galaxies"]
    index = json.loads((BUILT / "space/space.json").read_text("utf-8"))
    ly = space.decode(np.fromfile(BUILT / "space/galaxies.bin", "<u2").reshape(-1, 3))[2]

    def test_links_that_people_have_kept_still_lead_to_the_same_galaxy(self):
        assert self.names[486] == "Messier 31" and self.names[1182] == "Messier 33"
        layer = next(e for e in self.index["layers"] if e["id"] == "galaxies")
        assert layer["added"][0]["from"] == 55_877 and layer["count"] == len(self.names)

    @pytest.mark.parametrize(
        ("name", "ly"),
        [
            # Wikipedia's articles on each, read 2026-12-25; they quote other papers than ours.
            ("Draco Dwarf", 260_000), ("Fornax Dwarf", 466_000), ("Sculptor Dwarf", 290_000),
            ("Sagittarius Dwarf", 80_400), ("Leo I", 820_000), ("IC 1613", 2_380_000),
            ("Leo T", 1_334_000),
        ],
    )  # fmt: skip
    def test_distances_agree_with_other_measurements(self, name, ly):
        assert self.ly[self.names.index(name)] == pytest.approx(ly, rel=0.12)

    def test_every_newcomer_has_its_own_name_a_size_and_is_near(self):
        shapes = np.fromfile(BUILT / "space/shapes.bin", "i1").reshape(-1, 5)
        count = Counter(self.names)
        layer = next(e for e in self.index["layers"] if e["id"] == "galaxies")
        for i in range(55_877, layer["added"][1]["from"]):  # after that: test_moregalaxies.py
            assert not self.names[i].startswith("PGC") and count[self.names[i]] == 1
            assert shapes[i, 3] > 0 and self.ly[i] < 1e7
