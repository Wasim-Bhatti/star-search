"""Black holes and clusters that somebody has measured: the sums, against published answers.

Study tier: SUPPORTING

Approach and trade-offs:
    The rows are Gaia's own (``tests/data/gaia_dr4_black_holes.csv``, asked of the archive on
    2026-12-25). The answers they are checked against come from the discovery papers, written years
    earlier from other data, so an error in our reading of the columns cannot hide.
"""

import csv
import json
from pathlib import Path

import numpy as np
import pytest

from starsearch.mapdata import measured

ROWS = list(csv.DictReader((Path(__file__).parent / "data/gaia_dr4_black_holes.csv").open()))
NEAR = {h["name"]: h for h in measured.near_holes(ROWS)}


def test_only_the_confirmed_ones_are_kept_nearest_first():
    assert list(NEAR) == ["Gaia BH21", "Gaia BH1", "Gaia BH3", "Gaia BH6", "Gaia BH2"]


@pytest.mark.parametrize(
    ("name", "parsecs", "suns", "days"),
    [
        ("Gaia BH1", 480, 9.62, 185.6),  # El-Badry et al. 2023, MNRAS 518, 1057
        ("Gaia BH2", 1160, 8.9, 1277),  # El-Badry et al. 2023, MNRAS 521, 4323
        ("Gaia BH3", 590, 32.7, 4253),  # Gaia Collaboration 2024, A&A 686, L2
    ],
)
def test_it_agrees_with_the_discovery_papers(name, parsecs, suns, days):
    h = NEAR[name]
    assert h["ly"] / 3.26156 == pytest.approx(parsecs, rel=0.03)
    assert h["suns"] == pytest.approx(suns, rel=0.11)
    assert h["days"] == pytest.approx(days, rel=0.04)


def test_the_days_are_counted_from_the_right_one():
    # Closest approach of BH3's star in the discovery paper (its table 2, both kinds of
    # measurement together): Julian day 2458177.39, give or take 0.88.
    assert NEAR["Gaia BH3"]["nearest"] + 2_451_545 == pytest.approx(2_458_177.39, abs=1.8)


def test_the_orbit_is_as_wide_as_gaia_saw_the_star_swing():
    """The size here is from Kepler's law and the weights; Gaia measured the swing on the sky."""
    for r in ROWS:
        name = r["gaia_black_hole_name"].replace("-", " ")
        if name not in ("Gaia BH1", "Gaia BH2", "Gaia BH3"):
            continue
        h = NEAR[name]
        swing = h["au"] * h["suns"] / (h["suns"] + h["star"]) / (h["ly"] / 3.26156) * 1000
        assert swing == pytest.approx(float(r["semi_major_axis"]), rel=0.06)


def test_the_directions_of_an_orbit():
    north, east, out = (measured.SkyCoord(*p, unit="deg").galactic.cartesian.xyz.value
                        for p in [(0, 90), (90, 0), (0, 0)])  # fmt: skip
    flat = measured.orbit_axes(0, 0, 0, 0, 0)  # seen from above: to the north first, then east
    np.testing.assert_allclose(flat, [north, east], atol=1e-9)
    edge = measured.orbit_axes(0, 0, 90, 90, 0)  # edge-on, closest approach at the far side
    np.testing.assert_allclose(edge, [out, -north], atol=1e-9)
    for h in NEAR.values():
        a, b = np.array(h["axes"])
        assert np.dot(a, b) == pytest.approx(0, abs=1e-4)
        assert np.linalg.norm(a) == pytest.approx(1, abs=1e-4)


def test_the_star_beside_it():
    kelvin, wide = measured.star_beside(0.82, 4.67, "")  # the Sun's own colour and brightness
    assert kelvin == pytest.approx(5772, rel=0.03)
    assert wide == pytest.approx(1, rel=0.05)
    assert NEAR["Gaia BH3"]["wide"] == pytest.approx(4.9, rel=0.15)  # its discovery paper
    assert NEAR["Gaia BH21"]["wide"] < 0.03  # a white dwarf
    assert NEAR["Gaia BH6"]["kelvin"] == 28_000  # a stripped star, whose colour cannot say how hot


def _weighed(name, log, up, low, dist="10", ra="0.001", flag="", ref="3,4"):
    return {"Name": name, "logBHMass": log, "E_logBHMass": up, "e_logBHMass": low, "Dist": dist,
            "f_Name": flag, "Refs": ref, "_RA": ra, "_DE": "0"}  # fmt: skip


def test_a_weight_lands_on_the_right_galaxy_or_on_none():
    sky = measured.SkyCoord([0, 1, 2, 3], [0, 0, 0, 0], unit="deg").galactic
    places = (sky.l.deg, sky.b.deg, np.full(4, 32.6e6))
    names = ["NGC 7", "NGC 1278", "PGC 5", "NGC 9"]
    rows = [
        _weighed("NGC0007", "8.00", "0.10", "0.20"),
        _weighed("NGC1277", "9.69", "0.15", "0.15", ra="1.001"),  # its neighbour is not it
        _weighed("IC5", "7.00", "0.1", "0.1", ra="2", dist="40"),  # one far behind
        _weighed("NGC0009", "6.41", "0.29", "6.41", ra="3"),  # "lighter than" is not a weight
    ]
    refs = [{"Ref": "3", "Auth": "Barth et al.", "BibCode": "2009ApJ...690.1031B"}]
    assert measured.weighed_holes(rows, refs, places, names) == [
        [0, 1e8, 0.58, "Barth and others 2009"]
    ]
    assert measured.weighed_holes(
        [_weighed("A", "8", "0", "0", flag="1")] + rows[:1], refs, places, names
    )


def test_clusters_keep_their_place_in_the_list_and_say_0_where_nobody_knows():
    known = {"r50pc": "2.7", "logAge50": "8.08", "MassTot": "980", "e_MassTot": "90"}
    unsure = {"r50pc": "", "logAge50": "", "MassTot": "50", "e_MassTot": "60"}
    listed = measured.open_listed([{"Name": "Melotte_22"} | known, {"Name": "Odd"} | unsure])
    names = ["Other", "Melotte 22", "Odd"]
    got = {k: measured.column(names, listed, k) for k in ("half", "age", "suns")}
    assert got == {"half": [0, 8.8, 0], "age": [0, 8.08, 0], "suns": [0, 980.0, 0]}


def test_an_age_comes_from_the_best_list_and_the_youngest_from_another():
    hunt = {"Old": {"age": 9.58}, "New": {"age": 6.6}, "Alone": {"age": 8.0}, "Few": {"age": 9.0}}
    dias = [{"Cluster": "Old", "logage": "9.859"}, {"Cluster": "New", "logage": "7.11"}]
    cantat = [{"Cluster": "Old", "AgeNN": "9.8"}, {"Cluster": "Few", "AgeNN": "9.2"}]
    names = ["Old", "New", "Alone", "Few", "Nobody", "Trumpler 14"]
    ages, by = measured.aged(names, dias, cantat, hunt)
    assert ages == [9.86, 6.6, 8.0, 9.2, 0, 6.0]
    assert by == [0, 2, 2, 1, 0, 3]


HEAD = (
    "# Cluster RA DEC R_Sun DRSun R_GC DRGC N_RV N_PM Mass DM V Delta_V M/L_V DM/L rc rh,l rh,m"
    " rt rho_c rho_h,m"
)


def test_globular_clusters_are_read_by_column_and_a_changed_table_is_refused():
    line = (
        "NGC_288 13.2 -26.6 8.99 0.09 12.2 0.06 549 2637 9.62e+04 3.7e+03 8.1 0.04 2.2 0.12 3.50"
        " 5.84 8.56 95.2 1.83 1.26"
    )
    got = measured.globular_listed(f"{HEAD}\n{line}\n")
    assert got == {"NGC 288": {"suns": 96_000.0, "core": 11.42, "half": 19.0}}
    with pytest.raises(ValueError, match="have changed"):
        measured.globular_listed(HEAD.replace("rc rh,l", "rh,l rc"))
    assert measured.database_name("Terzan 5") == "Ter 5"
    assert measured.database_name("BH 229") == "HP 1"


def _size(name, flat, off, old="", ra="201.7", dec="-47.5"):
    return {"Cluster": name, "e": flat, "e_e": off, "eH10": old, "_RA": ra, "_DE": dec}


def test_a_shape_needs_a_sure_angle_and_turns_with_the_galaxy():
    sizes = [
        _size("NGC_5139_oCen", "0.064", "0.002", "0.17"), _size("Faint", "0.3", "0.2"),
        _size("NGC_3201", "0.065", "0.007", "0.12"), _size("Loose", "0.1", "0.01"),
        _size("Round", "0.03", "0.005", "0.01"),
    ]  # fmt: skip
    angles = [{"Cluster": s["Cluster"], "PA": "164.0", "e_PA": "1.1"} for s in sizes]
    angles[3]["e_PA"] = "40"
    got = measured.shaped(sizes, angles)
    assert set(got) == {"NGC 5139"}
    # Its long axis lies at 106 degrees from north towards east (Sollima and others 2019 find
    # 100 from how it turns). Galactic north stands 8 degrees west of north at that place.
    assert got["NGC 5139"]["flat"] == 0.17
    assert abs(got["NGC 5139"]["turn"] - 114) < 2


def test_the_shipped_clusters_are_packed_and_flat_as_people_know_them():
    data = Path(__file__).parents[1] / "web" / "public" / "data"
    file = json.loads((data / "space" / "measured.json").read_text(encoding="utf-8"))
    names = json.loads((data / "deep" / "names.json").read_text(encoding="utf-8"))
    old, balls = names["globulars"], file["globulars"]
    core = dict(zip(old, balls["core"], strict=True))
    assert core["Messier 15"] < 0.5 < 10 < core["NGC 288"]
    flat = dict(zip(old, balls["flat"], strict=True))
    assert max(flat, key=flat.get) == "Messier 19"
    age = dict(zip(names["clusters"], file["clusters"]["age"], strict=True))
    # Brogaard and others 2021, from pairs of stars that hide each other: 8.3, give or take 0.3.
    assert 8 < 10 ** age["NGC 6791"] / 1e9 < 8.6
    # Basu and others 2011, from how its stars quake: between 2 and 2.4.
    assert 1.9 < 10 ** age["NGC 6819"] / 1e9 < 2.7


HARRIS = """  Part II:  Metallicity and Photometry

(2) Metallicity [Fe/H]

   ID       [Fe/H] wt  E(B-V) V_HB (m-M)V V_t   M_V,t   U-B   B-V   V-R   V-I  spt   ellip

 NGC 104     -0.72 10   0.04 14.06 13.37  3.95  -9.42   0.37  0.88  0.53  1.14  G4    0.09
 Ko 2               0   0.08 18.60 17.95 17.60  -0.35
 Terzan 3    -0.74  2   0.73 15.92 14.99 12.00  -4.61         1.32
 1636-283    -1.50  1   0.46 16.60 16.02 12.00  -4.02         1.10
  Part III:
"""


def test_metals_are_read_by_column_and_a_cluster_without_stays_without():
    found = measured.with_metals(HARRIS)
    assert found == {"NGC 104": -0.72, "Ter 3": -0.74, "ESO 452-SC11": -1.5}
    with pytest.raises(ValueError, match="columns"):
        measured.with_metals(HARRIS.replace("[Fe/H] wt", "wt [Fe/H]"))


def test_blue_stars_come_from_harris_and_the_three_he_lacks_from_elsewhere():
    found = measured.blue_or_red([{"ID": "NGC 288", "HBR": "0.98"}, {"ID": "Ko 2", "HBR": ""}])
    assert found["NGC 288"] == 0.98 and "Ko 2" not in found
    assert set(measured.ALSO_BLUE) < set(found)


def test_every_globular_cluster_of_messier_has_metals_and_all_but_one_a_count():
    data = Path(__file__).parents[1] / "web" / "public" / "data"
    balls = json.loads((data / "space" / "measured.json").read_text(encoding="utf-8"))["globulars"]
    names = json.loads((data / "deep" / "names.json").read_text(encoding="utf-8"))["globulars"]
    for name, blue, metals in zip(names, balls["blue"], balls["metals"], strict=True):
        if name.startswith("Messier") or name in ("NGC 104", "NGC 5139"):
            assert metals is not None, name
            assert (blue is None) == (name == "Messier 19"), name
