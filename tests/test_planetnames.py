"""Names of planets and stars: spelled out right, and never taken from the wrong object.

Study tier: SUPPORTING

Approach and trade-offs:
    The rules are tried on made-up answers of NASA's service, so the network is not needed. The
    shipped file is then held against our own lists: a name for a planet that we do not have
    would be a search result that leads nowhere.
"""

import json
from pathlib import Path

import pytest

from starsearch.mapdata import planetnames, systems

WEB = Path(__file__).parent.parent / "web/public/data"
FILE = json.loads((WEB / "map/planet-names.json").read_text("utf-8"))
NEAR, FAR, NUMBERED = planetnames.ours(WEB)
FAMOUS = planetnames.famous({}, WEB)
OURS = {p for ps in [*NEAR.values(), *FAR.values()] for p in ps}


@pytest.mark.parametrize(
    ("short", "full"),
    [
        ("51 Peg b", "51 Pegasi b"),
        ("tau Cet", "Tau Ceti"),
        ("gam1 Leo b", "Gamma1 Leonis b"),
        ("GJ 1214 b", "Gliese 1214 b"),
        ("V0391 Peg b", "V391 Pegasi b"),
        ("b Cen AB b", "b Centauri AB b"),
        ("WASP-12 b", "WASP-12 b"),
        ("Kepler-16 b", "Kepler-16 b"),
    ],
)
def test_short_forms_are_written_out(short, full):
    assert planetnames.spelled(short) == full


def test_only_a_word_is_an_official_name():
    names = ["51 Peg b", "HD 217014 b", "tau Cet e", "Proxima Cen b", "HR 8799 b"]
    assert planetnames.official(names) is None
    assert planetnames.official([*names, "Dimidium"]) == "Dimidium"
    assert planetnames.official(["Arcal&iacute;s"]) == "Arcalís"
    assert planetnames.official(["Taphao Thong"]) == "Taphao Thong"
    assert planetnames.official(["Ixbalanque"]) == "Ixbalanqué"


def test_a_star_gets_the_name_that_people_know():
    told = {
        "stars": {
            "HR 8799": ["HIP 114189", "HD 218396", "HR 8799", "Gaia DR3 1"],
            "HR 8799 X": ["HD 5"],
        },
        "planets": {"HR 8799 b": ["HR 8799 b"]},
    }
    out = planetnames.build({"7": ["HR 8799 b"]}, {}, {"7"}, {"HR 8799 b": told})
    assert out["stars"] == {"7": {"name": "HR 8799", "also": ["HD 218396"]}}
    # A star that our map calls by a proper name keeps it.
    assert planetnames.build({"7": ["HR 8799 b"]}, {}, set(), {"HR 8799 b": told})["stars"] == {}


def test_every_name_leads_to_something_on_our_map():
    assert FILE["planets"].keys() <= OURS
    assert FILE["stars"].keys() - FAMOUS.keys() <= NUMBERED <= FILE["stars"].keys()
    assert FILE["hosts"].keys() <= FAR.keys()
    assert FILE["planets"]["51 Peg b"]["official"] == "Dimidium"
    assert FILE["stars"]["114189"]["name"] == "HR 8799"


def test_famous_stars_go_by_the_name_that_people_know():
    assert len(FAMOUS) == len(planetnames.KNOWN)
    for key, star in FAMOUS.items():
        assert FILE["stars"][key]["name"] == star["name"]
    names = [s["name"] for s in FILE["stars"].values()]
    assert len(names) == len(set(names))
    shipped = {s["name"]: s.get("also", []) for s in FILE["stars"].values()}
    assert shipped["Tau Ceti"] == ["Tau Cet"]
    assert shipped["Garnet Star"] == ["Mu Cephei", "Mu Cep"]
    assert "Gliese 411" in shipped["Lalande 21185"]


def test_no_two_planets_share_an_official_name():
    names = [p["official"] for p in FILE["planets"].values() if "official" in p]
    assert len(names) == len(set(names)) >= 160


def test_no_story_is_told_of_a_planet_that_was_refuted():
    stories = json.loads((WEB / "space/facts.json").read_text("utf-8"))["entries"]
    assert not stories.keys() & systems.REFUTED
    assert len(stories.keys() & OURS) >= 53
