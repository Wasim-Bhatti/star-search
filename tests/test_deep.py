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


def test_the_survey_questions_are_built_only_from_known_words():
    q = deep.desi_query("GALAXY", 0.2, 1.6)
    assert "zwarn=0" in q and "glat between 54 and 58" in q
    s = deep.sdss_query("QSO", 0.8, 5.0)
    assert "zwarning=0" in s and "scienceprimary=1" in s and "glat between 54 and 58" in s
    for ask in (deep.desi_query, deep.sdss_query):
        with pytest.raises(ValueError):
            ask("STAR'; drop", 0, 1)


def test_a_galaxy_in_both_surveys_is_counted_once():
    desi = np.array([[100.0, 55.0, 0.1], [200.0, 56.0, 0.2]])
    sdss = np.array([[100.0, 55.0 + 1 / 3600, 0.1], [100.0, 55.0 + 9 / 3600, 0.1]])
    together = deep.join(desi, sdss)
    assert len(together) == 3  # one arcsecond apart is the same galaxy, nine is another
    assert len(deep.join(desi, np.empty((0, 3)))) == 2


def test_thinning_is_fair_and_the_same_every_time():
    rng = np.random.default_rng(1)
    rows = np.column_stack([rng.uniform(0, 360, 40_000), rng.uniform(54, 58, 40_000)])
    far = np.column_stack([rows, np.full(40_000, 0.9)])
    kept = deep.thinned(far)
    assert len(kept) == pytest.approx(10_000, rel=0.03)
    assert np.array_equal(kept, deep.thinned(far[::-1]))
    assert kept[:, 0].mean() == pytest.approx(180, abs=4)
    assert len(deep.thinned(np.column_stack([rows, np.full(40_000, 0.2)]))) == 40_000


def test_thinning_draws_no_edge():
    # A sudden change in how many we keep would look like a wall in the universe.
    z = np.linspace(0.0, 1.6, 1601)
    share = deep.kept_share(z)
    assert share[0] == 1.0 and share[-1] == 0.25
    assert np.abs(np.diff(share)).max() < 0.005


def test_a_direction_nobody_looked_in_is_reported():
    rng = np.random.default_rng(2)
    glon = rng.uniform(0, 360, 50_000)
    assert deep.uncovered(glon) == []
    assert deep.uncovered(glon[(glon < 96) | (glon >= 100)]) == [[96, 98], [98, 100]]


def test_globular_cluster_names_and_distances():
    listed = {
        "_collections": {"MWglobularclusters": ["NGC104", "Terzan3"]},
        "NGC104": {"ra": 6.024, "dec": -72.081, "distance": 4.52},
        "Terzan3": {"ra": 247.16, "dec": -35.34, "distance": 7.64},
    }
    a, b = deep.globular_clusters(listed)
    assert (a["name"], b["name"]) == ("NGC 104", "Terzan 3")
    assert a["ly"] == pytest.approx(14_742, abs=2) and a["l"] == pytest.approx(305.9, abs=0.05)
