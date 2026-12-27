"""A planet's weight that is only an upper limit is no weight: which paper wins, and the files.

Study tier: SUPPORTING

Approach and trade-offs:
    The rows are made up, except in the last test, which reads the files that the site ships. That
    one failed before: HD 7924 b weighed 2,058 Earths.
"""

import json
from pathlib import Path

from starsearch.mapdata import planetlimits as pl

DATA = Path(__file__).parents[1] / "web" / "public" / "data"
LIMITS = [{"pl_name": n, "pl_bmasse": "100", "pl_bmasselim": "1"} for n in ("A b", "B b", "C b")]


def row(name: str, weight: str, off: str, date: str, *, limit: str = "0", kind: str = "Mass"):
    link = "<a href=https://ui.adsabs.harvard.edu/abs/2020AJ....1..1X/abstract>X et al. 2020</a>"
    return {
        "pl_name": name, "pl_bmasse": weight, "pl_bmasseerr1": off, "pl_bmasseerr2": "",
        "pl_bmasselim": limit, "pl_bmassprov": kind, "pl_refname": link, "pl_pubdate": date,
    }  # fmt: skip


def test_the_newest_real_measurement_wins_and_the_rest_do_not_count():
    papers = [
        row("A b", "9", "1", "2015-01"),
        row("A b", "8", "1", "2021-01", kind="Msini"),
        row("A b", "7", "6", "2023-01"),  # off by nearly all of itself
        row("A b", "6", "", "2024-01"),  # says nothing about its error
        row("A b", "5", "1", "2025-01", limit="1"),  # a limit again
        row("B b", "400", "10", "2022-01"),  # heavier than the limit allows
    ]
    got = pl.measured(LIMITS, papers)
    assert (got["A b"]["weight"], got["A b"]["least"]) == (8.0, True)
    assert got["A b"]["paper"] == "X et al. 2020, 2020AJ....1..1X"
    assert got["B b"]["weight"] is None and got["C b"]["weight"] is None


def test_mending_changes_only_what_is_the_limit_and_does_nothing_twice():
    found = pl.measured(LIMITS, [row("A b", "8", "1", "2021-01", kind="Msini")])
    planets = [
        {"name": "A b", "massEarth": 100.0, "radiusEarth": 2.0, "from": [0]},
        {"name": "B b", "massEarth": 100.0, "radiusEarth": 2.0, "from": [0]},
        {"name": "C b", "massEarth": 12.0, "radiusEarth": 3.0, "from": [0]},  # another list's
        {"name": "D b", "massEarth": 5.0, "radiusEarth": 4.0, "from": [0]},
    ]
    file = {"sources": ["old"], "hosts": [{"planets": planets}]}
    assert pl.mend_far(file, found, {"D b"}, {"C b"}) == (1, 1)
    assert [p["massEarth"] for p in planets] == [8.0, None, 12.0, 5.0]
    assert [p.get("atLeast") for p in planets] == [True, None, None, True]
    assert planets[0]["from"] == [0, 1] and planets[2]["radiusEarth"] is None
    once = json.dumps(file)
    assert pl.mend_far(file, found, {"D b"}, {"C b"}) == (0, 0) and json.dumps(file) == once


def test_a_planet_far_heavier_than_iron_has_no_weight():
    assert pl.too_heavy(2.42, 750.0)  # Kepler-203 c, as the archive has it
    assert not pl.too_heavy(0.71, 0.63)  # GJ 367 b, nearly all iron
    assert not pl.too_heavy(11.3, 6810.0)  # CoRoT-3 b, almost a star
    assert not pl.too_heavy(None, 750.0) and not pl.too_heavy(2.42, None)


def test_the_worlds_of_dust_and_the_pulsars_planet_are_at_most_this_wide():
    planet = {"name": "K2-22 b", "massEarth": None, "radiusEarth": 2.3, "from": [0]}
    file = {"sources": ["old"], "hosts": [{"planets": [planet]}]}
    pl.mend_far(file, {}, set(), {"K2-22 b"})
    assert (planet["radiusEarth"], planet["atMost"], planet["from"]) == (0.71, True, [0, 1])
    far = json.loads((DATA / "space" / "systems.json").read_text(encoding="utf-8"))["hosts"]
    most = {p["name"]: p["radiusEarth"] for h in far for p in h["planets"] if p.get("atMost")}
    assert most == {name: wide for name, (wide, _) in pl.MOST.items()}


def test_the_shipped_files_hold_no_limit_as_a_weight():
    near = json.loads((DATA / "map" / "planets.json").read_text(encoding="utf-8"))["stars"]
    weights = {p["name"]: p["mass_earth"] for planets in near.values() for p in planets}
    assert 7 < weights["HD 7924 b"] < 10  # Fulton and others 2015: 8.7, at least
    assert weights["51 Eri b"] < 1500
    far = json.loads((DATA / "space" / "systems.json").read_text(encoding="utf-8"))["hosts"]
    heavy = {p["name"]: p["massEarth"] for h in far for p in h["planets"]}
    # 1.5 times as wide as the Earth and 35 times as heavy, nothing like it can be.
    assert heavy["Kepler-62 f"] is None and heavy["K2-22 b"] is None
    solid = [p["name"] for h in far for p in h["planets"]
             if "atMost" not in p and pl.too_heavy(p["radiusEarth"], p["massEarth"])]  # fmt: skip
    solid += [p["name"] for planets in near.values() for p in planets
              if not p.get("radius_by_rule") and not p.get("mass_by_rule")
              and pl.too_heavy(p["radius_earth"], p["mass_earth"])]  # fmt: skip
    assert solid == []
