"""Draw a before-and-after picture of drift removal (CORE change C3) and save it as a PNG.

Study tier: PLUMBING

Top row: the saved five-hour TESS sample (TIC 25155310, sector 1). It is shorter than
the default 2-day window, so the trend is flat and drift removal only divides by its
median. Bottom row: a made-up curve, not a real star, with a slow ramp, a gap, a fast
sine and one three-hour dip, so the idea can be seen. Run from the repository root:

    python docs/learning/tools/detrend_before_after.py --out detrend-before-after.png
    python docs/learning/tools/detrend_before_after.py --window-days 0.5 --out short.png
"""

import argparse
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np

from starsearch.algorithms.detrend import detrend
from starsearch.data.tess import read_light_curve

SAMPLE = Path(__file__).resolve().parents[3] / "tests/data/tic25155310_s0001_sample_lc.fits"


def made_up_curve() -> tuple[np.ndarray, np.ndarray]:
    """Two 6-day stretches at 10-minute steps with a 1-day gap between them."""
    step = 10 / 1440
    time = np.concatenate([np.arange(0, 6, step), np.arange(7, 13, step)])
    drift = np.where(time < 6.5, 1 + 0.004 * time, 0.985 + 0.003 * (time - 7))
    star = 1 + 0.003 * np.sin(2 * np.pi * time / 0.25)
    star[(time > 9) & (time < 9.125)] *= 0.99
    noise = np.random.default_rng(0).normal(0, 0.0005, time.size)
    return time, 1000 * drift * star * (1 + noise)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--window-days", type=float, default=2.0)
    parser.add_argument("--out", type=Path, default=Path("detrend-before-after.png"))
    args = parser.parse_args()

    sample = read_light_curve(SAMPLE.read_bytes(), sector=1, tic_id=25155310)
    rows = [
        ("Saved TESS sample (TIC 25155310, 5 hours)", sample.time, sample.flux),
        ("Made-up curve: ramp, gap, 6-hour sine, 3-hour dip", *made_up_curve()),
    ]
    fig, axes = plt.subplots(2, 2, figsize=(12, 7), constrained_layout=True)
    for (title, time, flux), (before, after) in zip(rows, axes, strict=True):
        detrended, trend = detrend(time, flux, window_days=args.window_days)
        gaps = np.flatnonzero(np.diff(time) > 0.5) + 1  # a NaN stops the line at a gap
        line_time, line_trend = np.insert(time, gaps, np.nan), np.insert(trend, gaps, np.nan)
        before.plot(time, flux, ".", ms=2, color="0.5", label="flux")
        before.plot(line_time, line_trend, "-", color="tab:red", label="trend (rolling median)")
        before.set(title=f"Before: {title}", xlabel="time (days)", ylabel="flux")
        before.legend(loc="best", fontsize=8)
        after.plot(time, detrended, ".", ms=2, color="tab:blue")
        after.axhline(1.0, color="0.3", lw=0.8)
        after.set(title="After: flux / trend", xlabel="time (days)", ylabel="relative flux")
    fig.suptitle(f"Drift removal with a {args.window_days:g}-day window (C3)")
    fig.savefig(args.out, dpi=120)
    print(f"wrote {args.out.resolve()}")


if __name__ == "__main__":
    main()
