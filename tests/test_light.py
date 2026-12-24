"""From stored curves to the two files the map reads, without the network.

Study tier: PLUMBING
"""

import json

import numpy as np

from starsearch.algorithms.period import STEP_D
from starsearch.mapdata import check_periods, light, lightcurve_files


def store(path, flux):
    with path.open("wb") as fh:
        np.savez_compressed(fh, t0_btjd=1325.3, flux=flux.astype("<f4"))


def test_a_stored_curve_is_measured_and_its_gaps_are_left_out(tmp_path):
    t = np.arange(0, 26, STEP_D)
    flux = 1 + 0.01 * np.sin(2 * np.pi * t / 1.7)
    flux[3000:3400] = np.nan
    store(tmp_path / "a.npz", flux)
    r = light.measure(5, 1, tmp_path / "a.npz")
    assert r["points"] == len(t) - 400
    assert abs(r["period_d"] - 1.7) < 0.01
    assert r["convincing"] and len(r["fingerprint"]) == 6
    json.dumps(r)  # every value is one a JSON file can hold


def record(tic, *numbers, convincing=True):
    base = {"tic_id": tic, "sector": 3, "period_d": 1.23456789, "amplitude": 0.0123456}
    return base | {"convincing": convincing, "fingerprint": list(numbers) if numbers else None}


def test_a_star_without_a_convincing_period_is_listed_with_none():
    out = light.features([record(9, convincing=False), record(4, 0.0)])["stars"]
    assert out["9"] == {"period_d": None, "amplitude": None, "sector": 3}
    assert out["4"] == {"period_d": 1.2346, "amplitude": 0.01235, "sector": 3}


def test_matches_leave_out_stars_with_no_fingerprint_and_stars_that_share_light():
    records = [record(1, 0.0), record(2, 0.0), record(3, 1.0), record(4, 5.0), record(5)]
    places = {1: (10.0, 0.0), 2: (10.001, 0.0), 3: (50.0, 20.0), 4: (90.0, -20.0)}
    out = light.matches(records, places)["stars"]
    assert out["1"]["matches"] == [3, 4]  # not 2, which is 4 arcseconds away
    assert sorted(out) == ["1", "2", "3", "4"]
    assert out["1"]["distances"] == sorted(out["1"]["distances"])


def test_a_failed_download_is_reported_and_leaves_nothing_behind(tmp_path, monkeypatch):
    def broken(sector, tic_id):
        raise LookupError("no light curve")

    monkeypatch.setattr(light, "load_light_curve", broken)
    assert "no light curve" in light.fetch_copy(1, 2, tmp_path / "x.npz")
    assert list(tmp_path.iterdir()) == []


def test_comparison_with_published_periods_sorts_each_star_into_one_verdict():
    records = [
        {"tic_id": 1, "period_d": 2.0, "convincing": True},
        {"tic_id": 2, "period_d": 1.0, "convincing": True},
        {"tic_id": 3, "period_d": 0.3, "convincing": True},
        {"tic_id": 4, "period_d": 5.0, "convincing": False},
        {"tic_id": 5, "period_d": 5.0, "convincing": True},
        {"tic_id": 6, "period_d": 5.0, "convincing": True},
    ]
    published = {
        1: ("EA/SD", 2.01), 2: ("ELL", 2.0), 3: ("DSCT", 0.1), 4: ("EA", 5.0), 5: ("SRB", 90.0),
    }  # fmt: skip
    out = check_periods.compare(records, published)
    assert out["all"] == {"same": 1, "half": 1, "other": 1}
    assert out["steady"] == {"same": 1, "half": 1}
    assert out["pairs"] == {"same": 1}


def test_one_repeat_starts_at_the_dimmest_and_spans_the_whole_range():
    t = np.arange(0, 20, STEP_D)
    shape = light.one_repeat(t, 1 + 0.01 * np.cos(2 * np.pi * t / 2.0), 2.0)
    assert len(shape) == 50 and shape[0] == 0 and max(shape) == 255
    assert shape.index(255) in (24, 25, 26)


def test_packed_curves_come_back_within_a_thousandth_of_their_range(tmp_path):
    rng = np.random.default_rng(3)
    curves = []
    for tic in range(1, 46):  # one more than fits in a single file
        flux = 1 + rng.normal(0, 0.01, 100 + tic)
        flux[10:14] = np.nan
        c = {"tic_id": tic, "sector": 2, "t0_btjd": 1300.12345, "step_s": 1800, "flux": flux}
        curves.append(c)
    index = lightcurve_files.write_packed(tmp_path, curves)
    assert sorted(p.name for p in tmp_path.iterdir()) == ["c000.bin", "c001.bin", "index.json"]
    ns = index["curves"]["n"]
    raw = np.frombuffer((tmp_path / "c001.bin").read_bytes(), "<u2")
    assert len(raw) == sum(ns[40:])
    k = 42
    part = raw[sum(ns[40:k]) : sum(ns[40 : k + 1])]
    low, high = index["curves"]["low"][k], index["curves"]["high"][k]
    back = np.where(part == lightcurve_files.GAP, np.nan, low + part / 65534 * (high - low))
    np.testing.assert_allclose(back, curves[k]["flux"], atol=(high - low) / 1000)


def test_thinning_takes_medians_and_keeps_whole_gaps_as_gaps():
    flux = np.array([1.0, 9.0, 2.0, np.nan, np.nan, np.nan, 5.0, np.nan])
    np.testing.assert_array_equal(lightcurve_files.thin(flux, 3), [2.0, np.nan, 5.0])


def test_a_star_lost_in_its_neighbours_glare_is_refused():
    t = np.linspace(0, 27, 5000)
    eclipses = np.where((t % 2.5) < 0.4, 0.2, 1.0)  # as deep as U Cephei's
    assert not light.lost_in_glare(eclipses)
    noise_over_almost_nothing = 1.0 + np.random.default_rng(1).normal(0, 1.2, 5000)
    assert light.lost_in_glare(noise_over_almost_nothing)
