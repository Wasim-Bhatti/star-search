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

    For every star at once (``write_packed``, format version 2) that would be 230 MB. There the
    times are not stored at all, since the points sit on an even grid, and each flux is a whole
    number from 0 to 65,534 between the curve's own lowest and highest point: a step is under a
    thousandth of the noise. Stars that repeat keep a point every half hour, the quiet ones one
    an hour. What is lost is change faster than that, which the folded shape keeps
    (``light.py``). Forty stars share a file, so choosing a star fetches about 100 KB.
"""

from __future__ import annotations

import json
import math
from collections.abc import Iterable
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


GAP = 65535
STARS_PER_FILE = 40


def thin(flux: np.ndarray, group: int) -> np.ndarray:
    """The median of each run of ``group`` grid slots; NaN where a run holds no reading."""
    whole = np.full(math.ceil(len(flux) / group) * group, np.nan)
    whole[: len(flux)] = flux
    rows = whole.reshape(-1, group)
    out = np.full(len(rows), np.nan)
    seen = np.isfinite(rows).any(axis=1)
    out[seen] = np.nanmedian(rows[seen], axis=1)
    return out


def write_packed(folder: Path, curves: Iterable[dict]) -> dict:
    """Writes the shared files and ``index.json`` (version 2); returns the index.

    Each curve: ``tic_id``, ``sector``, ``t0_btjd``, ``step_s`` and ``flux`` (NaN in the gaps).
    """
    folder.mkdir(parents=True, exist_ok=True)
    names = ("tic_id", "sector", "t0_btjd", "step_s", "n", "low", "high")
    index: dict[str, list] = {name: [] for name in names}
    shard: list[np.ndarray] = []
    files = 0

    def close() -> None:
        nonlocal files
        if shard:
            (folder / f"c{files:03d}.bin").write_bytes(np.concatenate(shard).tobytes())
            shard.clear()
            files += 1

    for c in curves:
        flux = np.asarray(c["flux"], dtype=float)
        low, high = float(np.nanmin(flux)), float(np.nanmax(flux))
        level = (flux - low) / (high - low) if high > low else flux * 0.0
        shard.append(np.where(np.isfinite(level), np.round(level * (GAP - 1)), GAP).astype("<u2"))
        ends = (float(f"{low:.7g}"), float(f"{high:.7g}"))
        row = (c["tic_id"], c["sector"], round(c["t0_btjd"], 4), c["step_s"], len(flux), *ends)
        for name, value in zip(names, row, strict=True):
            index[name].append(value)
        if len(shard) == STARS_PER_FILE:
            close()
    close()
    whole = {
        "format": "star-search-lightcurves",
        "version": 2,
        "byte_order": "little",
        "layout": "curves end to end, n uint16 each: low + v/65534 x (high-low); 65535 = gap",
        "stars_per_file": STARS_PER_FILE,
        "cadence_s": 120,
        "curves": index,
    }
    (folder / "index.json").write_text(json.dumps(whole, separators=(",", ":")), encoding="utf-8")
    return whole


def write_index(folder: Path, entries: list[dict]) -> None:
    index = {
        "format": "star-search-lightcurves",
        "version": 1,
        "byte_order": "little",
        "layout": "n float32 time_d values, then n float32 flux_rel values",
        "curves": entries,
    }
    (Path(folder) / "index.json").write_text(json.dumps(index, indent=1) + "\n", encoding="utf-8")
