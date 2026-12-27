"""Where stars blew up, by galaxy.

Study tier: SUPPORTING

Approach and trade-offs:
    A made-up galaxy and made-up explosions show the rules one by one: a match by number, a place
    that is too far out, a report that nobody confirmed. The shipped file is then held against the
    shipped map, which finds what made-up rows cannot: a galaxy that went by another name.
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pytest

from starsearch.mapdata import supernovae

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
