"""Rolling median of a light curve, used to remove slow drift (Tool 1, Exercise 3).

Study tier: CORE
Learning map: docs/learning/LEARNING_MAP.md (rows: rolling_median_by_sorting, rolling_median)

What to understand:
    - A median is a baseline that a single spike, flare or transit dip barely moves, so
      dividing a light curve by its rolling median removes slow drift and keeps the
      short events we want to find.
    - The window is centred on each point and is cut off at the ends of the data, so the
      first and last few windows are smaller (and may hold an even number of values).
    - Sliding the window one step removes one value and adds one. The fast version keeps
      the window sorted and repairs it with two binary searches per step instead of
      sorting it again.

Why it is written this way:
    - ``rolling_median_by_sorting`` (change C1) sorts every window from scratch. It is
      short enough to check by eye, and it is the baseline the fast version is measured
      against.
    - ``rolling_median`` (change C2) keeps one sorted list for the current window. Each
      step finds where the leaving value is with ``bisect_left`` and deletes it, and finds
      where the arriving value goes with ``insort``. The median is then read from the
      middle of the list. This is the smallest change from C1 that removes the repeated
      sorting, and the deletion and insertion are single memory moves inside Python's
      list, which are fast in practice.
    - Both take and return plain Python lists of floats, as the tests specify, and touch
      no files or network.

Alternatives considered:
    - Rolling mean: O(n) with a running sum, but dragged by spikes and by the dips we
      look for. Wrong tool.
    - Two heaps (a max-heap for the lower half, a min-heap for the upper half) with lazy
      deletion: O(n log w), better in theory, but deleting the leaving value needs a
      second structure to mark it, which roughly triples the code. The sorted list meets
      the speed test with a third of the code.
    - A balanced search tree or ``sortedcontainers.SortedList``: O(n log w), but a new
      dependency or a hand-written tree for a gain we do not need yet.
    - ``scipy.ndimage.median_filter`` or NumPy sliding windows: fast, but they pad or
      reflect at the edges instead of shrinking the window, so they would fail the
      specification at the ends, and they hide the idea we want to understand.

Check yourself:
    1. Why does a median, and not a mean, give a baseline that a transit dip does not
       drag down?
    2. For ``window=5``, which positions does the window cover at index 0, and how many
       values does it hold?
    3. What does each version cost in time for n points and a window of w, and where
       does each factor come from?
    4. In the fast version, why must the leaving value be removed before or after the
       arriving value is inserted, and does the order matter when they are equal?
    5. Why is the median of an even-sized window the mean of the middle two values, and
       when does that case happen here?
"""

from __future__ import annotations

from bisect import bisect_left, insort
from collections.abc import Sequence


def _check_window(window: int) -> int:
    if not isinstance(window, int) or isinstance(window, bool):
        raise ValueError(f"window must be an int, got {window!r}")
    if window < 1 or window % 2 == 0:
        raise ValueError(f"window must be a positive odd number, got {window}")
    return window // 2


def _median_of_sorted(ordered: Sequence[float]) -> float:
    """Median of a non-empty sorted sequence: the middle value, or the mean of the two."""
    k = len(ordered)
    mid = k // 2
    if k % 2:
        return float(ordered[mid])
    return (ordered[mid - 1] + ordered[mid]) / 2.0


def rolling_median_by_sorting(values: Sequence[float], window: int) -> list[float]:
    """Return the median of a window centred on each value, sorting every window.

    The result has the same length as ``values``. For position ``i`` the window covers
    positions ``i - half`` to ``i + half`` inclusive, where ``half = window // 2``, cut
    off at the edges of the data. The median of an even number of values is the mean of
    the middle two.

    Example with ``window=3``::

        values   1    5    2    8    3
        window  1,5  1,5,2  5,2,8  2,8,3  8,3
        median  3.0  2.0   5.0    3.0   5.5

    Args:
        values: The measurements, in time order. May be empty. Not modified.
        window: The full window width. Must be a positive odd number.

    Returns:
        One median per input value, as floats.

    Raises:
        ValueError: If ``window`` is not a positive odd int.

    Complexity:
        Time: O(n w log w) for n values and window w: n windows, each sorted afresh.
        Space: O(w) for the sorted copy of one window, plus O(n) for the result.
    """
    half = _check_window(window)
    n = len(values)
    result = []
    for i in range(n):
        lo, hi = max(0, i - half), min(n, i + half + 1)
        result.append(_median_of_sorted(sorted(values[lo:hi])))
    return result


def rolling_median(values: Sequence[float], window: int) -> list[float]:
    """Return the median of a window centred on each value, keeping the window sorted.

    Same contract, results and errors as :func:`rolling_median_by_sorting`; the tests
    check that the two agree.

    Complexity:
        Time: O(n w) in the worst case for n values and window w. Each step does two
        binary searches, O(log w), and one deletion and one insertion in a Python list,
        each a memory move of up to w references, O(w), done in C. For a TESS sector
        (n = 20,000) and w = 1,001 this is far faster than sorting every window.
        Space: O(w) for the sorted window, plus O(n) for the result.
    """
    half = _check_window(window)
    n = len(values)
    if n == 0:
        return []
    ordered = sorted(values[: min(n, half + 1)])  # the window for position 0
    result = [_median_of_sorted(ordered)]
    for i in range(1, n):
        leaving = i - half - 1  # the position that drops out of the window on the left
        arriving = i + half  # the position that enters it on the right
        if leaving >= 0:
            del ordered[bisect_left(ordered, values[leaving])]
        if arriving < n:
            insort(ordered, values[arriving])
        result.append(_median_of_sorted(ordered))
    return result
