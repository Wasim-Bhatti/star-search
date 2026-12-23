"""What a fingerprint must hold, and what "nearest" must mean, each with a slow reference.

Study tier: SUPPORTING

Approach and trade-offs:
    ``reference_harmonics`` fits each wave to the folded curve by the textbook sums, one
    reading at a time, which is right by inspection. ``reference_nearest`` compares every star
    with every other in two loops and sorts the whole list. Both are far too slow for thousands
    of stars. The fast versions must give the same answers. The other tests are properties
    a fair fingerprint must have: the same star seen from a different starting moment, or a
    fainter copy of it, is still the same star; a curve turned upside down is not.
"""

import numpy as np
import pytest

from starsearch.algorithms import fingerprint as fp

RNG = np.random.default_rng(11)
T = np.arange(0, 26, 5 / 1440)


def sawtooth(t, period, amp=0.02, late=0.0):
    """Quick up, slow down, as a pulsating star does."""
    phase = ((t - late) / period) % 1.0
    return 1 + amp * np.where(phase < 0.2, phase / 0.2, (1 - phase) / 0.8) - amp / 2


def reference_harmonics(t, y, period, k):
    y = y - sum(y) / len(y)
    c = sum(v * np.cos(2 * np.pi * k * x / period) for x, v in zip(t, y, strict=True))
    s = sum(v * np.sin(2 * np.pi * k * x / period) for x, v in zip(t, y, strict=True))
    return 2 * c / len(y), 2 * s / len(y)


def reference_nearest(table, count):
    answers = []
    for i, a in enumerate(table):
        others = sorted(
            (sum((x - y) ** 2 for x, y in zip(a, b, strict=True)) ** 0.5, j)
            for j, b in enumerate(table)
            if j != i
        )
        answers.append(others[:count])
    return answers


def test_waves_agree_with_the_definition():
    t = T[:2000]
    y = sawtooth(t, 1.3) + RNG.normal(0, 0.002, len(t))
    for k in (1, 2, 3):
        c, s = reference_harmonics(t, y, 1.3, k)
        assert fp.wave(t, y, 1.3, k) == pytest.approx(complex(c, s), rel=1e-9)


def test_a_plain_wave_has_no_shape():
    f = fp.fingerprint(T, 1 + 0.01 * np.sin(2 * np.pi * T / 0.9), 0.9)
    assert f.log_period == pytest.approx(np.log10(0.9))
    assert f.log_amplitude == pytest.approx(np.log10(0.02), abs=0.01)
    assert abs(complex(f.second_x, f.second_y)) < 0.01
    assert abs(complex(f.third_x, f.third_y)) < 0.01


@pytest.mark.parametrize("late", [0.11, 0.4, 0.77])
def test_when_we_started_looking_does_not_matter(late):
    a = fp.fingerprint(T, sawtooth(T, 0.8), 0.8)
    b = fp.fingerprint(T, sawtooth(T, 0.8, late=late), 0.8)
    assert b == pytest.approx(a, abs=0.02)


def test_upside_down_is_a_different_shape():
    y = sawtooth(T, 0.8)
    a, b = fp.fingerprint(T, y, 0.8), fp.fingerprint(T, 2 - y, 0.8)
    assert a.log_amplitude == pytest.approx(b.log_amplitude, abs=0.01)
    assert abs(complex(a.second_x - b.second_x, a.second_y - b.second_y)) > 0.3


def test_an_eclipse_and_a_wave_of_the_same_size_are_told_apart():
    phase = (T / 2.0) % 1.0
    dip = 1 - 0.1 * np.exp(-0.5 * ((phase - 0.5) / 0.03) ** 2)
    a = fp.fingerprint(T, dip, 2.0)
    b = fp.fingerprint(T, 1 + 0.05 * np.sin(2 * np.pi * T / 2.0), 2.0)
    assert a.log_amplitude == pytest.approx(b.log_amplitude, abs=0.05)
    assert abs(complex(a.second_x, a.second_y)) > 0.5


def test_nearest_agrees_with_the_slow_way_for_any_size_of_step():
    table = RNG.normal(size=(60, 6))
    want = reference_nearest(table, 10)
    for step in (1, 7, 60, 500):
        who, how_far = fp.nearest(table, 10, step)
        assert who.tolist() == [[j for _, j in row] for row in want]
        np.testing.assert_allclose(how_far, [[d for d, _ in row] for row in want], rtol=1e-9)


def test_nearest_never_names_the_star_itself_even_beside_a_twin():
    table = np.array([[0.0], [0.0], [1.0], [5.0]])
    who, how_far = fp.nearest(table, 2)
    assert who.tolist() == [[1, 2], [0, 2], [0, 1], [2, 0]]
    assert how_far[0].tolist() == [0.0, 1.0]


def test_equally_near_stars_come_in_the_order_they_were_given():
    who, _ = fp.nearest(np.array([[0.0], [1.0], [-1.0], [1.0]]), 2)
    assert who[0].tolist() == [1, 2]


def test_with_few_stars_everyone_else_is_listed():
    who, _ = fp.nearest(np.zeros((3, 2)), 10)
    assert who.shape == (3, 2)


def test_spread_puts_every_number_on_the_same_footing():
    table = np.column_stack([RNG.normal(3, 50, 500), RNG.normal(-1, 0.01, 500)])
    table[0, 0] = 1e6  # one wild value must not squash the rest
    level = fp.same_footing(table)
    middle = np.percentile(level, [25, 75], axis=0)
    np.testing.assert_allclose(middle[1] - middle[0], 1.0)
    assert np.isfinite(fp.same_footing(np.ones((5, 2)))).all()
