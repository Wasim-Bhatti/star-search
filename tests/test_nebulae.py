"""Clouds between the stars: the rules for who gets on the map, and the file that ships.

Study tier: SUPPORTING

Approach and trade-offs:
    The rules are tried on a few rows written here. The shipped file is held to numbers from outside
    the lists it was made from (the paper named beside each), because a mistake in a unit or a
    column would pass any test that reads the same list twice.
"""

import json
import math
from collections import Counter
from pathlib import Path

import pytest

from starsearch.mapdata import nebulae
from starsearch.mapdata.spoken import spoken

SHIPPED = json.loads(
    (Path(__file__).parent.parent / "web/public/data/space/nebulae.json").read_text("utf-8")
)
LIST = SHIPPED["list"]
BY_NAME = {x["name"]: x for x in LIST}


@pytest.mark.parametrize(
    ("name", "ly", "share"),
    [
        ("Orion Nebula", 1266, 0.03),  # radio parallaxes of its stars, Kounkel et al. 2017: 388 pc
        ("Crab Nebula", 6500, 0.1),  # 2.0 +/- 0.5 kpc, Kaplan et al. 2008
        ("Cassiopeia A", 11_000, 0.1),  # 3.4 kpc, as Wikipedia gives it
        ("Helix Nebula", 655, 0.05),  # Gaia DR2, before the release used here
    ],
)
def test_famous_ones_stand_where_other_measurements_put_them(name, ly, share):
    assert BY_NAME[name]["ly"] == pytest.approx(ly, rel=share)


def test_their_real_width_makes_sense():
    def wide(name: str) -> float:
        return BY_NAME[name]["ly"] * math.radians(BY_NAME[name]["long"] / 60)

    assert wide("Crab Nebula") == pytest.approx(
        11, rel=0.2
    )  # 3.4 to 4.1 parsecs, as Wikipedia gives it
    assert 0.5 < wide("Ring Nebula") < 2  # a shell thrown off by one star
    assert 15 < wide("Orion Nebula") < 30
    assert max(x["ly"] * math.radians((x["long"] or 0) / 60) for x in LIST) < 1000


def test_the_file_keeps_its_promises():
    assert len(LIST) > 1000
    assert max(Counter(x["name"] for x in LIST).values()) == 1
    assert {x["kind"] for x in LIST} == {"hii", "remnant", "planetary", "dust", "birth", "shed"}
    for x in LIST:
        assert 0 < x["off"] <= nebulae.MOST_OFF, x["name"]
        assert 0 <= x["l"] < 360 and -90 <= x["b"] <= 90
        measured = {
            k for k in ("ly", "long", "short", "age", "shell", "kelvin") if x[k] is not None
        }
        assert set(x["from"]) == measured, x["name"]  # every number has a source, and no other has
        assert all(0 <= n < len(SHIPPED["sources"]) for n in x["from"].values())


def test_the_order_is_the_table_of_famous_ones_since_links_count_on_it():
    tables = [n for n, _, _, _ in nebulae.CLOUDS] + [
        n for n, _, _ in nebulae.REMNANTS + nebulae.DYING
    ]
    tables = [spoken("nebulae", n) for n in tables]
    assert [x["name"] for x in LIST[: SHIPPED["famous"]]] == tables


def _snr(name="G1.0+1.0", dist="", err="", lit="", low="", high="", limit="", second=""):
    return {"SNR": name, "Dist": dist, "e_Dist": err, "l_Dist": "", "Distl1": lit, "Distl2": second,
            "e_Distl1": low, "E_Distl1": high, "l_Distl1": limit}  # fmt: skip


def test_a_remnant_needs_a_distance_with_an_error():
    green = [
        {
            "SNR": "G001.0+01.0",
            "MajDiam": "10",
            "MinDiam": "",
            "type": "S?",
            "Names": "(W99), SN1054",
        }
    ]
    ask = lambda **k: nebulae.remnants([_snr(**k)], green)  # noqa: E731
    assert ask(lit="2") == []
    assert ask(lit="2", low="0.2", high="0.2", limit=">") == []
    assert ask(lit="2", low="0.2", high="0.2", second="5") == []  # "2 to 5" is no place
    assert ask(lit="2", low="1", high="1") == []
    [x] = ask(dist="3", err="0.6", lit="2", low="0.2", high="0.2")
    assert (x["ly"], x["off"]) == (6523, 0.1)  # the surer of the two
    assert (x["name"], x["long"], x["short"], x["shell"]) == ("W99", 10, 10, "S")
    assert x["age"] == nebulae.NOW - 1054


def test_3c_58_is_not_given_the_year_1181():
    """Green's list still names it SN1181, but Ritter et al. 2021 give that year to Pa 30."""
    x = BY_NAME["3C 58"]
    assert (x["also"], x["age"]) == ("", None)
    assert "age" not in x["from"]


def test_a_dying_star_must_be_the_right_star():
    row = {"Name": "K 1-1", "PNG": "1", "pnStat": "T", "Rel": "0.99", "RA_ICRS": "10",
           "DE_ICRS": "10", "rcomb": "1000", "b_rcomb": "900", "B_rcomb": "1100",
           "pnRad": "30"}  # fmt: skip
    [x] = nebulae.dying_stars([row])
    assert (x["ly"], x["off"], x["long"]) == (3262, 0.1, 1)
    for change in ({"pnStat": "L"}, {"Rel": "0.5"}, {"B_rcomb": "2000"}, {"rcomb": ""}):
        assert nebulae.dying_stars([row | change]) == []


def test_names_and_temperatures():
    assert nebulae.cloud_name("G206.791-01.999; S275; Rosette", "G1") == ("Sh 2-275", "WISE G1")
    assert nebulae.cloud_name("G111.525+00.818; NGC7538", "G1") == ("NGC 7538", "WISE G1")
    assert nebulae.cloud_name("", "G1") == ("WISE G1", "")
    table = nebulae.temperatures([{"SpT": "O9V", "Teff": "34000"}, {"SpT": "B0V", "Teff": "31500"}])
    assert table == sorted(table)
    assert [k for _, k in table] == sorted((k for _, k in table), reverse=True)  # hotter first
