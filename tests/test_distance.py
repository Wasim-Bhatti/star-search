"""The realistic error of a parallax, and which measurement wins, by hand-worked numbers.

Study tier: PLUMBING
"""

import math

import pytest

from starsearch.mapdata import distance as d


def test_an_ordinary_hipparcos_error_gets_the_extra_in_quadrature():
    p = d.hipparcos_parallax(20.0, 0.42, 5, 1.0)
    assert p.error_mas == pytest.approx(0.70)  # 0.42 and 0.56 are a 3-4-5 triangle times 0.14
    assert p.published_mas == 0.42 and not p.disturbed


@pytest.mark.parametrize(
    "solution,goodness,disturbed",
    [
        (5, 0.0, False),
        (5, 80.0, False),  # a poor fit of an ordinary single star behaved well against Gaia
        (15, 1.0, False),  # a wide double that was measured cleanly
        (15, 12.48, True),  # HD 115953: 18% wrong
        (1, -0.05, True),  # G 158-50: 17% wrong; no single-star motion fitted it
        (95, 0.0, True),  # Alpha Centauri B
        (7, 27.4, True),
    ],
)
def test_which_hipparcos_solutions_count_as_disturbed(solution, goodness, disturbed):
    assert d.hipparcos_disturbed(solution, goodness) is disturbed


def test_a_disturbed_error_grows_before_the_extra_is_added():
    p = d.hipparcos_parallax(100.0, 2.0, 15, 12.0)
    assert p.error_mas == pytest.approx(math.hypot(3.0, 0.56)) and p.disturbed


def test_gaia_error_grows_with_a_poor_fit_and_never_shrinks():
    assert d.gaia_factor(None, 10.0) == d.gaia_factor(0.9, 10.0) == 1.3
    # El-Badry 2025, equations 3 and 4, at 10 mas: 1 + 2.73 (1 - exp(-2.77 x 0.4)) = 2.828
    assert d.gaia_factor(1.4, 10.0) == pytest.approx(2.828, abs=0.002)
    assert d.gaia_factor(50.0, 10.0) == pytest.approx(3.73, abs=0.001)
    grid = [d.gaia_factor(1 + k / 20, 30.0) for k in range(200)]
    assert grid == sorted(grid) and min(grid) >= 1.3


def test_the_realistic_error_decides_the_winner_not_the_printed_one():
    gaia = d.gaia_parallax(10.0, 0.30, ruwe=9.0)  # prints 0.30, is really about 1.1
    hip = d.hipparcos_parallax(10.0, 0.60)  # prints 0.60, is really 0.82
    assert d.choose_parallax(gaia, hip) is hip


def test_two_surveys_that_contradict_each_other_are_noticed():
    a, b = d.gaia_parallax(58.98, 0.017), d.hipparcos_parallax(65.24, 0.5)
    assert d.surveys_disagree(a, b)
    assert not d.surveys_disagree(a, d.hipparcos_parallax(60.0, 0.5))
    assert not d.surveys_disagree(a, None)
