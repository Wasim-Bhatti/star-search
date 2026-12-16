"""The specification for detrend: removing slow drift from a light curve (CORE change C3).

Study tier: SUPPORTING

Approach and trade-offs:
    Every behaviour is pinned by a test, and the fast function must agree with a slow,
    obviously correct reference below that walks out from each point one step at a
    time and stops at a gap or after half a window. The window length is a real
    trade-off, so the tests state it in numbers: a slow ramp is removed (exactly away
    from the ends, within a stated bound at the ends), a sine much faster than the
    window keeps its amplitude to within 15%, and a sine much slower than the window
    is mostly removed. Read this file before the function.
"""

import math
import random
import statistics
from itertools import pairwise
from pathlib import Path

import numpy as np
import pytest

from starsearch.algorithms.detrend import detrend
from starsearch.data.tess import read_light_curve

SAMPLE = Path(__file__).parent / "data" / "tic25155310_s0001_sample_lc.fits"
TEN_MINUTES = 10 / 1440  # days; a coarser step than TESS's 2 minutes keeps the tests quick


def reference_detrend(time, flux, window_days, max_gap_days):
    """Slow and obviously correct. The fast version must agree with this.

    Usable points are those with a finite time and flux. The window in points is the
    odd number nearest to window_days divided by the median step between usable
    points. Each usable point's trend is the median of itself and up to half a window
    of usable neighbours on each side, walking outwards and stopping at any step longer
    than max_gap_days. Unusable points get NaN.
    """
    usable = [i for i in range(len(time)) if math.isfinite(time[i]) and math.isfinite(flux[i])]
    steps = [time[b] - time[a] for a, b in pairwise(usable)]
    window = round(window_days / statistics.median(steps)) if steps else 1
    if window % 2 == 0:
        window += 1
    half = window // 2
    trend = [math.nan] * len(time)
    for k, i in enumerate(usable):
        chosen = [k]
        left = k
        while left > 0 and k - left < half and steps[left - 1] <= max_gap_days:
            left -= 1
            chosen.append(left)
        right = k
        while right < len(usable) - 1 and right - k < half and steps[right] <= max_gap_days:
            right += 1
            chosen.append(right)
        trend[i] = statistics.median(flux[usable[c]] for c in chosen)
    detrended = [flux[i] / trend[i] for i in range(len(time))]
    return detrended, trend


def amplitude(values):
    return float(np.max(values) - np.min(values))


def test_worked_example_from_the_docstring():
    time = [0, 1, 2, 3, 4, 5, 10, 11, 12, 13]
    flux = [10, 10, 15, 5, 10, 10, 20, 30, 40, 50]
    detrended, trend = detrend(time, flux, window_days=3, max_gap_days=2)
    assert trend.tolist() == [10, 10, 10, 10, 10, 10, 25, 30, 40, 45]
    assert detrended.tolist() == pytest.approx([1, 1, 1.5, 0.5, 1, 1, 0.8, 1, 1, 50 / 45])


def test_window_never_reaches_across_a_gap():
    # Across the gap, the windows at positions 2 and 3 would hold 2, 3, 10 and 3, 10, 20,
    # and their medians would be 3 and 10. Inside each piece they are 2.5 and 15.
    time = [0, 1, 2, 10, 11, 12]
    flux = [1, 2, 3, 10, 20, 30]
    _, trend = detrend(time, flux, window_days=3, max_gap_days=5)
    assert trend.tolist() == [1.5, 2, 2.5, 15, 20, 25]


def test_a_step_no_longer_than_the_gap_limit_is_not_a_gap():
    time = [0, 1, 2, 7, 8, 9]  # one step of exactly 5
    flux = [1, 2, 3, 10, 20, 30]
    _, trend = detrend(time, flux, window_days=3, max_gap_days=5)
    assert trend.tolist() == [1.5, 2, 3, 10, 20, 25]


def test_flat_line_stays_flat():
    time = np.arange(500) * TEN_MINUTES
    detrended, trend = detrend(time, np.full(500, 1234.5))
    assert detrended.tolist() == [1.0] * 500
    assert trend.tolist() == [1234.5] * 500


def test_slow_ramp_is_removed_exactly_away_from_the_ends():
    """A symmetric window on a straight line has the centre point as its median.

    At the ends the window is cut off, so its middle lies inwards of the point: at most
    a quarter of a window away, which bounds what is left of the ramp there.
    """
    window_days, slope = 2.0, 3.0  # flux units per day
    time = np.arange(0, 10, TEN_MINUTES)
    flux = 1000 + slope * time
    detrended, _ = detrend(time, flux, window_days=window_days)
    inside = (time > window_days / 2) & (time < time[-1] - window_days / 2)
    assert np.abs(detrended[inside] - 1).max() < 1e-12
    edge_bound = slope * (window_days / 4 + TEN_MINUTES) / flux.min()
    assert np.abs(detrended[~inside] - 1).max() <= edge_bound
    assert np.abs(detrended[~inside] - 1).max() > edge_bound / 2  # the leftover is real


@pytest.mark.parametrize("periods_per_window", [8.5, 11.3, 14.7])
def test_fast_sine_on_a_slow_ramp_keeps_its_amplitude_within_15_percent(periods_per_window):
    """Measured on 2026-12-16: from six periods per window upwards, a sine keeps between
    0.89 and 1.11 of its amplitude. The ratios here are deliberately not whole numbers:
    a window of a whole number of periods keeps a sine exactly, which would hide the error.
    """
    window_days = 2.0
    period = window_days / periods_per_window
    time = np.arange(0, 12, TEN_MINUTES)
    sine = 0.005 * np.sin(2 * np.pi * time / period)
    flux = 1000 * (1 + 0.002 * time + sine)
    detrended, _ = detrend(time, flux, window_days=window_days)
    inside = (time > window_days) & (time < time[-1] - window_days)
    kept = amplitude(detrended[inside] - 1) / amplitude(sine[inside])
    assert 0.85 <= kept <= 1.15, f"kept {kept:.3f} of the amplitude"


def test_variation_much_slower_than_the_window_is_mostly_removed():
    """The other side of the trade-off: a star that varies over 8 days looks flat to a
    2-day window. Measured on 2026-12-16: about 8% of the amplitude is left."""
    window_days = 2.0
    time = np.arange(0, 24, TEN_MINUTES)
    sine = 0.005 * np.sin(2 * np.pi * time / (4 * window_days))
    detrended, _ = detrend(time, 1000 * (1 + sine), window_days=window_days)
    inside = (time > window_days) & (time < time[-1] - window_days)
    assert amplitude(detrended[inside] - 1) < 0.15 * amplitude(sine[inside])


def test_a_short_dip_is_kept_whole():
    """A dip covering less than half the window does not move the median."""
    time = np.arange(0, 6, TEN_MINUTES)
    flux = np.full(time.size, 500.0)
    in_dip = (time > 3) & (time < 3 + 3 / 24)  # three hours, 1% deep
    flux[in_dip] *= 0.99
    detrended, trend = detrend(time, flux, window_days=2.0)
    assert trend.tolist() == [500.0] * time.size
    assert detrended[in_dip] == pytest.approx(0.99)


def test_nan_points_are_skipped_and_come_back_as_nan():
    time = np.arange(40, dtype=float)
    flux = 100 + np.sin(time)
    flux[[3, 17]] = np.nan
    time[25] = np.nan
    detrended, trend = detrend(time, flux, window_days=5, max_gap_days=3)
    bad = [3, 17, 25]
    assert np.isnan(detrended[bad]).all() and np.isnan(trend[bad]).all()
    good = np.isfinite(time) & np.isfinite(flux)
    clean_detrended, clean_trend = detrend(time[good], flux[good], window_days=5, max_gap_days=3)
    assert detrended[good].tolist() == clean_detrended.tolist()
    assert trend[good].tolist() == clean_trend.tolist()


def test_infinite_flux_is_treated_like_nan():
    detrended, trend = detrend([0, 1, 2], [5.0, np.inf, 5.0], window_days=3)
    assert np.isnan(detrended[1]) and np.isnan(trend[1])
    assert detrended[[0, 2]].tolist() == [1.0, 1.0]


def test_empty_input_gives_empty_output():
    detrended, trend = detrend([], [])
    assert detrended.shape == trend.shape == (0,)


def test_all_nan_input_gives_all_nan_output():
    detrended, trend = detrend([0.0, 1.0], [np.nan, np.nan])
    assert np.isnan(detrended).all() and np.isnan(trend).all()


def test_a_single_point_is_its_own_trend():
    detrended, trend = detrend([7.0], [42.0])
    assert trend.tolist() == [42.0] and detrended.tolist() == [1.0]


def test_a_piece_shorter_than_the_window_gets_its_own_median_as_a_flat_trend():
    # Five points one day apart with a 99-day window: every window holds the whole piece.
    _, trend = detrend([0, 1, 2, 3, 4], [9, 1, 5, 7, 3], window_days=99, max_gap_days=2)
    assert trend.tolist() == [5.0] * 5


def test_a_gap_limit_shorter_than_the_usual_step_leaves_every_point_alone():
    # Readings a day apart and the default half-day limit: every step is a gap.
    detrended, trend = detrend([0, 1, 2, 3, 4], [9, 1, 5, 7, 3], window_days=99)
    assert trend.tolist() == [9, 1, 5, 7, 3]
    assert detrended.tolist() == [1.0] * 5


def test_output_is_float_arrays_of_the_input_length_and_input_is_unchanged():
    time = [0.0, 1.0, 2.0, 3.0]
    flux = [4.0, 5.0, 6.0, 7.0]
    detrended, trend = detrend(time, flux, window_days=3)
    assert detrended.dtype == trend.dtype == np.float64
    assert detrended.shape == trend.shape == (4,)
    assert time == [0.0, 1.0, 2.0, 3.0] and flux == [4.0, 5.0, 6.0, 7.0]
    array = np.array(flux)
    detrend(np.array(time), array, window_days=3)
    assert array.tolist() == flux


@pytest.mark.parametrize(
    "time, flux",
    [([0, 1, 2], [1, 2]), ([[0, 1]], [[1, 2]])],
    ids=["different lengths", "two-dimensional"],
)
def test_time_and_flux_must_be_one_dimensional_and_the_same_length(time, flux):
    with pytest.raises(ValueError, match="1-D"):
        detrend(time, flux)


@pytest.mark.parametrize("name", ["window_days", "max_gap_days"])
@pytest.mark.parametrize("value", [0, -1.0, math.nan, math.inf, True, "2"])
def test_window_and_gap_must_be_positive_finite_numbers(name, value):
    with pytest.raises(ValueError, match=name):
        detrend([0, 1, 2], [1, 2, 3], **{name: value})


@pytest.mark.parametrize("time", [[0, 2, 1], [0, 1, 1]], ids=["backwards", "repeated"])
def test_time_must_increase(time):
    with pytest.raises(ValueError, match="increase"):
        detrend(time, [1, 2, 3])


def test_a_trend_at_or_below_zero_is_refused():
    with pytest.raises(ValueError, match="above zero"):
        detrend([0, 1, 2], [-1.0, -2.0, -3.0], window_days=3)


@pytest.mark.parametrize("seed", range(6))
def test_agrees_with_the_reference_on_random_curves_with_gaps_and_nans(seed):
    rng = random.Random(seed)
    time, t = [], 0.0
    for _ in range(rng.randint(1, 400)):
        t += rng.choice([1.0] * 20 + [2.0, 3.0, 8.0, 30.0])  # mostly regular, a few gaps
        time.append(t)
    flux = [rng.uniform(50, 150) for _ in time]
    for _ in range(len(time) // 20):
        flux[rng.randrange(len(time))] = math.nan
    window_days = rng.choice([1, 3, 7, 21, 101])
    max_gap_days = rng.choice([1.5, 2.5, 5.0])
    expected = reference_detrend(time, flux, window_days, max_gap_days)
    detrended, trend = detrend(time, flux, window_days=window_days, max_gap_days=max_gap_days)
    assert trend.tolist() == pytest.approx(expected[1], nan_ok=True)
    assert detrended.tolist() == pytest.approx(expected[0], nan_ok=True)


def test_runs_on_the_saved_tess_sample():
    """Five hours of real TESS data: shorter than the 2-day window, so it is only
    normalised by its own median, with nothing to tell apart as drift."""
    lc = read_light_curve(SAMPLE.read_bytes(), sector=1, tic_id=25155310)
    detrended, trend = detrend(lc.time, lc.flux)
    assert np.isfinite(detrended).all()
    assert len(detrended) == len(lc.flux) == 150
    assert np.median(detrended) == pytest.approx(1.0, abs=1e-3)
    assert np.abs(detrended - 1).max() < 0.01
