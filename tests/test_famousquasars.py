"""The famous quasars: found by place and distance, and never by name alone.

Study tier: SUPPORTING

Approach and trade-offs:
    The rules are tried on a small folder of cubes made here, with one quasar in the right
    place and others that are wrong in one way each. The shipped file is then built again from
    the shipped cubes and compared, so that new cubes cannot leave it behind unseen.
"""

import json
from dataclasses import replace
from pathlib import Path

import numpy as np
import pytest

from starsearch.mapdata import deep, galaxytiles
from starsearch.mapdata import famousquasars as fq
from starsearch.mapdata.quasarnames import FAMOUS, Famous

SPACE = Path(__file__).parent.parent / "web/public/data/space"
FILE = json.loads((SPACE / "famous-quasars.json").read_text("utf-8"))
#: The middle of our galaxy, where galactic longitude and latitude are zero.
ONE = Famous("One", (266.405, -28.9362), 1.0, "quasar", "A test", "A test.", ("https://a.b",))
LY = float(deep.comoving_ly(1.0)[0])


def cubes(folder: Path, *stand: tuple[float, float, float]) -> Path:
    """One cube of quasars at (longitude, latitude, light years), numbered from 1."""
    rows = np.zeros(len(stand), galaxytiles.POINT)
    who = np.zeros(len(stand), galaxytiles.WHO)
    for i, (lon, lat, ly) in enumerate(stand):
        rows[i]["l"] = int(lon / 360 * 65536) % 65536
        rows[i]["b"] = round((lat + 90) / 180 * 65535)
        rows[i]["d"] = round((np.log10(ly) - 4) / 7 * 65535)
        who[i]["id"], who[i]["lists"] = i + 1, 1
    rows.tofile(folder / "q.bin")
    who.tofile(folder / "q.who.bin")
    index = {"lists": ["", "quaia"], "nodes": [["q", len(stand), 0, 0, 0]]}
    (folder / "galaxies.json").write_text(json.dumps(index), "utf-8")
    return folder


def test_takes_the_one_at_the_right_place_and_distance(tmp_path):
    folder = cubes(tmp_path, (0, 0, LY * 0.3), (0, 0, LY), (0.05, 0, LY), (0, 0.05, LY))
    (quasar,) = fq.build(folder, [ONE])["quasars"]
    assert [(one["list"], one["number"]) for one in quasar["listed"]] == [("quaia", "2")]


@pytest.mark.parametrize("stand", [[(0, 0, LY * 0.3)], [(0.05, 0, LY)], [(0, 0, LY)] * 2])
def test_stops_where_none_or_two_could_be_meant(tmp_path, stand):
    with pytest.raises(ValueError, match="One"):
        fq.build(cubes(tmp_path, *stand), [ONE])


def test_two_pictures_of_one_quasar_are_both_kept(tmp_path):
    folder = cubes(tmp_path, (0, 0, LY), (0, 0, LY))
    (quasar,) = fq.build(folder, [replace(ONE, pictures=2)])["quasars"]
    assert len(quasar["listed"]) == 2


def test_the_way_goes_on_from_the_cube_that_has_it():
    at = np.array([1.0, -1.0, 1.0])
    assert fq.way_to("q", at)[:3] == "q52"
    # Packed a hair outside its cube, it still starts with that cube.
    assert fq.way_to("q2", at).startswith("q2")
    assert len(fq.way_to("q2", at)) == fq.WAY_LETTERS


def test_the_shipped_file_is_what_the_shipped_cubes_give():
    assert json.loads(json.dumps(fq.build(SPACE / "galaxies"))) == FILE


@pytest.mark.parametrize(
    ("name", "at", "z"),
    [
        # Places and redshifts from Milliquas v8. It files all four as galaxies with a bright core.
        ("PDS 456", (262.08246, -14.26552), 0.184), ("PHL 1811", (328.75630, -9.37343), 0.192),
        ("Markarian 205", (185.43363, 75.31062), 0.07), ("3C 249.1", (166.05776, 76.98283), 0.313),
    ],
)  # fmt: skip
def test_a_quasar_whose_galaxy_shows_round_it_stands_where_it_should(name, at, z):
    # Until 2026-12-27 the first two were missing and the others at redshifts 2.15 and 0.39.
    known = Famous(name, at, z, "quasar", "A test", "A test.", ("https://a.b",))
    assert len(fq.build(SPACE / "galaxies", [known])["quasars"][0]["listed"]) == 1


def test_every_quasar_has_a_story_with_a_source():
    names = [name for q in FILE["quasars"] for name in (q["name"], *q["also"])]
    assert len(names) == len({n.casefold() for n in names})
    assert 20 <= len(FILE["quasars"]) == len(FAMOUS)
    for q in FILE["quasars"]:
        assert q["what"] and not q["what"].endswith("."), q["name"]
        assert q["story"].endswith(".") and len(q["story"]) < 260, q["name"]
        assert q["source"] and all(s.startswith("https://") for s in q["source"]), q["name"]


def test_every_weight_says_how_it_was_found():
    holes = [q["hole"] for q in FILE["quasars"] if q["hole"]]
    assert len(holes) >= 8
    for hole in holes:
        assert 1e7 < hole["suns"] < 1e11 and (hole["to"] is None or hole["to"] > hole["suns"])
        assert hole["how"] in ("measured", "estimated") and hole["source"].startswith("https://")
        assert bool(hole["doubt"]) == bool(hole["doubt_source"])
