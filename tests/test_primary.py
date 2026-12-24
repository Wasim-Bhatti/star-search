"""The joins that turn five catalogues into one list of stars, on small made-up and real rows.

Study tier: PLUMBING
"""

import math

import pytest

from starsearch.data import primary

PROXIMA = 5853498713190525696


def hip(n, ra, dec, v, **kw):
    row = {"HIP": str(n), "RAICRS": str(ra), "DEICRS": str(dec), "Vmag": str(v), "B-V": "0.6"}
    return row | {"SpType": "G2V", "HD": "", "pmRA": "0", "pmDE": "0"} | kw


def near(source, ra, dec, plx, g, **kw):
    row = {"GaiaEDR3": str(source), "RA_ICRS": str(ra), "DE_ICRS": str(dec), "Plx": str(plx)}
    row |= {"pmRA": "0", "pmDE": "0", "Gmag": str(g), "BPmag": str(g + 1.5), "RPmag": str(g - 1.2)}
    return row | {"RV": "", "Dist50": str(1 / plx)} | kw


def test_bright_star_names_are_read():
    assert primary.parse_bsc_name("21Alp And") == ("21", "Alpha", "And")
    assert primary.parse_bsc_name("33    Psc") == ("33", "", "Psc")
    assert primary.parse_bsc_name("Kap1Scl") == ("", "Kappa1", "Scl")
    assert primary.parse_bsc_name("") == ("", "", "")


def test_iau_line_with_and_without_a_hipparcos_number():
    text = (
        "#comment\n"
        "Barnard's Star    Barnard's Star    GJ 699       V2500 V2500 Oph _    _           9.54  V"
        "  87937      _ 269.454023   4.668288 2017-02-01 \n"
        "Absolutno         Absolutno         XO-5         _     _     Lyn _    _          11.95  G"
        "      _      _ 116.716506  39.094572 2019-12-17 \n"
    )
    got = primary.parse_iau_names(text)
    assert got[0] == {"name": "Barnard's Star", "hip": 87937, "ra": 269.454023, "dec": 4.668288}
    assert got[1]["hip"] is None


def test_v_from_gaia_for_the_sun_and_out_of_range():
    # The Sun: G = -26.90, BP-RP = 0.82 (Casagrande & VandenBerg 2018), V = -26.76.
    assert primary.v_from_gaia(-26.90, 0.82) == pytest.approx(-26.76, abs=0.05)
    assert primary.v_from_gaia(10.0, 6.0) is None


def test_moving_a_position_by_hand():
    # Barnard's Star moves 10.36 arcseconds a year north: 8.75 years is 90.7 arcseconds.
    _, dec = primary.moved(269.45, 4.66, -798.6, 10328.1, 8.75)
    assert (dec - 4.66) * 3600 == pytest.approx(90.37, abs=0.01)
    assert primary.moved(359.9999, 0, 3.6e6, 0, 1)[0] < 2  # past 360 it starts again at 0


def test_one_star_in_two_catalogues_comes_out_once():
    rows = primary.assemble(
        [hip(70890, 217.43, -62.68, 11.01)],
        {70890: (771.64, 2.6)},
        [near(PROXIMA, 217.43, -62.68, 768.07, 8.98), near(99, 10.0, 10.0, 50.0, 12.0)],
        {70890: PROXIMA},
        [], [{"name": "Proxima Centauri", "hip": 70890, "ra": 217.4, "dec": -62.7}], [],
    )  # fmt: skip
    assert [(r["id"], r["gaia"], r["proper"]) for r in rows] == [
        ("70890", str(PROXIMA), "Proxima Centauri"),
        (str(primary.GAIA_ID_BASE), "99", ""),
    ]


def test_a_pair_gaia_did_not_match_is_joined_by_position():
    args = ({1: (50.0, 1.0)}, [near(7, 100.0, 20.0, 50.0, 9.6)], {}, [], [], [])
    assert len(primary.assemble([hip(1, 100.0, 20.0, 10.0)], *args)) == 1
    # 40 arcseconds away it is a different star, and both are kept.
    assert len(primary.assemble([hip(1, 100.0, 20.0 + 40 / 3600, 10.0)], *args)) == 2


def test_far_faint_stars_are_left_out():
    assert primary.assemble([hip(5, 1.0, 1.0, 9.0)], {5: (1.0, 0.5)}, [], {}, [], [], []) == []


def test_a_match_table_that_was_cut_short_is_refused(monkeypatch):
    monkeypatch.setattr(primary, "ARCHIVE_ROW_LIMIT", 2)
    body = b"original_ext_source_id,source_id\n1,11\n2,22\n"
    with pytest.raises(ValueError, match="cut its answer short"):
        primary.hip_to_gaia(lambda _: body)


def test_separation_shrinks_with_declination():
    assert primary.separation_arcsec((10, 60), (11, 60)) == pytest.approx(
        3600 * math.cos(math.radians(60))
    )
    assert primary.separation_arcsec((359.9999, 0), (0.0001, 0)) == pytest.approx(0.72, abs=0.01)


def test_a_bright_star_hipparcos_never_listed_is_found_and_measured_by_gaia():
    bsc = [
        {"HR": "3206", "HD": "68243", "Name": "Gam1Vel", "Vmag": "4.27", "SpType": "B1IV",
         "RAJ2000": "08 09 29.3", "DEJ2000": "-47 20 45"},
        # Chi Cygni at its brightest: Hipparcos has it, far fainter, under the same number.
        {"HR": "7564", "HD": "187796", "Name": "Chi Cyg", "Vmag": "4.23", "SpType": "S7",
         "RAJ2000": "19 50 33.9", "DEJ2000": "+32 54 51"},
    ]  # fmt: skip
    hips = [hip(97629, 297.6414, 32.9141, 7.91, HD="187796")]
    missing = primary.not_in_hipparcos(bsc, hips)
    assert [r["HD"] for r in missing] == ["68243"]
    answer = (
        b"source_id,ra,dec,pmra,pmdec,phot_g_mean_mag,parallax,parallax_error\n"
        b"5519266900766220800,122.372,-47.3452,-6.1,9.9,4.196,2.605,0.123\n"
    )
    (star,) = primary.unlisted(missing, ask=lambda _: answer)
    assert star["label"] == "Gamma1 Vel" and star["gaia"] == 5519266900766220800
    (row,) = primary.assemble([], {}, [], {}, [], [], [], [star])
    assert (row["id"], row["hd"], row["mag"], row["mag_src"]) == ("2203206", "68243", "4.27", "B")
    assert "cen_plx" not in row  # its distance comes from Gaia's own row, with its fit's quality


def test_a_cached_answer_to_another_question_is_refused(tmp_path):
    from starsearch.mapdata.build import keeper

    keep = keeper(tmp_path)
    assert keep("x", lambda: 1, [1, 2]) == 1
    assert keep("x", lambda: 9, [1, 2]) == 1
    with pytest.raises(ValueError, match="another question"):
        keep("x", lambda: 9, [1, 2, 3])
