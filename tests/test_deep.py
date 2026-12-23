"""The outer universe: packing, distances and names, checked against worked numbers.

Study tier: PLUMBING
"""

import numpy as np
import pytest

from starsearch.mapdata import deep


def test_packing_loses_less_than_a_pixel():
    rng = np.random.default_rng(1)
    glon, ly = rng.uniform(0, 360, 5000), 10 ** rng.uniform(1.0, 11.0, 5000)
    g2, d2 = deep.decode(deep.encode(glon, ly))
    assert np.abs((g2 - glon + 180) % 360 - 180).max() < 0.0056
    assert np.abs(d2 / ly - 1).max() < 0.0002


def test_a_value_the_file_cannot_hold_is_refused():
    with pytest.raises(ValueError):
        deep.encode([10.0], [5.0])
    with pytest.raises(ValueError):
        deep.encode([10.0], [float("nan")])


def test_distance_today_from_redshift():
    # Planck 2018: redshift 0.1 is 1.42 billion light years away today, redshift 1 is 11.1.
    near, far = deep.comoving_ly([0.1, 1.0])
    assert near == pytest.approx(1.42e9, rel=0.01)
    assert far == pytest.approx(1.108e10, rel=0.01)
    assert deep.comoving_ly_exact(0.1) == pytest.approx(near, rel=1e-5)


def test_distance_from_modulus():
    # Andromeda: 24.4 magnitudes is 10^5.88 parsecs, 2.47 million light years. It is coming
    # towards us, so no correction for stretching space is made.
    assert deep.modulus_to_ly(24.4, -300) == pytest.approx(2.474e6, rel=0.001)


def test_names():
    assert deep.tidy_name("NGC_0253") == "NGC 253"
    assert deep.tidy_name("MESSIER_031") == "Messier 31"
    assert deep.tidy_name("2MASX_J00") == ""


def test_the_desi_question_is_built_only_from_known_words():
    q = deep.desi_query("GALAXY", 0.2, 1.6, 25)
    assert "zwarn=0" in q and "random_id < 25" in q and "glat between 54 and 58" in q
    with pytest.raises(ValueError):
        deep.desi_query("STAR'; drop", 0, 1)
