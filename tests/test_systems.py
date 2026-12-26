"""Planets of far stars: reading the papers, matching with Gaia, and the file that ships.

Study tier: SUPPORTING

Approach and trade-offs:
    Three things can go wrong without anybody seeing it: a candidate passes for a planet, one
    planet appears twice because two papers have it, or a planet is hung on the wrong star. Each
    has a test here with made-up rows. The shipped file is then held against physics that none
    of the papers was used for: Kepler's third law has to give the same distance from the star.
"""

import json
from pathlib import Path

import numpy as np
import pytest

from starsearch.data import gaiafind
from starsearch.mapdata import startiles, systems

SPACE = Path(__file__).parent.parent / "web/public/data/space"
FILE = json.loads((SPACE / "systems.json").read_text("utf-8"))
HOSTS = FILE["hosts"]
PLANETS = [(h, p) for h in HOSTS for p in h["planets"]]


def star(number=1, parallax=2.0, **more):
    return {
        "Source": number, "GLON": 80.0, "GLAT": 15.0, "Plx": parallax, "e_Plx": 0.01,
        "Gmag": 11.0, "BP-RP": 0.8, "RUWE": 1.0, "_r": 0.2,
    } | more  # fmt: skip


def koi(number="72.01", kind="CONFIRMED", **more):
    return {
        "KIC": "11904151", "KOI": number, "PD": kind, "Radius": "1.47", "E_Radius": "0.03",
        "e_Radius": "0.03", "a": "0.0172", "Flux": "3694.0", "_RA": "285.67942", "_DE": "50.24130",
    } | more  # fmt: skip


def test_a_candidate_is_not_a_planet():
    rows = [koi(), koi("72.02", "CANDIDATE")]
    found = systems.kepler(rows, [], {"72.01": ("Kepler-10", "b", systems.ROWE)}, {})
    assert [f.planet for f in found] == ["Kepler-10 b"]
    assert found[0].warm == pytest.approx(2170, abs=15)  # the paper on it says about 2,170 K
    assert found[0].mass is None  # nobody weighed it in this list


def test_a_planet_without_a_kepler_letter_keeps_its_catalogue_name():
    names = {"72.01": ("Kepler-10", "b", systems.ROWE)}
    (found,) = systems.kepler([koi("72.02")], [], names, {})
    assert (found.host, found.planet, found.year) == ("Kepler-10", "KOI-72.02", None)


def test_a_width_that_is_a_guess_is_left_empty():
    assert systems.kepler([koi(E_Radius="0.9")], [], {}, {})[0].radius is None


def test_the_older_name_wins():
    rowe = [{"KOI": "41.01", "Kepler": "100", "m_Kepler": "c", "Per": "12.8"}]
    morton = [{"KOI": "41.01", "Kepler": "999b", "Per": "12.816"}]
    names = systems.kepler_names(rowe, morton, [{"KOI-P": "K00172.02", "Kepler": "Kepler-69 c"}])
    assert names["41.01"] == ("Kepler-100", "c", systems.ROWE)
    assert names["172.02"] == ("Kepler-69", "c", systems.WEISS)
    assert names["87.01"] == ("Kepler-22", "b", systems.KNOWN)


def test_a_year_that_breaks_keplers_law_is_left_empty():
    stars = [{"KIC": "11904151", "Mass": "0.92"}]
    right, wrong = ({"72.01": (days, systems.ROWE)} for days in (0.8375, 1.675))
    assert systems.kepler([koi()], stars, {}, right)[0].period_d == 0.8375
    assert systems.kepler([koi()], stars, {}, wrong)[0].period_d is None


def test_a_planet_that_was_known_before_gets_no_year():
    assert systems.confirmed_in("Kepler-10", systems.ROWE) is None  # found in 2011
    assert systems.confirmed_in("Kepler-100", systems.ROWE) == 2014


def test_stars_that_once_passed_for_planets_stay_out():
    names = {"72.01": ("Kepler-854", "b", systems.MORTON)}
    assert systems.kepler([koi(), koi("4.01")], [], names, {}) == []
    assert not {p["name"] for _, p in PLANETS} & systems.REFUTED
    # Of planets that pass before their star, none is known to be wider than some 2.3 Jupiters.
    assert max(p["radiusEarth"] or 0 for _, p in PLANETS if p["method"] == "Transit") < 26


def giant(planet="CoRoT-1b", name="CoRoT-1"):
    return (
        [{"Star": name, "_RA": "102.07988", "_DE": "-03.10214"}],
        [{"Planet": planet, "Period": "1.509", "smaxis": "0.02752", "Mp": "1.23"}],
        [{"Star": name, "Mstar": "1.22", "Rstar": "1.23", "Teff": "6298", "Rplanet": "1.715"}],
    )


def test_jupiters_become_earths():
    (f,) = systems.giants(*giant())
    assert (f.planet, f.host) == ("CoRoT-1 b", "CoRoT-1")
    assert f.mass == pytest.approx(391, abs=1) and f.radius == pytest.approx(19.2, abs=0.1)
    assert f.warm == pytest.approx(2030, abs=30)


def test_a_star_written_another_way_is_still_found():
    """HD 189733 has a space in one table and none in the next. Such planets once fell out."""
    places, orbits, sizes = giant("HD 189733b", "HD 189733")
    sizes[0]["Star"] = "HD189733"
    assert systems.giants(places, orbits, sizes)[0].planet == "HD 189733 b"


def test_two_tables_out_of_step_are_refused():
    with pytest.raises(ValueError, match="out of step"):
        systems.giants(*giant(name="CoRoT-2"))


def test_one_planet_in_two_papers_appears_once():
    a = systems.Found("Kepler-7 b", "Kepler-7", 1, 1, systems.BONOMO, period_d=4.885, mass=137.0)
    b = systems.Found("KOI-97.01", "KOI-97", 1, 1, systems.BERGER, period_d=4.8855, year=2016)
    c = systems.Found("Kepler-7 c", "Kepler-7", 1, 1, systems.BERGER, period_d=20.0)
    (host,) = systems.gathered([a, b, c], [star(), star(), star()])
    assert [p.planet for p in host.planets] == ["Kepler-7 b", "Kepler-7 c"]
    assert host.planets[0].mass == 137.0 and host.planets[0].year == 2016


def test_a_star_that_is_too_far_or_not_the_one_meant_is_left_out():
    f = systems.Found("X b", "X", 1, 1, systems.BERGER, star_pc=500.0)
    vague, wrong = star(e_Plx=0.3), star(parallax=1.2)
    assert systems.gathered([f, f, f], [None, vague, wrong]) == []
    assert len(systems.gathered([f], [star(parallax=2.05)])) == 1


def test_the_star_meant_is_the_brightest_close_by():
    answer = (
        "#INFO\n_1\t_r\tSource\tGmag\n \tarcsec\t \tmag\n---\t---\t---\t---\n"
        "10.50000 -01.25000\t0.3\t11\t12.5\n10.50000 -01.25000\t1.2\t12\t17.0\n"
        "10.50000 -01.25000\t6.0\t13\t8.0\n\n"
        "_1\t_r\tSource\tGmag\n \tarcsec\t \tmag\n---\t---\t---\t---\n"
        "20.00000 +30.00000\t5.0\t21\t14.0\n"
    )
    places = [(10.5, -1.25), (20.0, 30.0), (30.0, 40.0)]
    first, second, third = gaiafind.stars_at(places, post=lambda _body: answer.encode())
    assert first["Source"] == 11 and second["Source"] == 21 and third is None


def test_only_numbers_go_into_the_question():
    with pytest.raises(ValueError, match="degrees"):
        gaiafind.question([(400.0, 0.0)])


def test_every_row_names_its_papers():
    assert FILE["format"] == "star-search-systems" and FILE["version"] == 1
    last = len(FILE["sources"])
    assert all(r["from"] and max(r["from"]) < last for h in HOSTS for r in [h, *h["planets"]])


def test_no_planet_and_no_star_appears_twice():
    assert len({p["name"] for _, p in PLANETS}) == len(PLANETS)
    assert len({h["name"] for h in HOSTS}) == len(HOSTS)
    numbers = [h["gaia"] for h in HOSTS if h["gaia"]]
    assert len(set(numbers)) == len(numbers)


OURS = (systems.BONOMO, systems.BERGER)


def test_the_far_planets_obey_keplers_third_law():
    """Year and distance come from different papers, so they check each other and the match."""
    off = [
        (h["mass"] * (p["periodD"] / 365.25) ** 2) ** (1 / 3) / p["au"] - 1
        for h, p in PLANETS
        if h["mass"] and p["periodD"] and p["au"] and p["from"][0] in OURS
    ]
    assert len(off) > 1000
    assert np.mean(np.abs(off) < 0.05) > 0.98


def test_a_host_in_the_tiles_is_the_same_star_there():
    among = [h for h in HOSTS if h["key"]]
    assert len(among) > 100
    for h in among[:40]:
        ids = np.fromfile(SPACE / "tiles" / f"{h['key']}.ids.bin", startiles.IDENTITY)
        assert str(ids["id"][h["row"]]) == h["gaia"]
        assert ids["flags"][h["row"]] & startiles.HAS_PLANET
