# Walkthrough C1: the rolling median, by sorting every window

CORE change C1, written 2026-12-14 by an agent, **not yet reviewed by Wasim**.
Code: `src/starsearch/algorithms/rolling_median.py`, the functions `_check_window`,
`_median_of_sorted` and `rolling_median_by_sorting` (17 lines of code, plus docstrings).
Tests: `tests/test_rolling_median.py` (every test runs on this function too).

## What changed and why

The function `rolling_median` was a stub that raised `NotImplementedError`, and its 19
specification tests were marked "expected to fail". This change writes the simplest
correct version, under the name `rolling_median_by_sorting`, and removes the "expected
to fail" marker. It is the version you can check by eye, and the one the fast version
(C2) is measured against.

## Read the code in this order

1. `_check_window`: what a valid window is (a positive odd int) and what `half` means.
2. `_median_of_sorted`: the median of an already sorted list.
3. `rolling_median_by_sorting`: the loop.
4. Then the tests' `reference_rolling_median`, which is the same idea written with
   Python's `statistics.median`. Ask yourself why the two must agree.

## The idea in plain words

A light curve drifts slowly: the spacecraft warms and cools, the star's spots rotate
into view. On top of that drift sit the things we care about: a planet's dip, an
eclipse, a flare. To see them we need the "usual level" at every moment, and then we
divide by it.

The usual level at a moment is the **middle value of the readings around it**. Take
the readings in a window centred on that moment, put them in order, and pick the one in
the middle. That is the median. A dip or a spike sits at one end of the ordered list, so
it hardly moves the middle, as long as it covers less than half the window.

At the very start and end of the data the window cannot reach as far as it would like,
so it simply holds fewer readings. With an even number of readings there is no single
middle, so we take the mean of the two middle ones.

## The mathematics

For values x₀ … x₍ₙ₋₁₎ and an odd window w, let h = ⌊w/2⌋. The window for position i is
the positions from max(0, i − h) to min(n − 1, i + h). If that window, sorted, is
y₀ ≤ y₁ ≤ … ≤ y₍ₖ₋₁₎, then

- median = y₍ₖ₋₁₎/₂ when k is odd,
- median = (y₍ₖ/₂₎₋₁ + y₍ₖ/₂₎) / 2 when k is even.

k is even only near the edges, when the window is cut off.

## A worked example on paper

values = 1, 5, 2, 8, 3 and window = 3, so h = 1.

| i | window positions | values in window | sorted | median |
| --- | --- | --- | --- | --- |
| 0 | 0 to 1 | 1, 5 | 1, 5 | (1 + 5) / 2 = 3.0 |
| 1 | 0 to 2 | 1, 5, 2 | 1, 2, 5 | 2.0 |
| 2 | 1 to 3 | 5, 2, 8 | 2, 5, 8 | 5.0 |
| 3 | 2 to 4 | 2, 8, 3 | 2, 3, 8 | 3.0 |
| 4 | 3 to 4 | 8, 3 | 3, 8 | (3 + 8) / 2 = 5.5 |

Result: 3.0, 2.0, 5.0, 3.0, 5.5, which is the test `test_worked_example_from_the_docstring`.

Now put a spike in: 10, 10, 1000, 10, 10 with window 3. At i = 2 the sorted window is
10, 10, 1000 and the median is 10. The spike is invisible to the baseline. A mean would
give 340.

## Time and space

- **Time: O(n · w log w).** There are n windows. Each holds up to w values, and sorting
  w values costs about w log w comparisons. With n = 200,000 and w = 1,001 that is about
  2 × 10⁹ steps: on this machine 20,000 points took 1.7 seconds, so 200,000 would take
  about 17 seconds, three times the speed test's limit. That is why C2 exists.
- **Space: O(w)** for one sorted copy of the window at a time, plus O(n) for the result.

## Answers to "check yourself" (in the module docstring)

1. **Why a median and not a mean?** The median depends only on which value is in the
   middle once the window is sorted. A dip pushes a few values to the bottom of the
   order, but as long as fewer than half the window is in the dip the middle value is
   still a normal reading. A mean adds the dip's depth into the average, so the baseline
   sinks into the very dip we want to measure.
2. **For window = 5, which positions does the window cover at index 0?** h = 2, so
   positions 0 to 2: three values. The window loses the two positions that would be
   before the start.
3. **Cost of each version?** This one: O(n w log w), from n windows times a sort of w
   values. The fast one (C2): O(n w) in the worst case, from n steps each doing two
   binary searches (log w) and one deletion and one insertion that each move up to w
   list entries; in practice those moves are a single fast memory copy.
4. **(About C2: see its walkthrough.)**
5. **Why the mean of the middle two, and when?** An even number of values has two
   middles and no single one; their mean is the standard convention (and what
   `statistics.median` does). It happens here only at the edges, where the window is cut
   off.

## Try this to see what breaks

Change `hi = min(n, i + half + 1)` to `hi = min(n, i + half)`. The window loses its
right-hand end. Run `python -m pytest tests/test_rolling_median.py -k sorting`: the
worked example fails first. Work out by hand which median changes at i = 1.

## How it connects to Star Search

Tool 1 divides each light curve by its rolling median to remove drift (change C3,
"drift removal"). With TESS's two-minute cadence, a window of 1,001 points spans 2,002
minutes, about 33 hours: long enough to follow slow drift, short enough to leave a
few-hour transit alone. Choosing that window is part of C3.
