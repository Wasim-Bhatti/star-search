"""Is what we ship true? Outside measurements, and proof that the checks would notice a lie.

Study tier: SUPPORTING

Approach and trade-offs:
    A check that cannot fail is worth nothing, so half of this file puts errors in on purpose:
    each error is one we really shipped once, or a classic of the trade (parsecs for light
    years, a star left out, a period halved), and the check that should catch it must. The
    files are read once and each error is made in a copy, which keeps this under a few
    seconds. A pass mark is never lowered to get a green run; see ``truth/score.py``.
"""

from __future__ import annotations

import copy
import json

import numpy as np
import pytest

from starsearch.truth import score


@pytest.fixture(scope="module")
def shipped() -> score.Shipped:
    return score.Shipped()


@pytest.mark.parametrize("check", score.CHECKS, ids=lambda c: c.__name__)
def test_what_we_ship_agrees_with_outside_measurements(shipped, check):
    result = check(shipped)
    assert result.passed, f"{result.question} {result.answer} {result.note}"


def test_the_public_scorecard_is_what_these_checks_say(shipped):
    """The page can never be rosier than the tests: refresh it with
    ``python -m starsearch.truth.score --write``."""
    assert score.OUTPUT.read_text(encoding="utf-8") == score.as_text(score.scorecard(shipped))


# ---- errors put in on purpose ----------------------------------------------------------


@pytest.fixture
def spoilt(shipped) -> score.Shipped:
    """A copy whose numbers may be changed."""
    s = copy.copy(shipped)
    s.columns = {k: v.copy() for k, v in shipped.columns.items()}
    s.text = {k: list(v) for k, v in shipped.text.items()}
    s.light = copy.deepcopy(shipped.light)
    s.deep = copy.deepcopy(shipped.deep)
    return s


def named(s: score.Shipped, name: str) -> int:
    return s.text["proper"].index(name)


def without(s: score.Shipped, row: int) -> None:
    keep = np.arange(len(s["ra_deg"])) != row
    s.columns = {k: v[keep] for k, v in s.columns.items()}
    s.text = {k: [x for x, ok in zip(v, keep, strict=True) if ok] for k, v in s.text.items()}
    s.join()


def test_a_missing_neighbour_is_noticed(spoilt):
    without(spoilt, spoilt.text["name"].index("EZ Aqr A"))
    result = score.neighbours(spoilt)
    assert not result.passed and "GJ 866" in result.note


def test_alpha_centauri_b_at_its_old_wrong_distance_is_noticed(spoilt):
    spoilt["dist_pc"][named(spoilt, "Toliman")] = 1.2548
    assert not score.near_distances(spoilt).passed


def test_light_years_where_parsecs_belong_are_noticed(spoilt):
    spoilt.columns["dist_pc"] = spoilt["dist_pc"] * 3.26156
    assert not score.near_distances(spoilt).passed


def test_a_name_on_the_wrong_star_is_noticed(spoilt):
    a, b = named(spoilt, "Vega"), named(spoilt, "Altair")
    names = spoilt.text["proper"]
    names[a], names[b] = names[b], names[a]
    result = score.names(spoilt)
    assert not result.passed and "Vega" in result.answer and "Altair" in result.answer


def test_missing_naked_eye_stars_are_noticed(spoilt):
    bright = np.flatnonzero(spoilt["mag"] < 4.0)[:12]
    for k, row in enumerate(bright):
        without(spoilt, int(row) - k)
    assert not score.naked_eye(spoilt).passed


@pytest.mark.parametrize(
    "column,factor,check",
    [
        ("teff_k", 1.08, score.temperatures),
        ("lum_lsun", 1.35, score.brightness),
        ("radius_factor", 0.0, score.margins),
    ],
)
def test_values_that_are_all_a_little_wrong_are_noticed(spoilt, column, factor, check):
    if column.endswith("factor"):  # margins ten times too proud
        for c in ("radius_factor", "lum_factor"):
            spoilt.columns[c] = 1 + (spoilt[c] - 1) / 10
    else:
        spoilt.columns[column] = spoilt[column] * factor
    assert not check(spoilt).passed


def test_worse_estimates_of_width_are_noticed(spoilt):
    spoilt.calibration = copy.deepcopy(spoilt.calibration)
    spoilt.calibration["estimates"]["within_20"] = 0.7
    assert not score.estimated_widths(spoilt).passed


def test_halved_periods_are_noticed(spoilt):
    for star in spoilt.light.values():
        if star["period_d"]:
            star["period_d"] /= 2
    assert not score.periods(spoilt).passed


def test_a_wrong_galaxy_distance_is_noticed(spoilt):
    for m in spoilt.deep["landmarks"]:
        if m["name"] == "Andromeda Galaxy":
            m["ly"] *= 1.1
    result = score.far_places(spoilt)
    assert not result.passed and "Andromeda" in result.answer


def test_a_blank_wedge_is_noticed(spoilt):
    next(x for x in spoilt.deep["layers"] if x["id"] == "web")["uncovered_deg"] = [[96, 98]]
    assert not score.surveyed(spoilt).passed


def test_every_check_has_an_error_that_it_catches():
    text = open(__file__, encoding="utf-8").read().split("# ---- errors")[1]
    for check in score.CHECKS:
        assert f"score.{check.__name__}" in text, f"nothing proves that {check.__name__} can fail"


def test_the_benchmarks_are_the_ones_the_page_names():
    files = {p.name for p in score.BENCHMARKS.glob("*.csv")}
    assert files == {
        "anchors.csv", "bright_stars.csv", "gaia_fgk_benchmark_stars.csv",
        "horizons.csv",  # held by web/src/lib/space/horizons.test.ts and tests/test_moons.py
        "measured_diameters.csv", "star_names.csv", "tess_eclipsing_pairs.csv",
        "within_10_parsecs.csv",
    }  # fmt: skip
    assert json.loads(score.OUTPUT.read_text(encoding="utf-8"))["format"] == "star-search-scorecard"
