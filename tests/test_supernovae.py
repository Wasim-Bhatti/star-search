"""Where stars blew up, by galaxy.

Study tier: SUPPORTING

Approach and trade-offs:
    A made-up galaxy and made-up explosions show the rules one by one: a match by number, a place
    that is too far out, a report that nobody confirmed. The shipped file is then held against the
    shipped map, which finds what made-up rows cannot: a galaxy that went by another name, and
    stars that all stood at one spot because the catalogue had only their galaxy's place.
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pytest

from starsearch.mapdata import supernovae
from starsearch.mapdata.base_catalogue import galactic

DATA = Path(__file__).parents[1] / "web/public/data"
NAMES = json.loads((DATA / "deep/names.json").read_text("utf-8"))["galaxies"]
SHIPPED = json.loads((DATA / "space/supernovae.json").read_text("utf-8"))["galaxies"]


@pytest.mark.parametrize(
    ("one", "other"),
    [
        ("NGC4526", "NGC 4526"),
        ("NGC 3031", "Messier 81"),
        ("NGC 5194", "Messier 51a"),
        ("NGC 6946", "Fireworks Galaxy"),
        ("UGC  1234", "UGC 1234"),
        ("LMC", "Large Magellanic Cloud"),
    ],
)
def test_two_spellings_of_one_galaxy_agree(one, other):
    assert supernovae.plain(one) == supernovae.plain(other)


def test_only_a_sure_star_on_its_own_galaxy_counts():
    at = supernovae.way([100.0], [20.0])
    seen = [
        ["SN 1999aa", "null", "NGC 7", "100.01", "20.0", "II P"],
        ["SN 2001b", "", "NGC7", "100.0", "20.02", "Ia pec"],
        ["SN 2002c", "?", "NGC 7", "100.0", "20.0", "Ia"],  # nobody confirmed it
        ["SN 2003d", "null", "NGC 7", "100.0", "20.5", "Ia"],  # far beside the galaxy
        ["SN 2004e", "null", "NGC 8", "100.0", "20.0", "Ia"],  # another galaxy
        ["Anon", "null", "NGC 7", "100.0", "20.0", "Ia"],
    ]
    found = supernovae.by_galaxy(seen, ["NGC 7"], at, np.radians([0.05]))
    assert found == {
        "NGC 7": [[2001, "SN 2001b", 100.0, 20.02, 1], [1999, "SN 1999aa", 100.01, 20.0, 2]]
    }


def test_a_star_without_a_place_of_its_own_is_put_beside_the_middle_or_left_out():
    middle = ["10 00 00", "+60 00 00"]
    rows = [
        ["SN 1", "", "NGC 7", "1.5", "2.5", "Ia", "null", *["null"] * 4, *middle],  # its own place
        ["SN 2", "", "NGC 7", "1.5", "2.5", "Ia", "G", "36", "E", "72", "S", *middle],
        ["SN 3", "", "NGC 7", "1.5", "2.5", "Ia", "G", *["null"] * 4, *middle],  # nobody noted it
        ["SN 4", "", "NGC 7", "1.5", "2.5", "Ia", "G", "36", "NW", "72", "S", *middle],
    ]
    one, two = supernovae.placed(rows)
    assert one == ["SN 1", "", "NGC 7", "1.5", "2.5", "Ia"]
    # 36 seconds of arc east at 60 degrees north are 0.02 degrees of right ascension.
    lon, lat = galactic([150.02], [59.98])
    assert two[0] == "SN 2"
    assert float(two[3]) == pytest.approx(lon[0], abs=2e-5)
    assert float(two[4]) == pytest.approx(lat[0], abs=1e-5)


def test_degrees_south_of_the_equator_keep_their_sign():
    assert supernovae.degrees("-00 30 00") == -0.5


@pytest.mark.parametrize(
    ("kind", "sort"), [("Ia", 1), ("Ia:", 0), ("II P", 2), ("Ib/c", 2), ("I", 0), ("null", 0)]
)
def test_how_a_star_blew_up(kind, sort):
    assert supernovae.sort(kind) == sort


def test_an_answer_with_an_error_is_refused():
    with pytest.raises(OSError, match="did not answer"):
        supernovae.rows_of("<VOTABLE>Service busy</VOTABLE>")


def test_the_shipped_file_knows_the_famous_ones_and_only_galaxies_of_the_map():
    assert set(SHIPPED) <= set(NAMES)
    seen = {(galaxy, s[1]) for galaxy, stars in SHIPPED.items() for s in stars}
    assert len(seen) > 1500
    assert {
        ("Large Magellanic Cloud", "SN 1987A"),
        ("Messier 31", "SN 1885A"),
        ("Messier 81", "SN 1993J"),
        ("Messier 101", "SN 2011fe"),
        ("NGC 4526", "SN 1994D"),
    } <= seen


def test_no_two_stars_of_a_galaxy_stand_at_one_spot():
    # Until 2026-12-27 33 did: they stood at the middle of their galaxy, and nobody had said so.
    for galaxy, stars in SHIPPED.items():
        assert len({(s[2], s[3]) for s in stars}) == len(stars), galaxy
