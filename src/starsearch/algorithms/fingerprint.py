"""Turn a repeating star into six numbers, and find the stars whose numbers are nearest.

Study tier: CORE
Learning map: docs/learning/LEARNING_MAP.md (rows: fingerprint, nearest)

What to understand:
    - Two light curves cannot be compared point by point: they start at different moments,
      repeat at different speeds and have different gaps. So each is first reduced to a few
      numbers that do not depend on any of that. That short list is the fingerprint.
    - Three things describe a repeat: how long it is (period), how strong (amplitude) and what
      it looks like (shape). A pulsating star climbs fast and fades slowly; a pair of eclipsing
      stars is level with sharp dips; a spotted star is a plain wave.
    - Any repeating shape is a sum of waves: one as long as the period, one half as long, one a
      third, and so on. A plain wave has only the first. How strong the second and third are, and
      where they sit against the first, is the shape, in numbers.
    - A wave has a size and a starting angle, which is what one complex number holds. Watching
      from a later moment turns the first wave by some angle, the second by twice that and the
      third by three times. Turning them back by the first wave's own angle, twice and three
      times over, cancels the moment we happened to start.
    - "Near" is ordinary distance, in six directions instead of two. It means something only
      if one step in each direction counts the same, so each number is first divided by how much
      it usually varies.

Why it is written this way:
    - Period and amplitude enter as logarithms: 1 day against 2 is as big a difference as 5
      against 10, which plain subtraction would not say.
    - The second and third waves are divided by the size of all three together, not by the first
      alone. In a pair with two nearly equal eclipses the first is almost nothing, and dividing
      by it would send the numbers to the sky.
    - They are kept as two parts (across and up) and not as a size and an angle: an angle jumps
      from 359 to 0 degrees between two stars that are the same, and means nothing when the wave
      is tiny. The two parts simply shrink to zero together.
    - "How much it usually varies" is the width of the middle half of the stars, which a few
      wild ones cannot stretch. A standard deviation could be set by one star.
    - The search compares every star with every other. For 6,000 stars that is 36 million
      distances: a few seconds, once, offline, and exact.

Alternatives considered:
    - Comparing whole folded curves, 50 numbers each: keeps every detail, but noise in empty
      stretches counts as much as the dip, and the period would have to be weighed in by hand.
    - A learned fingerprint (a small neural network): may group stars better, but nobody could
      say why two stars match, and this page exists to say why.
    - A k-d tree for the search: O(log n) a question instead of O(n). Worth it for a million
      stars, not for six thousand, and it adds an idea to explain.

Check yourself:
    1. Why does starting to watch later turn the second wave by twice the angle of the first?
    2. What would go wrong if the period were compared in days and not as a logarithm?
    3. Why divide by the spread, and why the middle half and not the standard deviation?
    4. What do the second and third waves of an eclipsing pair look like, against a pulsator's?
    5. What does the search cost in time and in memory for n stars, and what does ``step`` change?
"""

from __future__ import annotations

from typing import NamedTuple

import numpy as np

from starsearch.algorithms.period import folded


class Fingerprint(NamedTuple):
    log_period: float  #: log10 of days
    log_amplitude: float  #: log10 of highest minus lowest, as a share of the light
    second_x: float  #: the half-period wave against the first, in two parts
    second_y: float
    third_x: float  #: the third-of-a-period wave, likewise
    third_y: float


def wave(t: np.ndarray, y: np.ndarray, period: float, k: int) -> complex:
    """The wave that fits ``k`` times into ``period``: its cosine part and its sine part. O(n)."""
    return complex(2.0 * np.mean((y - y.mean()) * np.exp(2j * np.pi * k * t / period)))


def fingerprint(t: np.ndarray, flux: np.ndarray, period: float) -> Fingerprint:
    """Six numbers for a star that repeats every ``period`` days. O(n) time and space."""
    first, second, third = (wave(t, flux, period, k) for k in (1, 2, 3))
    size = np.sqrt(abs(first) ** 2 + abs(second) ** 2 + abs(third) ** 2)
    back = first.conjugate() / abs(first)  # turns the first wave to angle zero
    second, third = second * back**2 / size, third * back**3 / size
    height = np.ptp(folded(t, flux - flux.mean(), period))
    return Fingerprint(
        float(np.log10(period)), float(np.log10(height)),
        second.real, second.imag, third.real, third.imag,
    )  # fmt: skip


def same_footing(table: np.ndarray) -> np.ndarray:
    """Each column over the width of its middle half; one that never varies is left alone. O(n)."""
    low, high = np.percentile(table, [25, 75], axis=0)
    width = high - low
    return table / np.where(width > 0, width, 1.0)


def nearest(table: np.ndarray, count: int, step: int = 256) -> tuple[np.ndarray, np.ndarray]:
    """For each row, the row numbers of the ``count`` nearest others and how far each is.

    Nearest first; of two equally near, the one given first. Time O(n^2 (d + log n)); memory
    O(step x n x d), since only ``step`` stars are compared with all the others at a time.
    """
    n = len(table)
    count = min(count, n - 1)
    who = np.empty((n, count), dtype=np.int64)
    how_far = np.empty((n, count))
    for start in range(0, n, step):
        some = table[start : start + step]
        distance = np.sqrt(((some[:, None, :] - table[None, :, :]) ** 2).sum(axis=2))
        rows = np.arange(len(some))
        distance[rows, start + rows] = np.inf  # a star is not a match for itself
        order = np.argsort(distance, axis=1, kind="stable")[:, :count]
        who[start : start + step] = order
        how_far[start : start + step] = np.take_along_axis(distance, order, axis=1)
    return who, how_far
