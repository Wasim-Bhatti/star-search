"""Tests for TESS coverage, spectral-type estimates, packing and light-curve files.

Study tier: PLUMBING

Saved inputs: tests/data/mast_caom_sample.json is MAST's real answer on 2026-12-14 for
TIC 25155310 and 261136679; tests/data/mamajek_extract.txt is 20 rows of E. Mamajek's
dwarf sequence (version 2022.04.16) with its header.
"""

import json
from pathlib import Path

import numpy as np
import pytest

from starsearch.data import tess, tess_coverage, tic
from starsearch.mapdata import lightcurve_files, pack, spectral_type

DATA = Path(__file__).parent / "data"


def test_coverage_keeps_only_2_minute_spoc_sectors():
    cov = tess_coverage.parse_response((DATA / "mast_caom_sample.json").read_bytes())
    assert 1 in cov[25155310] and 27 in cov[25155310]
    assert cov[25155310] == sorted(set(cov[25155310]))
    raw = json.loads((DATA / "mast_caom_sample.json").read_text())["data"]
    assert len(raw) > sum(len(v) for v in cov.values())  # 20-second rows dropped


def test_coverage_batches_without_network(monkeypatch):
    monkeypatch.setattr(tess_coverage, "BATCH", 1)
    monkeypatch.setattr(tess_coverage, "PAUSE_S", 0)
    calls = []

    def post(url, body):
        calls.append(body)
        return (DATA / "mast_caom_sample.json").read_bytes()

    assert 25155310 in tess_coverage.observed([25155310, 261136679], post=post)
    assert len(calls) == 2


@pytest.fixture(scope="module")
def table():
    return spectral_type.parse_table((DATA / "mamajek_extract.txt").read_text())


@pytest.mark.parametrize(
    "spect,teff",
    [
        ("A0m...", 9700.0),
        ("A1V", 9300.0),
        ("G2V", 5770.0),
        ("M5Ve", 3060.0),
        ("dM5", 3060.0),
        ("m", 3060.0),
    ],
)
def test_spectral_type_estimates(table, spect, teff):
    assert spectral_type.teff_estimate(spect, table) == pytest.approx(teff)


@pytest.mark.parametrize("spect", ["", "DA2", "C5,4", "WN7", "K12"])
def test_unreadable_types_give_no_estimate(table, spect):
    assert spectral_type.teff_estimate(spect, table) is None


def test_interpolation_between_listed_subtypes(table):
    a0, a2 = spectral_type.teff_estimate("A0V", table), spectral_type.teff_estimate("A2V", table)
    assert a2 < spectral_type.teff_estimate("A1.5V", table) < a0


def test_tic_cone_rejects_bad_positions():
    with pytest.raises(ValueError):
        tic.cone(400.0, 0.0, 0.01, post=lambda u, b: b"")
    with pytest.raises(ValueError):
        tic.cone(10.0, 0.0, 1.0, post=lambda u, b: b"")


def test_pack_round_trip_and_nulls(tmp_path):
    stars = [
        {
            **dict.fromkeys(list(pack.COLUMNS) + list(pack.TEXT)),
            "athyg_id": 7,
            "hip": 32349,
            "tic_id": 322899250,
            "dist_pc": 2.637,
            "dist_class": "sure",
            "near": True,
            "name": "Sirius",
            "gaia_dr3": "4666498154837086208",
        },
        {
            **dict.fromkeys(list(pack.COLUMNS) + list(pack.TEXT)),
            "athyg_id": 8,
            "dist_class": "unknown",
            "near": False,
            "name": "Gl 1B",
        },
    ]
    index = pack.pack(stars, tmp_path, {"m": 1}, "notice")
    assert index["rows"] == 2
    assert pack.read_column(tmp_path, "hip").tolist() == [32349, 0]
    assert pack.read_column(tmp_path, "tic_id")[0] == 322899250
    assert np.isnan(pack.read_column(tmp_path, "tic_id")[1])
    d = pack.read_column(tmp_path, "dist_pc")
    assert d[0] == pytest.approx(2.637, rel=1e-6) and np.isnan(d[1])
    entry = next(c for c in index["columns"] if c["name"] == "dist_class")
    codes = pack.read_column(tmp_path, "dist_class").tolist()
    assert [entry["categories"][c] for c in codes] == ["sure", "unknown"]
    assert pack.read_column(tmp_path, "vsx_type").tolist() == [255, 255]
    text = json.loads((tmp_path / "text.json").read_text())
    assert text["gaia_dr3"][0] == "4666498154837086208"  # 19 digits kept as text
    assert (tmp_path / "NOTICE.txt").read_text() == "notice"


def test_downsample_the_real_sample():
    lc = tess.read_light_curve(
        (DATA / "tic25155310_s0001_sample_lc.fits").read_bytes(), 1, 25155310
    )
    t, f = lightcurve_files.downsample(lc.time, lc.flux, max_points=40)
    assert len(t) <= 40 and t[0] >= 0 and np.all(np.diff(t) > 0)
    assert np.median(f) == pytest.approx(1.0, abs=0.01)


def test_downsample_keeps_short_curves_whole():
    t, f = lightcurve_files.downsample(np.arange(5.0), np.array([2.0, 2, 2, 4, 2]))
    assert t.tolist() == [0, 1, 2, 3, 4] and f.tolist() == [1, 1, 1, 2, 1]


def test_lightcurve_file_layout(tmp_path):
    entry = lightcurve_files.write(tmp_path, 1, 2, np.array([0.0, 1.0]), np.array([1.0, 0.5]), {})
    data = np.fromfile(tmp_path / entry["file"], dtype="<f4")
    assert entry["file"] == "1_s0002.bin" and data.tolist() == [0.0, 1.0, 1.0, 0.5]


FIXTURES = Path(__file__).parent.parent / "web" / "public" / "fixtures" / "map"


def test_front_end_fixtures_are_consistent():
    index = json.loads((FIXTURES / "stars" / "columns.json").read_text())
    assert index["rows"] == 50
    names = json.loads((FIXTURES / "stars" / "text.json").read_text())["name"]
    for star in ("Algol", "Sirius", "Proxima Centauri", "Rigel", "Betelgeuse", "Deneb"):
        assert star in names
    for entry in index["columns"]:
        assert (FIXTURES / "stars" / entry["file"]).stat().st_size == entry["bytes"]
    teff = pack.read_column(FIXTURES / "stars", "teff_k")
    assert teff[names.index("Sirius")] == pytest.approx(9712.0, abs=1)
    curves = json.loads((FIXTURES / "lightcurves" / "index.json").read_text())["curves"]
    for c in curves:
        data = np.fromfile(FIXTURES / "lightcurves" / c["file"], dtype="<f4")
        assert len(data) == 2 * c["n"] and c["n"] <= 2000
    assert json.loads((FIXTURES / "matches.json").read_text())["method_version"].startswith(
        "fixture-illustrative"
    )
