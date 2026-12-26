"""NASA's planets: what is taken from the archive, what is left empty, and how lists are joined.

Study tier: SUPPORTING

Approach and trade-offs:
    The archive fills gaps with rules of thumb, and the easiest mistake is to show those as
    measurements. So most of this is about what must stay empty. The shipped file is checked
    for the promises that the page relies on: a place, a light and a paper for everything.
"""

import json
from pathlib import Path

import numpy as np
import pytest

from starsearch.mapdata import nasaplanets, startiles, systems

DATA = Path(__file__).parent.parent / "web/public/data"
FILE = json.loads((DATA / "space/systems.json").read_text("utf-8"))
HOSTS = FILE["hosts"]
PLANETS = [(h, p) for h in HOSTS for p in h["planets"]]
LINK = "<a refstr=X href=https://ui.adsabs.harvard.edu/abs/{}/abstract target=ref>{}</a>"
SMITH = LINK.format("2024AJ....167...88S", "Smith &amp; Jones 2024")
RULE = "<a refstr=CALCULATED_VALUE href=/docs/pscp_calc.html target=_blank>Calculated Value</a>"
NOWHERE = np.array([[0.0, 0.0, -1.0]])


def row(name="X-1 b", **more):
    return {
        "pl_name": name, "hostname": "X-1", "gaia_dr3_id": "Gaia DR3 77", "glon": "10",
        "glat": "20", "sy_dist": "100", "sy_disterr1": "1", "sy_disterr2": "-2", "sy_vmag": "10",
        "sy_gaiamag": "9.8", "discoverymethod": "Transit", "disc_year": "2020",
        "disc_refname": SMITH, "pl_orbper": "365.25", "pl_orbper_reflink": SMITH,
        "pl_orbsmax": "1.0", "pl_rade": "2.0", "pl_rade_reflink": SMITH,
        "pl_radeerr1": "0.1", "pl_radeerr2": "-0.1", "pl_eqt_reflink": SMITH, "pl_bmasse": "5.0",
        "pl_bmassprov": "Mass", "pl_bmasse_reflink": SMITH, "pl_eqt": "300", "st_teff": "5772",
        "st_mass": "1.0", "st_rad": "1.0", "st_teff_reflink": SMITH, "pl_controv_flag": "0",
    } | more  # fmt: skip


def empty():
    return {"credits": [], "sources": ["old"], "hosts": []}


def join(rows, file=None, near=()):
    return nasaplanets.joined(file or empty(), rows, set(near), NOWHERE)


def test_a_paper_is_named_with_its_code():
    assert nasaplanets.paper(SMITH) == "Smith & Jones 2024, 2024AJ....167...88S"
    assert nasaplanets.paper(RULE) is None


def test_what_a_rule_filled_in_stays_empty():
    guessed = row(pl_rade_reflink=RULE, pl_bmassprov="M-R relationship", pl_bmasse_reflink=RULE)
    (p,) = join([guessed])["hosts"][0]["planets"]
    assert p["radiusEarth"] is None and p["massEarth"] is None
    (p,) = join([row(pl_bmassprov="Msini")])["hosts"][0]["planets"]
    assert p["massEarth"] == 5.0 and p["atLeast"] is True


def test_a_width_that_is_a_guess_stays_empty():
    (p,) = join([row(pl_radeerr2="-0.9")])["hosts"][0]["planets"]
    assert p["radiusEarth"] is None


def test_the_earth_comes_out_as_warm_as_a_dark_ball():
    (p,) = join([row()])["hosts"][0]["planets"]
    assert p["warmK"] == pytest.approx(systems.WARM_AT_EARTH, abs=1)
    (p,) = join([row(discoverymethod="Imaging", pl_eqt="")])["hosts"][0]["planets"]
    assert p["warmK"] is None
    (p,) = join([row(discoverymethod="Imaging", pl_eqt="1300")])["hosts"][0]["planets"]
    assert (p["warmK"], p["warmSeen"]) == (1300, True)


def test_a_star_without_a_sure_place_is_left_out():
    assert join([row(sy_disterr1="40")])["hosts"] == []
    assert join([row(sy_disterr1="", sy_disterr2="")])["hosts"] == []
    assert join([row(sy_disterr1="20")])["hosts"][0]["lyOff"] == 20


def test_an_orbit_that_breaks_keplers_law_loses_its_size():
    (p,) = join([row(pl_orbsmax="0.1")])["hosts"][0]["planets"]
    assert p["au"] is None and p["warmK"] is None and p["periodD"] == 365.25


def test_our_own_numbers_stay_and_nasa_fills_the_gaps():
    ours = {
        "name": "KOI-1.01", "periodD": None, "radiusEarth": 2.2, "massEarth": None, "au": 1.0,
        "warmK": 280.0, "method": "Transit", "year": None, "from": [0],
    }  # fmt: skip
    gone = ours | {"name": "KOI-1.02", "au": 3.0}
    star = {"name": "KOI-1", "gaia": "77", "mass": 1.0, "planets": [ours, gone]}
    file = join([row()], {"credits": [], "sources": ["old"], "hosts": [star]})
    (h,) = file["hosts"]
    (p,) = h["planets"]  # the second is not on NASA's list
    assert (h["name"], p["name"], p["year"]) == ("X-1", "X-1 b", 2020)
    assert (p["radiusEarth"], p["massEarth"], p["periodD"]) == (2.2, 5.0, 365.25)
    assert p["from"][0] == 0 and len(p["from"]) == 2


def test_a_star_keeps_the_name_that_people_know():
    """NASA calls Kepler-90 KOI-351. Nobody would find it by that."""
    ours = {
        "name": "Kepler-90 b", "periodD": 365.25, "radiusEarth": 1.3, "massEarth": None, "au": 1.0,
        "warmK": 280.0, "method": "Transit", "year": None, "from": [0],
    }  # fmt: skip
    star = {"name": "Kepler-90", "gaia": "77", "mass": 1.0, "planets": [ours]}
    rows = [row("KOI-351 b"), row("KOI-351 i", pl_orbper="14.4", pl_orbsmax="0.12")]
    rows = [r | {"hostname": "KOI-351"} for r in rows]
    (h,) = join(rows, {"credits": [], "sources": ["old"], "hosts": [star]})["hosts"]
    assert h["name"] == "Kepler-90"
    assert [p["name"] for p in h["planets"]] == ["Kepler-90 i", "Kepler-90 b"]


def test_a_survey_number_gives_way_to_a_name():
    h = {"name": "KOI-12", "planets": [{"name": "KOI-12 b"}, {"name": "Kepler-448 c"}]}
    nasaplanets.rename(h)
    assert (h["name"], h["planets"][0]["name"]) == ("Kepler-448", "Kepler-448 b")
    h = {"name": "K2-166", "planets": [{"name": "K2-166 b"}, {"name": "EPIC 201615463 c"}]}
    nasaplanets.rename(h)
    assert h["planets"][1]["name"] == "K2-166 c"


def test_planets_of_our_own_stars_are_not_repeated():
    assert join([row()], near=["X-1 b"])["hosts"] == []


def test_a_star_nobody_saw_gets_the_light_of_its_weight():
    known = [
        row(f"K-{i} b", hostname=f"K-{i}", gaia_dr3_id="", st_mass=str(0.2 + i / 50))
        | {"sy_vmag": str(16 - i / 10), "st_teff": str(3000 + 20 * i), "st_rad": "0.2"}
        for i in range(30)
    ]
    dark = row("L-1 b", hostname="L-1", gaia_dr3_id="", sy_vmag="", sy_gaiamag="", st_teff="")
    h = join([*known, dark | {"st_mass": "0.5"}])["hosts"][-1]
    assert h["guess"] == ["M", "heat"] and 8 < h["M"] < 10 and 3200 < h["heat"] < 3500
    assert len(join([*known, dark | {"st_mass": "0.03"}])["hosts"]) == 30


def test_a_dead_star_is_not_drawn_as_a_living_one():
    beat = row("PSR X b", hostname="PSR X", gaia_dr3_id="", sy_vmag="", sy_gaiamag="", st_teff="")
    (h,) = join([beat | {"discoverymethod": "Pulsar Timing", "st_mass": "1.4"}])["hosts"]
    assert (h["dead"], h["guess"]) == ("pulsar", ["M", "heat"]) and h["M"] > 20
    by_name = {h["name"]: h for h in HOSTS}
    assert by_name["PSR B1257+12"]["dead"] == "pulsar"
    # 1.19 Suns and a thousand times fainter than ours: right for a white dwarf.
    ember = by_name["UCAC4 328-061594"]
    assert (ember["dead"], ember["heat"], ember["radius"]) == ("white dwarf", 21650, 0.0064)


def test_everything_that_ships_can_be_drawn_and_traced():
    assert len(PLANETS) > 5000
    last = len(FILE["sources"])
    for h in HOSTS:
        pulsar = h.get("dead") == "pulsar" and h["M"] == nasaplanets.PULSAR_M
        assert h["planets"] and (pulsar or -12 < h["M"] < 20) and 1 < h["ly"] < 1e5
        assert all(0 <= n < last for r in [h, *h["planets"]] for n in r["from"])
        assert h["from"] and all(p["from"] and p["year"] for p in h["planets"])


def test_the_famous_ones_are_there_by_name():
    stars, names = {h["name"] for h in HOSTS}, {p["name"] for _, p in PLANETS}
    assert {"Kepler-90", "Kepler-88", "Kepler-448", "Kepler-13", "YSES 1"} <= stars
    assert {"Kepler-22 b", "Kepler-186 f", "Kepler-452 b", "Kepler-90 i", "HAT-P-11 b"} <= names
    assert len(names) == len(PLANETS) and len(stars) == len(HOSTS)


def test_nothing_that_ships_is_also_on_the_near_list():
    near = json.loads((DATA / "map/planets.json").read_text("utf-8"))["stars"]
    names = {p["name"] for planets in near.values() for p in planets}
    assert not names & {p["name"] for _, p in PLANETS}


def test_every_far_star_in_the_tiles_is_marked_there():
    marked = sum(
        int((np.fromfile(f, startiles.IDENTITY)["flags"] & startiles.HAS_PLANET > 0).sum())
        for f in (DATA / "space/tiles").glob("*.ids.bin")
    )
    assert marked == sum(h["key"] is not None for h in HOSTS)
