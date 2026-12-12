"""Rolling median: Tool 1, Exercise 3.

This file is Wasim's to write by hand. The tests in tests/test_rolling_median.py are
the specification.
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
