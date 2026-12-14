# Walkthrough C2: the rolling median, keeping the window sorted

CORE change C2, written 2026-12-14 by an agent, **not yet reviewed by Wasim**. Read C1's
walkthrough (`2026-12-14-rolling_median_by_sorting.md`) first.
Code: `src/starsearch/algorithms/rolling_median.py`, the function `rolling_median`
(15 lines of code, plus its docstring). It reuses `_check_window` and
`_median_of_sorted` from C1.
Tests: `tests/test_rolling_median.py` runs every case on both versions, checks that they
agree exactly on 2,000 random points with five window sizes, and times this one on
200,000 points (`python -m pytest -m slow`).

## What changed and why

C1 sorts every window from scratch: about 17 seconds for 200,000 points with a window
of 1,001, against a limit of 5. This change keeps **one** sorted list for the current
window and repairs it as the window slides, instead of rebuilding it. Measured on
2026-12-14: 0.14 seconds for 200,000 points, about 120 times faster than C1 on the same
size of input.

## Read the code in this order

1. The first two lines after the checks: `ordered` starts as the sorted window for
   position 0 (positions 0 to h).
2. The loop: for each new position i, which position leaves the window (i − h − 1) and
   which arrives (i + h).
3. `del ordered[bisect_left(ordered, values[leaving])]`: find the leaving value in the
   sorted list by binary search, and delete it.
4. `insort(ordered, values[arriving])`: find where the arriving value belongs by binary
   search, and insert it there.
5. The median is read off the middle of `ordered`, exactly as in C1.

## The idea in plain words

Picture the window as a sorted row of cards. When the window slides one step, exactly
one card leaves (the oldest reading) and at most one arrives (the next reading). The
other cards do not change and stay in order. So instead of shuffling and re-sorting all
1,001 cards, take out the one that is leaving and slide the new one into its place in
the row. Finding a card's place in a sorted row is quick: open the row in the middle,
see whether you need to go left or right, halve again. That is **binary search**, and
Python's `bisect` module does it.

## The mathematics

Let W(i) be the multiset of values in the window at position i. For an interior step,

  W(i) = W(i − 1) − {x₍ᵢ₋ₕ₋₁₎} + {x₍ᵢ₊ₕ₎},

with the removal skipped while i − h − 1 < 0 (the window is still growing at the left
edge) and the insertion skipped once i + h ≥ n (it is shrinking at the right edge). The
loop keeps `ordered` equal to W(i) in sorted order at every step, so its middle element
is the median.

Binary search on a sorted list of k items takes at most ⌈log₂(k + 1)⌉ comparisons: for
k = 1,001, ten. Deleting or inserting in a Python list then shifts the entries after
that point by one place, which is a single memory move of up to k pointers.

## A worked example on paper

values = 1, 5, 2, 8, 3, window = 3, h = 1. Start with the window for i = 0, positions
0 to 1: `ordered` = [1, 5], median 3.0.

| i | leaving position (value) | arriving position (value) | `ordered` after | median |
| --- | --- | --- | --- | --- |
| 1 | −1 (none yet) | 2 (2) | [1, 2, 5] | 2.0 |
| 2 | 0 (1) | 3 (8) | [2, 5, 8] | 5.0 |
| 3 | 1 (5) | 4 (3) | [2, 3, 8] | 3.0 |
| 4 | 2 (2) | 5 (past the end) | [3, 8] | 5.5 |

Result: 3.0, 2.0, 5.0, 3.0, 5.5, the same as C1, as it must be.

## Time and space

- **Time: O(n · w) in the worst case.** Each of the n steps does two binary searches,
  O(log w), plus one deletion and one insertion, each shifting up to w entries, O(w). The
  O(w) part is a C-level memory copy, so in practice each step costs far less than a
  sort, which is why 200,000 points take 0.14 seconds. A structure with O(log w) updates
  (two heaps, or a balanced tree) would make the theory O(n log w); see "Alternatives
  considered" in the module docstring for why we did not need it.
- **Space: O(w)** for the one sorted window, plus O(n) for the result.

## Answers to "check yourself" (in the module docstring)

1. **Why a median?** See C1's walkthrough.
2. **The window at index 0 for window = 5:** positions 0 to 2, three values; here
   `ordered` starts as exactly those three, sorted.
3. **Cost:** C1 is O(n w log w), from re-sorting n windows of w values. C2 is O(n w) in
   the worst case, from shifting list entries on each delete and insert, with only
   O(log w) comparisons per step; the shifting is a fast memory copy.
4. **Removal before insertion, and equal values?** The code removes first, so the list
   never holds more than w values. If the leaving and arriving values are equal, the
   order does not matter: `bisect_left` finds *a* copy of the leaving value, and every
   copy of an equal number is interchangeable, so the multiset in the window is the same
   either way. What matters is that the value deleted is equal to the leaving value,
   which is why the search is for that exact value.
5. **Mean of the middle two:** as in C1; with this algorithm it still happens only at
   the edges, where `ordered` holds fewer than w values.

## Try this to see what breaks

Change `bisect_left` to `bisect_right` in the deletion. `bisect_right` returns the
position *after* the last copy of the value, so the line deletes the wrong card (the next
larger value), or fails with an `IndexError` when the leaving value is the largest. Run
`python -m pytest tests/test_rolling_median.py -k "repeated or agree"` and read which
tests catch it. Then explain, in one sentence, why `insort` (which is `insort_right`) is
still fine for insertion.

## How it connects to Star Search

A TESS sector has about 20,000 points per star, and the first public map needs a few
thousand stars cleaned. At C1's speed that is about two seconds per star; at C2's, about
a hundredth of a second. Drift removal (C3) will call this function.
