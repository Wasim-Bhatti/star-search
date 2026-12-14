"""Display copies of TESS light curves for the map: small, relative and traceable.

Study tier: SUPPORTING

Approach and trade-offs:
    A 2-minute TESS light curve has about 18,000 good points per sector; the panel's chart
    is 424 pixels wide. We keep the original file untouched in the archive and write a
    display copy of at most 2,000 points: the good points (from ``tess.read_light_curve``)
    are cut into consecutive groups of equal size, and each group becomes one point at the
    mean time and the median flux of the group. The median keeps a single outlier from
    dragging a point; the cost is that events shorter than one group (about 18 minutes for
    18,000 points) are smoothed. Flux is divided by the median of the whole curve, so 1.0
    is the star's usual brightness, and time counts days from the first point. Nothing
    here detrends the curve: that is CORE work (drift removal, C3).
"""

from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np

MAX_POINTS = 2000
METHOD = "median of equal consecutive groups of good points, at most 2000 points"


def downsample(
    time: np.ndarray, flux: np.ndarray, max_points: int = MAX_POINTS
) -> tuple[np.ndarray, np.ndarray]:
    """Return (time_d, flux_rel) with at most ``max_points`` points; see the module notes."""
    time = np.asarray(time, dtype=np.float64)
    flux = np.asarray(flux, dtype=np.float64)
    if time.shape != flux.shape or time.ndim != 1 or len(time) == 0:
        raise ValueError("time and flux must be non-empty 1-D arrays of equal length")
    if max_points < 1:
        raise ValueError("max_points must be at least 1")
    group = max(1, math.ceil(len(time) / max_points))
    edges = range(0, len(time), group)
    t = np.array([time[i : i + group].mean() for i in edges])
    f = np.array([np.median(flux[i : i + group]) for i in edges])
    return t - time[0], f / np.median(flux)


def write(
    folder: Path, tic_id: int, sector: int, time_d: np.ndarray, flux_rel: np.ndarray, meta: dict
) -> dict:
    """Write ``<tic>_s<sector>.bin`` (float32 times, then fluxes); return its index entry."""
    name = f"{tic_id}_s{sector:04d}.bin"
    data = np.concatenate([np.asarray(time_d, "<f4"), np.asarray(flux_rel, "<f4")])
    data.tofile(Path(folder) / name)
    return {
        "tic_id": tic_id,
        "sector": sector,
        "file": name,
        "n": int(len(time_d)),
        "cadence_s": 120,
        "downsample_method": METHOD,
        **meta,
    }


def write_index(folder: Path, entries: list[dict]) -> None:
    index = {
        "format": "star-search-lightcurves",
        "version": 1,
        "byte_order": "little",
        "layout": "n float32 time_d values, then n float32 flux_rel values",
        "curves": entries,
    }
    (Path(folder) / "index.json").write_text(json.dumps(index, indent=1) + "\n", encoding="utf-8")
