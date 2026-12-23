"""Joining known planets to the map's stars by number, never by name.

Study tier: PLUMBING
"""

import json
from types import SimpleNamespace

from starsearch.data import planets

STARS = [
    SimpleNamespace(star_id=70890, hip=70890, gaia_dr3=5853498713190525696, tic_id=388857263),
    SimpleNamespace(star_id=1000001, hip=None, gaia_dr3=42, tic_id=None),
]


def row(name, period, **kw):
    base = {c: "" for c in planets.COLUMNS} | {"pl_name": name, "pl_orbper": period}
    return base | {"disc_year": "2016", "discoverymethod": "Radial Velocity"} | kw


def test_each_number_finds_its_star_and_strangers_are_dropped():
    found = planets.by_star(
        [
            row("Proxima Cen b", "11.18", hip_name="HIP 70890"),
            row("Proxima Cen d", "5.12", tic_id="TIC 388857263"),
            row("Other b", "3", gaia_dr3_id="Gaia DR3 42"),
            row("Far away b", "1", hip_name="HIP 1"),
        ],
        STARS,
    )
    assert [p["name"] for p in found[70890]] == ["Proxima Cen d", "Proxima Cen b"]
    assert [p["name"] for p in found[1000001]] == ["Other b"]
    assert len(found) == 2


def test_a_missing_figure_stays_missing():
    found = planets.by_star([row("Proxima Cen b", "", hip_name="HIP 70890")], STARS)
    assert found[70890][0]["period_d"] is None
    assert json.loads(planets.to_json(found))["stars"]["70890"][0]["radius_earth"] is None


def test_a_star_known_only_by_number_takes_the_name_its_planets_use():
    stars = [
        SimpleNamespace(star_id=1, name="Gaia DR3 42"),
        SimpleNamespace(star_id=2, name="GJ 13320"),
        SimpleNamespace(star_id=3, name="Gaia DR3 7"),
        SimpleNamespace(star_id=4, name="3 Lyr"),
    ]
    found = {1: [{"name": "LHS 1140 b"}], 2: [{"name": "TRAPPIST-1 b"}], 4: [{"name": "Vega b"}]}
    assert planets.name_hosts(found, stars) == 2
    assert [s.name for s in stars] == ["LHS 1140", "TRAPPIST-1", "Gaia DR3 7", "3 Lyr"]
