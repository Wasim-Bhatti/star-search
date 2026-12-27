"""The galaxies added from HECATE: which are taken, their names, and what stands in the site.

Study tier: SUPPORTING

Approach and trade-offs:
    The rules are tried on a few made-up rows. The built files are held against what others say of
    the best known galaxies: that all of Messier's are there, and where. Those distances were read
    in Wikipedia's articles on 2026-12-27. They quote other papers than ours, and measurements of
    one galaxy differ by a tenth or more, so a fifth is allowed.
"""

import json
from pathlib import Path

import numpy as np
import pytest

from starsearch.mapdata import moregalaxies as more
from starsearch.mapdata import space

BUILT = Path(__file__).parents[1] / "web/public/data"


def row(pgc, ra=150.0, dec=2.0, **other):
    return {
        "PGC": str(pgc), "HyperLEDA": f"PGC{pgc:06}", "NED": "", "RAJ2000": str(ra),
        "DEJ2000": str(dec), "HRV": "1500", "Ndist": "3", "D": "20", "e_D": "2",
    } | other  # fmt: skip


def taken(*rows, numbers=(), at=(0.0, 0.0)):
    lon, lat = (np.array([x]) for x in at)
    return [int(r["PGC"]) for r in more.newcomers(list(rows), set(numbers), lon, lat)]


def test_only_a_measured_distance_that_is_well_known_counts():
    far = row(2, ra=151)
    assert taken(row(1), far) == [1, 2]
    assert taken(row(1, Ndist="0"), far) == [2]  # a guess from its speed
    assert taken(row(1, e_D="9"), far) == [2]
    assert taken(row(1, D="0.08", e_D="0.001"), far) == [2]  # a dwarf that neighbours.py has


def test_one_galaxy_is_added_once_by_number_and_by_place():
    assert taken(row(1), numbers=[1]) == []
    here = space.in_our_axes(np.array([[150.0, 2.0, 0.0]]))[0]
    assert taken(row(1), at=here[:2]) == []
    assert taken(row(1, dec=2.02), at=here[:2]) == [1]  # 1.2 minutes of arc away: another one


def test_a_distance_picked_by_hand_beats_the_mean_of_old_ones():
    ninety = row(42089, D="9.8578", e_D="0.34", HRV="-235")
    got = more.newcomers([ninety], set(), np.zeros(1), np.zeros(1))[0]
    assert got["ly"] == pytest.approx(15.76 * 3.2616e6, rel=0.01)


def test_names():
    assert more.called(row(1, NED="MESSIER 081", HyperLEDA="NGC3031")) == "Messier 81"
    assert more.called(row(1, NED="Maffei 1")) == "Maffei 1"
    assert more.called(row(1, NED="NGC 0891", HyperLEDA="NGC0891")) == "NGC 891"
    assert more.called(row(1, HyperLEDA="ESO097-013")) == "ESO 97-13"
    assert more.called(row(7)) == "PGC 7"
    rows = [row(5, NED="MESSIER 101", HyperLEDA="NGC5457"), row(6, HyperLEDA="NGC0010"), row(7)]
    have = ["NGC 5457", "NGC 10", "Whirlpool"]
    # Ours gets the name people know; a name that is taken is not given twice.
    assert more.names(have, [5, 8, 9], rows[1:], rows) == [
        "Messier 101", "NGC 10", "Whirlpool", "PGC 6", "PGC 7",
    ]  # fmt: skip


class TestBuilt:
    names = json.loads((BUILT / "deep/names.json").read_text("utf-8"))["galaxies"]
    index = json.loads((BUILT / "space/space.json").read_text("utf-8"))
    ly = space.decode(np.fromfile(BUILT / "space/galaxies.bin", "<u2").reshape(-1, 3))[2]
    layer = next(e for e in index["layers"] if e["id"] == "galaxies")

    def test_all_of_messiers_galaxies_are_there(self):
        # 102 is left out: nobody knows which galaxy he meant. 51 is two, a and b.
        numbers = """31 32 33 49 58 59 60 61 63 64 65 66 74 77 81 82 83 84 85 86 87 88 89 90 91 94
        95 96 98 99 100 101 104 105 106 108 109 110""".split()
        assert [n for n in [*numbers, "51a"] if self.names.count(f"Messier {n}") != 1] == []

    @pytest.mark.parametrize(
        ("name", "millions"),
        [
            ("Messier 81", 12.0), ("Messier 61", 53.7), ("Messier 77", 35.0), ("Messier 86", 52),
            ("Messier 90", 58.7), ("Messier 99", 45.2), ("Messier 100", 55), ("NGC 891", 27.3),
            ("NGC 7331", 43.8), ("NGC 4945", 11.0), ("NGC 1566", 69.5),
        ],
    )  # fmt: skip
    def test_distances_agree_with_other_measurements(self, name, millions):
        assert self.ly[self.names.index(name)] / 1e6 == pytest.approx(millions, rel=0.2)

    def test_the_last_rows_are_from_this_list_in_every_file(self):
        count, first = self.layer["count"], self.layer["added"][1]["from"]
        assert first == 55_933 and count - first > 4_800
        assert count == len(self.names) == len(self.ly)
        assert (BUILT / "space/shapes.bin").stat().st_size == 5 * count
        flat = json.loads((BUILT / "deep/deep.json").read_text("utf-8"))["layers"]
        assert next(e for e in flat if e["id"] == "galaxies")["added"] == self.layer["added"]
