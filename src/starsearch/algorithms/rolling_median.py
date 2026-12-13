"""Rolling median of a light curve, used to remove slow drift (Tool 1, Exercise 3).

Study tier: CORE
Learning map: docs/learning/LEARNING_MAP.md (row: rolling_median)

What to understand:
    - A median is a baseline that a single spike, flare or transit dip barely moves.
    - Sliding the window one step changes only two values, so recomputing every
      window from scratch wastes work.

Why it is written this way:
    - Not written yet. The change that writes the function fills this in. The tests in
      tests/test_rolling_median.py are the specification.

Alternatives considered:
    - Rolling mean: faster, but dragged by spikes and by the dips we look for.
    - Sorting each window from scratch: simple, O(n w log w); too slow at 200,000
      points and a window of 1,001.
    - A sorted window kept with bisect, or two heaps: faster; the change records
      which was chosen and why.

Check yourself:
    1. Why a median and not a mean for a light curve's baseline?
    2. What does the window look like at the first and last points?
    3. What is the time complexity of each version, and where does it come from?
"""

from __future__ import annotations

from collections.abc import Sequence


def rolling_median(values: Sequence[float], window: int) -> list[float]:
    """Return the median of a window centred on each value.

    The result has the same length as ``values``. For position ``i`` the window covers
    positions ``i - half`` to ``i + half`` inclusive, where ``half = window // 2``.
    Near the ends, the window is cut off at the edge of the data, so it holds fewer
    values. The median of an even number of values is the mean of the middle two.

    Example with ``window=3``::

        values   1    5    2    8    3
        window  1,5  1,5,2  5,2,8  2,8,3  8,3
        median  3.0  2.0   5.0    3.0   5.5

    Args:
        values: The measurements, in time order. May be empty.
        window: The full window width. Must be a positive odd number.

    Returns:
        One median per input value, as floats.

    Raises:
        ValueError: If ``window`` is less than 1 or is even.

    Complexity:
        Time: (fill this in once it works)
        Space: (fill this in once it works)
    """
    raise NotImplementedError("Tool 1, Exercise 3: write rolling_median by hand.")
