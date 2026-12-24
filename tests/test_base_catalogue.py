"""Tests for the map's base catalogue, the VSX cross-match and the build output.

Study tier: PLUMBING

The inputs in tests/data/base_catalogue/ are small extracts of the real sources, made
on 2026-12-14: 26 AT-HYG v4.0 rows (famous stars, three Gliese stars, eight random Gaia
stars, three stars outside the selection and the Sun), the Gaia DR3, Hipparcos (I/311)
and VSX rows for them, and TIC temperatures by HIP number.
"""

import csv
import json
import math
from pathlib import Path

import pytest

from starsearch.data import athyg, gaia, vizier
from starsearch.data.tic import TicStar
from starsearch.mapdata import base_catalogue as bc
from starsearch.mapdata import build, crossmatch, spectral_type

DATA = Path(__file__).parent / "data" / "base_catalogue"


def _tic(hip, teff, tic_id=None, vmag=None):
    fields = dict.fromkeys(TicStar.__dataclass_fields__)
    fields.update(
        tic_id=tic_id or 9_000_000 + hip,
        version="20190415",
        ra=0.0,
        dec=0.0,
        teff=teff,
        hip=hip,
        vmag=vmag,
    )
    return TicStar(**fields)


@pytest.fixture(scope="module")
def stars():
    rows = list(athyg.read_rows(DATA / "athyg_v40_sample.csv"))
    gaia_rows = gaia.parse_csv((DATA / "gaia_dr3_sample.csv").read_text())
    hip = {
        int(r["HIP"]): (float(r["Plx"]), float(r["e_Plx"]))
        for r in vizier.parse_tsv((DATA / "hip2_sample.tsv").read_text())
    }
    teff = json.loads((DATA / "tic_teff_by_hip_sample.json").read_text())
    tic_by_hip = {int(h): [_tic(int(h), t)] for h, t in teff.items()}
    table = spectral_type.parse_table((DATA.parent / "mamajek_extract.txt").read_text())
    coverage = {9_000_000 + 14576: [18, 58]}  # Algol (HIP 14576), sectors as on MAST
    result = bc.build(rows, gaia_rows, hip, tic_by_hip, {}, coverage, table)
    crossmatch.match(result, vizier.parse_tsv((DATA / "vsx_sample.tsv").read_text()))
    return {s.name: s for s in result}


def test_selection_keeps_near_and_naked_eye_stars_only(stars):
    assert "Sol" not in stars
    assert all(s.near or s.naked_eye for s in stars.values())
    assert len(stars) == 22  # 26 sample rows minus the Sun and three far, faint stars


@pytest.mark.parametrize(
    "name,ly,klass",
    [
        # Rigel was "sure" until 2026-12-24. Against Gaia, Hipparcos turned out to need 0.56 mas
        # more error than it prints; with that, Rigel's 863 light years is good to 17%.
        ("Rigel", 863, "rough"),
        ("Deneb", 1412, "rough"),
        ("Betelgeuse", 498, "rough"),
        ("Polaris", 433, "sure"),
        ("Sirius", 9, "sure"),
    ],
)
def test_famous_distances_and_classes(stars, name, ly, klass):
    s = stars[name]
    assert round(s.dist_pc * bc.LY_PER_PC) == ly
    assert s.dist_class == klass


def test_gaia_wins_for_nearby_faint_stars_and_hipparcos_for_the_brightest(stars):
    assert stars["Proxima Centauri"].dist_source == "Gaia DR3"
    assert stars["Sirius"].dist_source.startswith("Hipparcos")


def test_distance_range_brackets_the_distance(stars):
    s = stars["Deneb"]
    assert s.dist_lo_pc < s.dist_pc < s.dist_hi_pc


def test_temperature_sources_in_order(stars):
    assert stars["Proxima Centauri"].teff_source == "Gaia DR3 GSP-Phot"
    assert stars["Vega"].teff_source.startswith("TIC")
    assert stars["Vega"].tic_id == 9_000_000 + 91262


def test_sirius_falls_back_to_an_estimate_from_its_spectral_type(stars):
    # In this sample Sirius has no Gaia row, no colour and no TIC row (the live build
    # finds its TIC row by position), so only its spectral type (A0m...) is left:
    # A0V in the dwarf sequence is 9,700 K.
    sirius = stars["Sirius"]
    assert sirius.teff_k == 9700.0
    assert sirius.teff_is_estimate
    assert sirius.teff_source.startswith("estimate from spectral type")


def test_light_curve_flag_follows_coverage(stars):
    if stars["Algol"].tic_id == 9_000_000 + 14576:
        assert stars["Algol"].has_light_curve and stars["Algol"].tess_sectors == "18;58"
    assert not stars["Vega"].has_light_curve and stars["Vega"].tess_sectors == ""


def test_pick_tic_prefers_the_closest_v_magnitude():
    a, b = _tic(1, 5000, 11, vmag=9.0), _tic(1, 6000, 12, vmag=5.1)
    assert bc.pick_tic([a, b], 5.0) is b
    assert bc.pick_tic([], 5.0) is None


def test_pick_tic_by_position_respects_radius_and_brightness():
    base = dict.fromkeys(TicStar.__dataclass_fields__)
    near = TicStar(**{**base, "tic_id": 1, "version": "", "ra": 10.0, "dec": 0.0})
    far = TicStar(**{**base, "tic_id": 2, "version": "", "ra": 10.01, "dec": 0.0})
    faint = TicStar(**{**base, "tic_id": 3, "version": "", "ra": 10.0, "dec": 0.0, "tmag": 12.0})
    assert bc.pick_tic_by_position([far, near], 10.0, 0.0, -1.0, 0.0) is near
    assert bc.pick_tic_by_position([faint, far], 10.0, 0.0, -1.0, 0.0) is None


def test_vsx_labels(stars):
    assert stars["Algol"].vsx_type == "EA/SD"
    assert stars["Betelgeuse"].vsx_name == "alf Ori"
    assert stars["Proxima Centauri"].vsx_oid is None  # fainter than the VSX download


def test_galactic_coordinates_of_a_known_star(stars):
    # Rigel: l = 209.24, b = -25.25 (to two decimals)
    assert stars["Rigel"].glon_deg == pytest.approx(209.24, abs=0.01)
    assert stars["Rigel"].glat_deg == pytest.approx(-25.25, abs=0.01)


@pytest.mark.parametrize(
    "plx,err,klass",
    [
        (10.0, 1.0, "sure"),
        (10.0, 1.01, "rough"),
        (3.0, 1.0, "rough"),
        (2.99, 1.0, "unknown"),
        (None, 1.0, "unknown"),
        (5.0, 0.0, "unknown"),
        (-1.0, 0.5, "unknown"),
    ],
)
def test_distance_class_boundaries(plx, err, klass):
    assert bc.distance_class(plx, err) == klass


def test_choose_parallax_prefers_smaller_relative_error():
    g = bc.Parallax(10.0, 0.5, "Gaia DR3")
    h = bc.Parallax(10.2, 0.3, "Hipparcos")
    assert bc.choose_parallax(g, h) is h
    assert bc.choose_parallax(None, bc.Parallax(-1.0, 0.1, "x")) is None


def test_far_end_is_open_when_the_error_exceeds_the_parallax():
    assert bc.distance_range_pc(1.0, 2.0)[1] is None


def test_teff_formula_matches_the_sun_and_rejects_extremes():
    assert bc.teff_from_bv(0.65) == pytest.approx(5800, abs=60)
    assert bc.teff_from_bv(3.0) is None
    assert bc.bv_from_colour(1.0, "T") == pytest.approx(0.85)


def test_abs_mag_error():
    assert bc.abs_mag_error(10.0, 1.0) == pytest.approx(5 / math.log(10) * 0.1)


def test_ids_are_parsed_exactly():
    assert bc._i("4666498154837086208") == 4666498154837086208
    assert bc._i("") is None and bc._i("abc") is None


def test_crossmatch_radius_grows_with_motion():
    assert crossmatch.search_radius_arcsec(0, 0) == 10.0
    assert crossmatch.search_radius_arcsec(4000, 0) == pytest.approx(110.0)


def test_magnitude_check_only_for_visual_bands():
    assert not crossmatch.magnitudes_agree(5.0, "8.0", "V")
    assert crossmatch.magnitudes_agree(5.0, "8.0", "K")
    assert crossmatch.magnitudes_agree(5.0, "", "V")


def test_write_outputs(stars, tmp_path):
    build.write_outputs(list(stars.values()), tmp_path, {"product": "test"})
    rows = list(csv.DictReader((tmp_path / "base_catalogue.csv").open()))
    assert len(rows) == len(stars)
    assert {"dist_class", "plx_over_err", "teff_source", "vsx_type", "glon_deg"} <= rows[0].keys()
    manifest = json.loads((tmp_path / "manifest.json").read_text())
    assert manifest["outputs"]["base_catalogue.csv"]["rows"] == len(stars)
    notice = (tmp_path / "NOTICE.txt").read_text()
    for credit in ("Gaia Catalogue of Nearby Stars", "Bright Star Catalogue", "Exoplanet Archive"):
        assert credit in notice  # the licences changed with the sources on 2026-12-23
    assert "CC BY-NC 3.0 IGO" in notice


def test_gaia_query_uses_only_validated_integers():
    with pytest.raises(ValueError):
        gaia.dr3_rows(["1; DROP TABLE x"], post=lambda u, b: b"")
    assert gaia.adql_for([5, 7]).endswith("WHERE source_id IN (5,7)")


def test_vizier_parser_and_mirror_fallback():
    text = "#c\nA\tB\n \t \n-\t-\n1\tx\n2\ty\n"
    assert vizier.parse_tsv(text) == [{"A": "1", "B": "x"}, {"A": "2", "B": "y"}]
    calls = []

    def get(url):
        calls.append(url)
        if "cds.unistra" in url:
            raise OSError("down")
        return text.encode()

    rows, url = vizier.query({"-source": "X"}, get)
    assert len(rows) == 2 and "cfa.harvard" in url and len(calls) == 2


def test_vsx_request_is_kept_small():
    with pytest.raises(ValueError):
        vizier.vsx_brighter_than(15)


def test_no_temperature_from_a_colour_too_red_to_trust():
    table = [{"bp_rp": 4.0, "teff": 2800.0}, {"bp_rp": 5.2, "teff": 2400.0}]
    teff = bc._teff_from_gaia_colour
    assert teff({"bp_rp": "4.6"}, 15.0, table) == pytest.approx(2600.0)
    assert teff({"bp_rp": "5.0"}, 15.0, table) is None
