"""Adding the neighbours Gaia missed, without ever drawing one star twice.

Study tier: PLUMBING
"""

import pytest

from starsearch.data import censuses, primary
from test_primary import hip, near


def reyle(seq, ra, dec, plx, **kw):
    row = {"Seq": str(seq), "ObjType": "LM", "ObjName": f"Star {seq} A", "Common": "", "GJ": ""}
    row |= {"RAICRS": str(ra), "DEICRS": str(dec), "Epoch": "2000.0", "pmRA": "0", "pmDE": "0"}
    row |= {"plx": str(plx), "e_plx": "0.5", "r_plx": "2016AJ....152..141B", "HIP": ""}
    row |= {"GaiaEDR3": "", "Vmag": "", "Gmag": "", "GBPmag": "", "GRPmag": "", "SpType": "M5"}
    return row | {"RV": ""} | kw


def join(hips, plx, nears, rows, hip_gaia=None):
    census = censuses.reyle_stars(rows)
    return primary.assemble(hips, plx, nears, hip_gaia or {}, [], [], [], census)


def test_a_missing_neighbour_is_added_with_its_measured_brightness():
    # EZ Aquarii: 293.6 mas, V 12.38, and no parallax from Gaia.
    ez = reyle(26, 339.64, -15.30, 293.6, Vmag="12.38", Common="EZ Aqr A", GJ="GJ 866 A")
    (row,) = join([], {}, [], [ez])
    assert (row["id"], row["label"], row["gl"]) == ("2000026", "EZ Aqr A", "866 A")
    assert float(row["dist"]) == pytest.approx(3.406, abs=0.001)
    assert row["mag"] == "12.38" and row["mag_src"] == "C"


def test_a_star_we_have_is_not_added_again_but_gets_the_better_distance():
    ours = [near(7, 100.0, 20.0, 50.0, 10.0)]
    by_number = reyle(1, 100.0, 20.0, 52.0, GaiaEDR3="7", Gmag="10.0")
    by_place = reyle(1, 100.0, 20.0 + 3 / 3600, 52.0, Gmag="10.4")
    for listed in (by_number, by_place):
        (row,) = join([], {}, ours, [listed])
        assert row["gaia"] == "7" and row["cen_plx"] == "52.0"


def test_one_star_of_ours_answers_for_one_census_star_only():
    # Two halves of a pair 2 arcseconds apart, of which our list has one dot.
    ours = [near(7, 100.0, 20.0, 50.0, 10.0)]
    pair = [
        reyle(1, 100.0, 20.0, 52.0, Gmag="10.0"),
        reyle(2, 100.0, 20.0 + 2 / 3600, 52.0, Gmag="10.5"),
    ]
    assert len(join([], {}, ours, pair)) == 2


def test_a_neighbour_of_another_brightness_is_another_star():
    ours = [near(7, 100.0, 20.0, 50.0, 17.0)]
    assert len(join([], {}, ours, [reyle(1, 100.0, 20.0, 52.0, Vmag="9.0")])) == 2


def test_a_hipparcos_star_the_census_lists_comes_in_even_with_a_poor_parallax():
    rows = join(
        [hip(9, 10.0, 10.0, 9.0)], {9: (50.0, 8.0)}, [], [reyle(1, 10.0, 10.0, 48.0, HIP="HIP 9",
        Vmag="9.0")],
    )  # fmt: skip
    assert [(r["id"], r["cen_plx"]) for r in rows] == [("9", "48.0")]


def test_only_stars_with_a_measured_brightness_are_taken():
    rows = [
        reyle(1, 1.0, 1.0, 99.0, ObjType="BD", Gmag="20"),
        reyle(2, 1.0, 1.0, 99.0, ObjType="Planet", Gmag="20"),
        reyle(3, 1.0, 1.0, 99.0),
    ]
    assert censuses.reyle_stars(rows) == []


def test_a_parallax_the_census_only_copied_does_not_count_twice():
    row = reyle(1, 1.0, 1.0, 99.0, Gmag="9", r_plx="2020yCat.1350....0G")
    assert censuses.reyle_stars([row])[0]["own"] is False


def test_cns5_leaves_brown_dwarfs_out():
    base = {"CNS5": "12151", "GJ": "", "Comp": "", "RAJ2000": "1", "DEJ2000": "1"}
    faint = base | {"plx": "174.04", "e_plx": "1.83", "Gmag": "20.4"}
    assert censuses.cns5_stars([faint]) == []
    assert len(censuses.cns5_stars([faint | {"Gmag": "12.0"}])) == 1
