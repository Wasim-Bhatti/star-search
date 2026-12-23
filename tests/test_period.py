"""What the period search must do, with a slow reference that is right by inspection.

Study tier: SUPPORTING

Approach and trade-offs:
    ``reference_spectrum`` is the definition of a Fourier amplitude written out: for one
    frequency, multiply the curve by a cosine and a sine and add up. ``reference_scatter`` is
    the definition of "how untidy is the fold": sort the points into phase bins with a loop
    and add up squared distances from each bin's mean. Both take one frequency at a time, far
    too slow for ten thousand stars, and there is nothing in them to get wrong. The fast
    versions must agree with them. The rest of the tests are made-up stars whose period we
    chose, of the three kinds that fool a simple search: a smooth pulsator, a pair of stars
    with two unequal eclipses, and a pair with two equal ones, where the honest answer needs
    twice the period the spectrum shouts.
"""

import numpy as np
import pytest

from starsearch.algorithms import period as p

RNG = np.random.default_rng(7)


def sector(days=26.0, gap=(12.6, 13.9)):
    """The times of one TESS sector: every two minutes, with the pause to send data home."""
    t = np.arange(0, days, 2 / 1440)
    return t[(t < gap[0]) | (t > gap[1])]


def eclipsing(t, period, deep=0.4, shallow=0.1, width=0.04):
    phase = (t / period) % 1.0
    dip = lambda c: np.exp(-0.5 * (((phase - c + 0.5) % 1.0 - 0.5) / width) ** 2)  # noqa: E731
    return 1 - deep * dip(0.0) - shallow * dip(0.5)


def reference_spectrum(t, y, freq):
    y = y - y.mean()
    c = sum(v * np.cos(2 * np.pi * freq * x) for x, v in zip(t, y, strict=True))
    s = sum(v * np.sin(2 * np.pi * freq * x) for x, v in zip(t, y, strict=True))
    return 2 * np.hypot(c, s) / len(y)


def reference_scatter(t, y, period, bins):
    members = [[] for _ in range(bins)]
    for x, v in zip(t, y, strict=True):
        members[int((x / period) % 1.0 * bins) % bins].append(v)
    inside = sum(sum((v - np.mean(m)) ** 2 for v in m) for m in members if m)
    return inside / sum((v - np.mean(y)) ** 2 for v in y)


def test_grid_keeps_the_mean_of_each_slot_and_leaves_gaps_empty():
    t = np.array([0.0, 0.001, 0.02])
    values, seen = p.to_grid(t, np.array([1.0, 3.0, 5.0]), step=0.01)
    assert values.tolist() == [2.0, 0.0, 5.0]
    assert seen.tolist() == [True, False, True]


def test_spectrum_agrees_with_the_definition():
    t = np.arange(0, 6, 0.02)
    y = 1 + 0.1 * np.sin(2 * np.pi * t / 0.7) + RNG.normal(0, 0.02, len(t))
    values, seen = p.to_grid(t, y, step=0.02)
    freq, amp = p.spectrum(values, seen, step=0.02)
    grid_t = np.arange(len(values)) * 0.02
    for k in (3, 40, 211, 700):
        assert amp[k] == pytest.approx(reference_spectrum(grid_t, y, freq[k]), rel=1e-6)


def test_scatter_agrees_with_the_definition():
    t = np.sort(RNG.uniform(0, 10, 400))
    y = np.sin(2 * np.pi * t / 1.3) + RNG.normal(0, 0.1, 400)
    for trial in (0.4, 1.3, 2.6, 7.0):
        assert p.fold_scatter(t, y, trial, 20) == pytest.approx(
            reference_scatter(t, y, trial, 20), rel=1e-9
        )


# A period is known to about period / (cycles seen x signal over noise). At 12 days a sector shows
# two cycles, so 3 percent is what the data hold; below about 9 days, 1 percent.
@pytest.mark.parametrize(
    ("true", "within"), [(0.08, 0.01), (0.61, 0.01), (2.87, 0.01), (8.4, 0.01), (12.0, 0.03)]
)
def test_finds_the_period_of_a_smooth_pulsator(true, within):
    t = sector()
    y = 1 + 0.01 * np.sin(2 * np.pi * t / true) + RNG.normal(0, 0.004, len(t))
    found = p.find_period(t, y)
    assert found.period_d == pytest.approx(true, rel=within)
    assert found.convincing


@pytest.mark.parametrize("true", [0.42, 2.867, 5.9])
def test_unequal_eclipses_give_the_whole_orbit(true):
    t = sector()
    found = p.find_period(t, eclipsing(t, true) + RNG.normal(0, 0.005, len(t)))
    assert found.period_d == pytest.approx(true, rel=0.005)


def test_equal_eclipses_are_reported_at_the_shorter_period():
    # Nothing in the light can tell the two halves apart, so claiming the double would be a guess.
    t = sector()
    y = eclipsing(t, 1.7, deep=0.3, shallow=0.3) + RNG.normal(0, 0.005, len(t))
    assert p.find_period(t, y).period_d == pytest.approx(0.85, rel=0.005)


def test_noise_alone_convinces_nobody():
    t = sector()
    for _ in range(20):
        assert not p.find_period(t, 1 + RNG.normal(0, 0.003, len(t))).convincing


def test_a_slow_drift_is_not_called_a_period():
    t = sector()
    y = 1 + 0.02 * (t / 26) ** 2 + RNG.normal(0, 0.002, len(t))
    assert not p.find_period(t, y).convincing


def test_slow_drift_does_not_stretch_a_period():
    # Found on real stars: folded at 14.9 days, a 3.7-day star with drift looks neater than at 3.7,
    # as two cycles can hold any slow change. A longer period must repeat before it is believed.
    t = sector()
    y = 1 + 0.01 * np.sin(2 * np.pi * t / 3.73) + 0.012 * np.sin(2 * np.pi * t / 41 + 1)
    found = p.find_period(t, y + RNG.normal(0, 0.001, len(t)))
    assert found.period_d == pytest.approx(3.73, rel=0.02)


def test_no_answer_is_longer_than_the_longest_period_it_says_it_looks_for():
    t = sector()
    for true in (12.5, 15.0, 20.0):
        found = p.find_period(t, 1 + 0.01 * np.sin(2 * np.pi * t / true))
        assert found is None or found.period_d <= p.LONGEST_D


@pytest.mark.parametrize("n", [0, 1, 50])
def test_too_little_data_gives_no_answer(n):
    t = np.linspace(0, 1, n)
    assert p.find_period(t, np.ones(n)) is None


def test_a_perfectly_flat_star_gives_no_answer():
    assert p.find_period(sector(), np.ones(len(sector()))) is None
