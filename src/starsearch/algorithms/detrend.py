"""Remove slow drift from a light curve by dividing it by a rolling median (Tool 1, Exercise 4).

Study tier: CORE
Learning map: docs/learning/LEARNING_MAP.md (row: detrend)

What to understand:
    - A TESS light curve drifts slowly for reasons that have nothing to do with the star.
      The rolling median of a long window follows that drift and ignores anything much
      faster, so dividing by it leaves the star's own variation around 1.0.
    - The window decides what counts as drift. Variation much faster than the window is
      kept; variation much slower is removed; in between it is distorted. A short event
      (a transit, a flare) is kept whole while it covers less than half the window.
    - A window must never reach across a gap in time: the light on the far side of a gap
      belongs to a different stretch of observing, often at a different level. So the
      curve is cut into pieces at every gap and each piece is treated alone.

Why it is written this way:
    - It reuses ``rolling_median`` (C2) for each piece instead of writing a new sliding
      window. The only new ideas are where to cut, how long the window is, and dividing.
    - Divide, not subtract: the result is relative flux, so a 1% dip reads 0.99 on a
      bright star and a faint one alike, which is what comparing stars needs.
    - The window is given in days, because drift and stars vary in time, not in points.
      It becomes an odd number of points using the median step between readings: TESS
      has other cadences than 2 minutes, and the median ignores the few long steps.
    - Default ``window_days=2.0`` (1,441 points at 2 minutes). Measured on 2026-12-16 with
      synthetic sines (tests/test_detrend.py): a sine whose period is at most a sixth of
      the window keeps its amplitude to within about 12%, so periods up to about 8 hours
      survive, and events shorter than a day pass whole; variation over 8 days keeps
      about 8%. A TESS orbit is about 13 days, so 2 days still follows drift within an
      orbit. The price: stars that vary over about 1 to 8 days are distorted or removed.
      Choose a longer window for those, and keep C4's period range in step with it.
    - Default ``max_gap_days=0.5``: longer than the holes left by dropping flagged
      points, shorter than the break near the middle of a sector while TESS sends its
      data to Earth.
    - Points with a missing (NaN) or infinite time or flux are left out of the trend and
      come back as NaN, so the output lines up with the input index for index.

Alternatives considered:
    - A polynomial fit to each piece: one smooth curve, but its degree is a hard choice
      (too low misses drift, too high bends at the ends), and least squares is pulled
      towards every dip and flare unless outliers are clipped and the fit repeated.
    - A spline: follows drift of any shape, but the knot spacing is the same window
      choice in disguise, and it is pulled by dips unless clipped and refitted.
    - A Savitzky-Golay filter: a least-squares polynomial in each window, so it keeps
      curved shapes better than a median, but like a mean it is dragged by dips and
      flares, and it needs evenly spaced points, which flagged points break.
    - A biweight: a robust average that, like the median, ignores outliers but uses
      more of the data, so its trend is less noisy. It is iterated in every window,
      which is several times the code and the cost for a small gain at this stage.

Check yourself:
    1. Why divide by the trend rather than subtract it, and what unit is the result in?
    2. With the default 2-day window, which of these survive, and why: a 3-hour transit,
       a sine with a 6-hour period, a sine with a 5-day period?
    3. Why must a window never reach across a gap? Use the example in ``detrend``'s
       docstring to say which trend value would change if it did.
    4. A straight-line ramp is removed exactly in the middle of a piece but not at its
       ends. Why, and how big is what is left at the very first point?
    5. What does ``detrend`` cost in time and space for n points and a window of w
       points, and where does each factor come from?
"""

from __future__ import annotations

import math
from numbers import Real

import numpy as np
from numpy.typing import ArrayLike

from starsearch.algorithms.rolling_median import rolling_median


def _positive_days(name: str, value: object) -> float:
    if isinstance(value, bool) or not isinstance(value, Real):
        raise ValueError(f"{name} must be a number of days, got {value!r}")
    if not math.isfinite(value) or value <= 0:
        raise ValueError(f"{name} must be positive and finite, got {value!r}")
    return float(value)


def _window_in_points(steps: np.ndarray, window_days: float) -> int:
    """The odd number of points nearest to ``window_days`` at the usual step."""
    if steps.size == 0:
        return 1
    points = round(window_days / float(np.median(steps)))
    return points + 1 if points % 2 == 0 else points


def _pieces(steps: np.ndarray, max_gap_days: float) -> list[tuple[int, int]]:
    """Start and stop (exclusive) of each run of points with no step over the limit."""
    starts = [0, *(np.flatnonzero(steps > max_gap_days) + 1).tolist()]
    stops = [*starts[1:], steps.size + 1]
    return list(zip(starts, stops, strict=True))


def detrend(
    time: ArrayLike,
    flux: ArrayLike,
    window_days: float = 2.0,
    max_gap_days: float = 0.5,
) -> tuple[np.ndarray, np.ndarray]:
    """Divide a light curve by its rolling median, never letting a window cross a gap.

    Steps: drop unusable points (NaN or infinite time or flux); cut the rest into
    pieces wherever one time is more than ``max_gap_days`` after the one before; turn
    ``window_days`` into an odd number of points w using the median step; take the
    rolling median of each piece with ``rolling_median`` (windows cut off at the ends of
    each piece); divide.

    Example with ``window_days=3`` and ``max_gap_days=2``. The readings are a day apart,
    so w = 3, and the step from 5 to 10 is a gap::

        time      0    1    2    3    4    5  |  10   11   12   13
        flux     10   10   15    5   10   10  |  20   30   40   50
        trend    10   10   10   10   10   10  |  25   30   40   45
        result  1.0  1.0  1.5  0.5  1.0  1.0  | 0.8  1.0  1.0  1.11

    The rise and the dip on the left do not move the trend. The ramp on the right is
    removed exactly in the middle and only partly at the ends, where the window is cut.

    Args:
        time: Times in days, increasing, as a 1-D array or list. Not modified.
        flux: Fluxes at those times, same length, positive where usable. Not modified.
        window_days: The full window width in days. Must be positive and finite.
        max_gap_days: The longest step between readings that is not a gap.

    Returns:
        ``(detrended, trend)``, float64 arrays the length of the input. ``trend`` is the
        rolling median and ``detrended`` is ``flux / trend``, around 1.0. Both are NaN
        where the input point was unusable. Empty input gives two empty arrays. A piece
        shorter than the window gets a trend close to its own median, so it is only
        normalised; a piece of one point gets exactly 1.0.

    Raises:
        ValueError: If ``time`` and ``flux`` are not 1-D and the same length; if
            ``window_days`` or ``max_gap_days`` is not a positive, finite number (a
            bool is refused); if the usable times do not strictly increase; or if any
            trend value is zero or below, since dividing by it has no meaning.

    Complexity:
        Time: O(n w) in the worst case for n points and a window of w points, from
        ``rolling_median`` on each piece (the pieces add up to n points). Everything
        else (the steps, the gaps, the median step, the division) is O(n).
        Space: O(n) for the usable copies and the results, plus O(w) inside
        ``rolling_median``.
    """
    time = np.asarray(time, dtype=np.float64)
    flux = np.asarray(flux, dtype=np.float64)
    if time.ndim != 1 or time.shape != flux.shape:
        raise ValueError("time and flux must be 1-D arrays of the same length")
    window_days = _positive_days("window_days", window_days)
    max_gap_days = _positive_days("max_gap_days", max_gap_days)

    usable = np.isfinite(time) & np.isfinite(flux)
    steps = np.diff(time[usable])
    if np.any(steps <= 0):
        raise ValueError("time must increase from one usable point to the next")
    window = _window_in_points(steps, window_days)

    usable_flux = flux[usable]
    usable_trend = np.empty_like(usable_flux)
    for start, stop in _pieces(steps, max_gap_days):
        usable_trend[start:stop] = rolling_median(usable_flux[start:stop].tolist(), window)
    if np.any(usable_trend <= 0):
        raise ValueError("the trend must be above zero to divide by it")

    trend = np.full(flux.shape, np.nan)
    trend[usable] = usable_trend
    return flux / trend, trend
