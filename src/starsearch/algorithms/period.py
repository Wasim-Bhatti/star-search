"""Find how often a star's light repeats: a Fourier shortlist, decided by folding (Tool 2).

Study tier: CORE
Learning map: docs/learning/LEARNING_MAP.md (row: find_period)

What to understand:
    - A repeating signal can be built from waves. The Fourier transform says how strong the
      wave of each frequency is, for thousands of frequencies at once, so its peaks are a
      shortlist of possible periods.
    - A peak is not always the period. Two stars that eclipse each other dim twice an orbit,
      so the strongest wave often has half the true period. The transform measures waves,
      not repeats.
    - Folding settles it: cut the curve into lengths of one trial period and lay them on top
      of each other. At the true period they agree and the pile is thin. At a wrong one it is
      a cloud. "Scatter" is the share of the variation the pile fails to explain.
    - A longer period always folds at least as neatly (twice a true period also repeats), so
      a longer one is believed only when it is clearly better, not just as good.
    - Two cycles can hold any slow change, so a fold at a long period also looks neat when the
      star, or the camera, merely drifts. Double a peak's period only if the double repeats at
      least four times. This came from checking real stars against published periods: the first
      version called several 3-day stars 12-day ones.
    - Any data gives some highest peak. It means something only if it stands well above the
      others near it, so the answer carries that ratio and a yes or no.

Why it is written this way:
    - The curve is first put on an even grid of 5-minute slots, because the fast transform
      (FFT) needs even steps. TESS already reads every 2 minutes, so little is lost. An empty
      slot (a gap) is set to the average, zero after subtraction, so it adds no wave.
    - Zeros are added at the end until the grid is 8 times longer. That adds no information;
      it samples the same spectrum more finely, so a peak is not missed between two steps.
    - The range is 30 minutes to 13 days. Below that the slots blur the wave. Above it, less
      than two whole cycles fit in one 27-day sector, and one cycle is not a repeat.
    - No rolling median comes first. C3's two-day window would bend every period from about 1
      to 8 days. Only a straight line is removed. Slow drift then survives as a slope towards
      long periods, and it is refused by two rules: a peak must be higher than both its
      neighbours, and it is compared with the frequencies around it, which the drift also
      lifts.
    - The 5 in "stands 5 times above" is set by noise alone: over the 1,300 or so independent
      frequencies in a sector, pure noise reaches about 3.2 times its own median.

Alternatives considered:
    - Lomb-Scargle: the usual choice, and the same idea for unevenly spaced data. TESS data
      are even, so the plain transform gives the same peaks with less to explain.
    - Folding at every trial period and skipping the transform: simple and right, but at
      13,000 trials of 18,000 points it takes seconds a star. The transform takes milliseconds.
    - Box least squares: best for tiny planet transits, poor for smooth pulsators.
    - Autocorrelation: robust for spotted stars, coarse for short periods.

Check yourself:
    1. Why does an eclipsing pair often show its strongest peak at half its orbit?
    2. Why is the longer of two equally good periods not chosen?
    3. What does adding zeros change in the spectrum, and what does it not change?
    4. Why 13 days, when a sector lasts 27?
    5. What does the search cost for n readings, and which step dominates?
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

STEP_D = 5 / 1440
SHORTEST_D, LONGEST_D = 30 / 1440, 13.0
PAD = 8
PEAKS = 3
WHOLE_CYCLES = 4
FOLD_BINS = 50
CLEARLY_BETTER = 0.9
STANDS_ABOVE = 5.0
FEWEST_SLOTS = 500


@dataclass(frozen=True)
class Period:
    period_d: float
    amplitude: float  #: highest minus lowest point of the folded curve, as a share of the light
    explained: float  #: share of all the variation that the repeat accounts for, 0 to 1
    stands_above: float  #: the peak's height over the usual height of the frequencies near it
    convincing: bool


def to_grid(t: np.ndarray, y: np.ndarray, step: float) -> tuple[np.ndarray, np.ndarray]:
    """The mean of the readings in each time slot, and which slots hold any. O(n)."""
    slot = np.floor((t - t[0]) / step + 1e-6).astype(np.int64)
    count = np.bincount(slot)
    total = np.bincount(slot, weights=y)
    return np.divide(total, count, out=np.zeros(len(count)), where=count > 0), count > 0


def spectrum(values: np.ndarray, seen: np.ndarray, step: float) -> tuple[np.ndarray, np.ndarray]:
    """Frequencies (cycles per day) and the size of the wave at each. O(m log m), m = 8 slots."""
    centred = np.where(seen, values - values[seen].mean(), 0.0)
    size = PAD * len(centred)
    return np.fft.rfftfreq(size, step), 2.0 * np.abs(np.fft.rfft(centred, size)) / seen.sum()


def fold_scatter(t: np.ndarray, y: np.ndarray, period: float, bins: int = FOLD_BINS) -> float:
    """Share of the variation left inside the phase bins: 0 is a perfect repeat, 1 is none. O(n)."""
    where = np.minimum(((t / period) % 1.0 * bins).astype(np.int64), bins - 1)
    count = np.bincount(where, minlength=bins)
    mean = np.bincount(where, weights=y, minlength=bins) / np.maximum(count, 1)
    return float(((y - mean[where]) ** 2).sum() / ((y - y.mean()) ** 2).sum())


def folded(t: np.ndarray, y: np.ndarray, period: float, bins: int = FOLD_BINS) -> np.ndarray:
    """The mean light in each phase bin; an empty bin holds 0. O(n)."""
    where = np.minimum(((t / period) % 1.0 * bins).astype(np.int64), bins - 1)
    count = np.maximum(np.bincount(where, minlength=bins), 1)
    return np.bincount(where, weights=y, minlength=bins) / count


def _best_near(t: np.ndarray, y: np.ndarray, period: float, longest: float) -> tuple[float, float]:
    """The neatest fold within one spectrum step of ``period``: (scatter, period)."""
    reach = period**2 / (2.0 * (t[-1] - t[0]))
    trials = np.linspace(max(period - reach, SHORTEST_D / 2), min(period + reach, longest), 61)
    return min((fold_scatter(t, y, p), float(p)) for p in trials)


def find_period(t: np.ndarray, flux: np.ndarray) -> Period | None:
    """The period of a light curve, in days, or None if there is too little to go on.

    ``t`` in days, increasing; ``flux`` relative to the star's usual light (1.0). Time
    O(n + m log m) with m about 60,000 for one sector; space O(m).
    """
    t, flux = np.asarray(t, float), np.asarray(flux, float)
    good = np.isfinite(t) & np.isfinite(flux)
    t, flux = t[good], flux[good]
    if len(t) < 2 or t[-1] - t[0] < 2 * SHORTEST_D:
        return None
    values, seen = to_grid(t, flux, STEP_D)
    if seen.sum() < FEWEST_SLOTS or np.ptp(values[seen]) < 1e-9:
        return None
    when = np.flatnonzero(seen) * STEP_D
    slope, level = np.polyfit(when, values[seen], 1)
    y = values[seen] - (slope * when + level)
    values[seen] = y
    freq, wave = spectrum(values, seen, STEP_D)

    span = when[-1] - when[0]
    longest = min(LONGEST_D, span / 2)
    inside = (freq >= 1 / longest) & (freq <= 1 / SHORTEST_D)
    peak = np.zeros(len(freq), bool)
    peak[1:-1] = (wave[1:-1] > wave[:-2]) & (wave[1:-1] >= wave[2:])
    peaks = np.flatnonzero(peak & inside)
    if len(peaks) == 0:
        return None
    top = peaks[np.argsort(wave[peaks])[::-1][:PEAKS]]

    best_scatter, best = np.inf, 0.0
    twice = [2 / freq[i] for i in top if 2 / freq[i] * WHOLE_CYCLES <= span]
    trials = sorted({*(1 / freq[top]), *twice})
    for trial in trials:  # shortest first, so a longer one must earn its place
        scatter, period = _best_near(when, y, trial, longest)
        if scatter < best_scatter * CLEARLY_BETTER:
            best_scatter, best = scatter, period
    near = (freq > freq[top[0]] / 3) & (freq < freq[top[0]] * 3) & (freq > 0)
    above = float(wave[top[0]] / np.median(wave[near]))
    size = float(np.ptp(folded(when, y, best)))
    return Period(best, size, 1 - best_scatter, above, above >= STANDS_ABOVE)
