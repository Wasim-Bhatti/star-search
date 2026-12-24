"""Choosing a star's width, and combining the margins, by hand-worked numbers.

Study tier: PLUMBING
"""

import pytest

from starsearch.data import angular
from starsearch.mapdata import widths as w


def test_arcturus_from_its_measured_angle():
    # 21.06 mas (Lacour et al. 2008) at 11.26 parsecs is 25.5 Suns.
    assert w.angular_radius(21.06, 11.26) == pytest.approx(25.5, abs=0.1)


def test_a_measurement_needs_something_behind_it():
    # Nu Ceti: one paper says 5.89 mas; its colours say 1.21, and 5.89 is impossible.
    lone = [(5.89, 0.05, "A")]
    assert w.trusted_diameter(lone, 1.208) is None
    assert w.trusted_diameter(lone, None) is None
    assert w.trusted_diameter(lone, 5.0) == 5.89
    assert w.trusted_diameter([(5.89, 0.05, "A"), (5.7, 0.1, "B")], None) == pytest.approx(5.795)
    # The same paper twice is still one opinion.
    assert w.trusted_diameter([(5.89, 0.05, "A"), (5.88, 0.05, "A")], 1.208) is None


def test_order_of_the_sources():
    everything = dict(flame=2.0, colours_mas=1.0, tic=3.0, derived=4.0)
    assert w.radius(10.0, 0.0, [(1.0, 0.01, "A")], **everything).source == w.MEASURED
    assert w.radius(10.0, 0.0, None, **everything).source == w.FLAME
    assert w.radius(10.0, 0.0, colours_mas=1.0, tic=3.0).source == w.JSDC
    assert w.radius(10.0, 0.0, tic=0.0, derived=4.0).source == w.DERIVED  # the TIC's 0 is "none"
    assert w.radius(None, 0.0, colours_mas=1.0) == w.Sized()  # an angle needs a distance


def test_margins_add_as_squares_and_grow_for_giants():
    assert w.spread(1.0, 1.10) == pytest.approx(1.10)
    assert w.spread(1.10, 1.10) == pytest.approx(1.144, abs=0.001)
    assert w.radius(10.0, 0.0, derived=1.0).factor == pytest.approx(1.08)
    assert w.radius(10.0, 0.0, derived=90.0).factor == pytest.approx(1.28)
    assert w.radius(10.0, 0.30, derived=90.0).factor > 1.40


def test_brightness_margin_counts_the_distance_twice():
    assert w.luminosity(0.10, 6000.0, derived=5.0).factor == pytest.approx(w.spread(1.07, 1.21))
    assert w.luminosity(0.10, 6000.0, flame=5.0).factor == pytest.approx(1.07)


def test_which_measurements_are_read():
    good = {"ID1": "HD 124897", "LDdiam": "21.06", "e_LDdiam": "0.17", "Method": "1"}
    good |= {"BibCode": "2008A&A...485..561L"}
    assert angular.measured([good]) == {124897: [(21.06, 0.17, "2008A&A...485..561L")]}
    refused = [
        good | {"Method": "2"},
        good | {"e_LDdiam": "5"},
        good | {"BibCode": "2009MNRAS.394.1925V"},
        good | {"LDdiam": ""},
        good | {"ID1": "V* R Leo"},
    ]
    assert angular.measured(refused) == {}
