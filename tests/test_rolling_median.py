"""The specification for rolling_median (Tool 1, Exercise 3).

Study tier: SUPPORTING

Approach and trade-offs:
    Every case is checked against a slow, obviously correct reference that sorts each
    window from scratch. The fast version must agree with it on fixed and random
    inputs; one slow test sets the speed bar. Read this file before the function.

Every test runs against both implementations in the module: the simple one that sorts
each window (CORE change C1) and the fast one that keeps the window sorted (C2). Both
must agree with the slow reference below. The ``xfail`` marker that held these tests
until the function existed was removed on 2026-12-14 with C1.
"""

import random
import statistics
import time

import pytest

from starsearch.algorithms.rolling_median import rolling_median, rolling_median_by_sorting

IMPLEMENTATIONS = [rolling_median_by_sorting, rolling_median]


@pytest.fixture(params=IMPLEMENTATIONS, ids=lambda f: f.__name__)
def impl(request):
    return request.param


def reference_rolling_median(values, window):
    """Slow and obviously correct. The fast version must agree with this."""
    half = window // 2
    result = []
    for i in range(len(values)):
        lo = max(0, i - half)
        hi = min(len(values), i + half + 1)
        result.append(float(statistics.median(values[lo:hi])))
    return result


def test_worked_example_from_the_docstring(impl):
    assert impl([1, 5, 2, 8, 3], 3) == [3.0, 2.0, 5.0, 3.0, 5.5]


def test_window_of_one_returns_the_values(impl):
    assert impl([4.0, 9.0, 2.5], 1) == [4.0, 9.0, 2.5]


def test_empty_input_gives_empty_output(impl):
    assert impl([], 5) == []


def test_single_value(impl):
    assert impl([7], 5) == [7.0]


def test_constant_values_stay_constant(impl):
    assert impl([2.0] * 20, 7) == [2.0] * 20


def test_result_is_floats_of_the_same_length(impl):
    result = impl([3, 1, 2, 5, 4, 6], 3)
    assert len(result) == 6
    assert all(isinstance(x, float) for x in result)


def test_one_spike_does_not_move_the_median(impl):
    values = [10.0] * 11
    values[5] = 1000.0
    assert impl(values, 5) == [10.0] * 11


def test_window_wider_than_the_data(impl):
    values = [5, 1, 4, 2, 3]
    assert impl(values, 99) == [3.0] * 5


def test_input_is_not_modified(impl):
    values = [3, 1, 2]
    impl(values, 3)
    assert values == [3, 1, 2]


@pytest.mark.parametrize("window", [0, -1, 2, 10])
def test_window_must_be_positive_and_odd(impl, window):
    with pytest.raises(ValueError):
        impl([1, 2, 3], window)


@pytest.mark.parametrize("seed", range(5))
def test_agrees_with_the_reference_on_random_data(impl, seed):
    rng = random.Random(seed)
    n = rng.randint(1, 200)
    window = rng.choice([1, 3, 5, 11, 51])
    values = [rng.uniform(-100, 100) for _ in range(n)]
    assert impl(values, window) == pytest.approx(reference_rolling_median(values, window))


def test_handles_repeated_values(impl):
    rng = random.Random(42)
    values = [rng.choice([1, 2, 3]) for _ in range(300)]
    assert impl(values, 9) == pytest.approx(reference_rolling_median(values, 9))


@pytest.mark.parametrize("window", [1.0, "3", True])
def test_window_must_be_an_int(impl, window):
    with pytest.raises(ValueError):
        impl([1, 2, 3], window)


@pytest.mark.parametrize("seed", range(3))
def test_fast_and_sorting_versions_agree_exactly(seed):
    rng = random.Random(100 + seed)
    values = [rng.choice([rng.gauss(1.0, 0.01), 1.0, 0.5]) for _ in range(2_000)]
    for window in (1, 3, 101, 1_999, 4_001):
        assert rolling_median(values, window) == rolling_median_by_sorting(values, window)


@pytest.mark.slow
def test_is_fast_enough_for_a_real_light_curve():
    """A TESS light curve has roughly 20,000 points per sector; we allow ten times that.

    The slow reference took about 15 seconds when this test was written, three times
    the limit. Sorting every window from scratch is the reason.
    Run with: python -m pytest -m slow
    """
    rng = random.Random(0)
    values = [rng.gauss(1.0, 0.01) for _ in range(200_000)]
    start = time.perf_counter()
    result = rolling_median(values, 1001)
    elapsed = time.perf_counter() - start
    assert len(result) == len(values)
    assert elapsed < 5.0, f"took {elapsed:.1f}s; the limit is 5s"
