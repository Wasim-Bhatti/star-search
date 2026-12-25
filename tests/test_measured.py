"""Black holes and clusters that somebody has measured: the sums, against published answers.

Study tier: SUPPORTING

Approach and trade-offs:
    The rows are Gaia's own (``tests/data/gaia_dr4_black_holes.csv``, asked of the archive on
    2026-12-25). The answers they are checked against come from the discovery papers, written years
    earlier from other data, so an error in our reading of the columns cannot hide.
"""

import csv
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
    got = measured.cluster_numbers(["Other", "Melotte 22", "Odd"], listed)
    assert got == {"half": [0, 8.8, 0], "age": [0, 8.08, 0], "suns": [0, 980.0, 0]}
