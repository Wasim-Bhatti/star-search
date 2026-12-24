"""Pack the base catalogue into column files a browser reads straight into typed arrays.

Study tier: SUPPORTING

Approach and trade-offs:
    One file per column, little-endian, so the map loads only the columns a view needs
    (the first view needs five) and hands them to WebGL with no parsing. Real numbers are
    32-bit floats, with NaN meaning "no value": seven significant digits are plenty for
    drawing, and NaN survives every typed-array operation. Small whole-number IDs (ours,
    HIP, HD) are unsigned 32-bit integers with 0 meaning "none", since none of them is 0.
    The TIC ID is a 64-bit float (exact for every whole number below 2^53, and the
    largest TIC ID has 10 digits). Gaia IDs have 19 digits and fit neither, so they travel
    as text with the names, never as numbers. Labels such as the distance class are one
    byte each with a dictionary in ``columns.json`` (255 means none). Text columns
    (names, spectral types, Gaia IDs, sector lists) are one JSON file of arrays, loaded
    when a panel opens. The cost of this choice is a build step and a format note
    (``docs/data/MAP_DATA.md``); the gain is a first view of about 0.25 MB and no parse.
"""

from __future__ import annotations

import json
import math
import shutil
from collections.abc import Sequence
from pathlib import Path

import numpy as np

FORMAT = "star-search-columns"
FORMAT_VERSION = 1
CATEGORY_NULL = 255

# name: (kind, unit, description)
COLUMNS: dict[str, tuple[str, str, str]] = {
    "star_id": ("u32", "", "this map's own star number: the Hipparcos number, or 1,000,000 up"),
    "hip": ("u32", "", "Hipparcos number; 0 = none"),
    "hd": ("u32", "", "Henry Draper number; 0 = none"),
    "tic_id": ("f64", "", "TESS Input Catalog id; NaN = none"),
    "ra_deg": ("f32", "deg", "right ascension (ICRS)"),
    "dec_deg": ("f32", "deg", "declination (ICRS)"),
    "glon_deg": ("f32", "deg", "galactic longitude"),
    "glat_deg": ("f32", "deg", "galactic latitude"),
    "dist_pc": ("f32", "pc", "distance; 1 pc = 3.26156 light years"),
    "dist_lo_pc": ("f32", "pc", "distance at parallax + 1 realistic error"),
    "dist_hi_pc": (
        "f32",
        "pc",
        "distance at parallax - 1 realistic error; NaN = unbounded or none",
    ),
    "plx_mas": ("f32", "mas", "parallax used"),
    "plx_err_mas": ("f32", "mas", "its error as the catalogue published it"),
    "plx_err_used_mas": ("f32", "mas", "the realistic error we use (distance.py)"),
    "plx_over_err": ("f32", "", "parallax / realistic error; decides dist_class"),
    "mag": ("f32", "mag", "apparent magnitude in mag_band"),
    "abs_mag": ("f32", "mag", "absolute magnitude in mag_band"),
    "abs_mag_err": ("f32", "mag", "its uncertainty from the parallax"),
    "colour_index": ("f32", "mag", "B-V or BT-VT, see colour_system"),
    "teff_k": ("f32", "K", "effective temperature; see teff_source, teff_is_estimate"),
    "radius_rsun": ("f32", "R_sun", "radius; see radius_source"),
    "radius_factor": ("f32", "", "true width within this many times either way, 2 in 3 stars"),
    "lum_lsun": ("f32", "L_sun", "luminosity; see lum_source"),
    "lum_factor": ("f32", "", "the same margin for the luminosity"),
    "pm_ra_mas_yr": ("f32", "mas/yr", "proper motion in RA (times cos dec)"),
    "pm_dec_mas_yr": ("f32", "mas/yr", "proper motion in Dec"),
    "rv_km_s": ("f32", "km/s", "radial velocity"),
    "vsx_period_d": ("f32", "d", "period listed in VSX"),
    "near": ("bool", "", "within 100 light years"),
    "naked_eye": ("bool", "", "magnitude 6.5 or brighter"),
    "teff_is_estimate": ("bool", "", "temperature estimated from spectral type"),
    "has_light_curve": ("bool", "", "has a TESS 2-minute SPOC light curve"),
    "dist_class": ("cat", "", "sure, rough or unknown"),
    "dist_source": ("cat", "", "where the parallax came from"),
    "dist_note": ("cat", "", "why to take extra care: companion, or disagree; null = none"),
    "teff_source": ("cat", "", "where the temperature came from"),
    "mag_band": ("cat", "", "the band mag is in"),
    "colour_system": ("cat", "", "B-V or BT-VT"),
    "radius_source": ("cat", "", ""),
    "lum_source": ("cat", "", ""),
    "vsx_type": ("cat", "", "VSX variability type"),
}
TEXT = ("name", "proper", "spect", "tyc", "gaia_dr3", "vsx_name", "tess_sectors")
_DTYPES = {"u32": "<u4", "f32": "<f4", "f64": "<f8", "bool": "u1", "cat": "u1"}


def _value(star, name):
    v = getattr(star, name) if not isinstance(star, dict) else star[name]
    return None if v in (None, "") else v


def pack(stars: Sequence, out: Path, manifest: dict | None = None, notice: str = "") -> dict:
    """Write ``columns.json``, one ``<column>.bin`` per column and ``text.json`` to ``out``.

    ``stars`` are BaseStar records (or dicts with the same keys). Returns the column index.
    """
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    n = len(stars)
    index = {
        "format": FORMAT,
        "version": FORMAT_VERSION,
        "rows": n,
        "byte_order": "little",
        "nulls": {
            "f32": "NaN",
            "f64": "NaN",
            "u32": 0,
            "cat": CATEGORY_NULL,
            "bool": "never null (0 or 1)",
        },
        "columns": [],
        "text": {"file": "text.json", "columns": list(TEXT), "null": ""},
    }
    for name, (kind, unit, description) in COLUMNS.items():
        values = [_value(s, name) for s in stars]
        entry = {"name": name, "file": f"{name}.bin", "dtype": _DTYPES[kind], "unit": unit}
        if description:
            entry["description"] = description
        if kind == "cat":
            labels = sorted({str(v) for v in values if v is not None})
            if len(labels) >= CATEGORY_NULL:
                raise ValueError(f"{name} has too many categories for one byte")
            code = {label: i for i, label in enumerate(labels)}
            arr = np.array(
                [CATEGORY_NULL if v is None else code[str(v)] for v in values], dtype="u1"
            )
            entry["categories"] = labels
        elif kind == "bool":
            arr = np.array([1 if v in (True, "True", 1) else 0 for v in values], dtype="u1")
        elif kind == "u32":
            arr = np.array([0 if v is None else int(v) for v in values], dtype="<u4")
        else:
            arr = np.array(
                [math.nan if v is None else float(v) for v in values], dtype=_DTYPES[kind]
            )
        arr.tofile(out / entry["file"])
        entry["bytes"] = int(arr.nbytes)
        index["columns"].append(entry)
    text = {c: ["" if _value(s, c) is None else str(_value(s, c)) for s in stars] for c in TEXT}
    (out / "text.json").write_text(json.dumps(text, separators=(",", ":")), encoding="utf-8")
    (out / "columns.json").write_text(json.dumps(index, indent=1) + "\n", encoding="utf-8")
    if manifest is not None:
        (out / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    if notice:
        (out / "NOTICE.txt").write_text(notice, encoding="utf-8")
    return index


def read_column(folder: Path, name: str) -> np.ndarray:
    """Read one packed column back (for tests and checks)."""
    index = json.loads((Path(folder) / "columns.json").read_text(encoding="utf-8"))
    entry = next(c for c in index["columns"] if c["name"] == name)
    return np.fromfile(Path(folder) / entry["file"], dtype=entry["dtype"])


def copy_licence_files(src: Path, dst: Path) -> None:
    for name in ("manifest.json", "NOTICE.txt"):
        if (Path(src) / name).exists():
            shutil.copy(Path(src) / name, Path(dst) / name)
