"""Galaxy surveys read from the people who made them: SDSS by question, DESI by file.

Study tier: PLUMBING

SDSS answers SQL over the web, at most 500,000 rows a time, so questions are cut into slices of
redshift. DESI publishes the catalogue its own team measures the cosmic web with ("clustering"
files of the Bright Galaxy Survey, Data Release 1): bad spectra and doubtful areas are already
out. The numbers in the SQL are our own constants, checked to be numbers; nothing a visitor
types comes near it.
"""

from __future__ import annotations

import csv
import io
import urllib.parse
from pathlib import Path

import numpy as np

from starsearch.data.http import fetch

SKYSERVER = "https://skyserver.sdss.org/dr18/SkyServerWS/SearchTools/SqlSearch?"
DESI = "https://data.desi.lbl.gov/public/dr1/survey/catalogs/dr1/LSS/iron/LSScats/v1.5/"
DESI_FILES = ("BGS_BRIGHT_NGC_clustering.dat.fits", "BGS_BRIGHT_SGC_clustering.dat.fits")
MOST_ROWS = 500_000


def sdss_url(kind: str, z_low: float, z_high: float) -> str:
    if kind not in ("GALAXY", "QSO"):
        raise ValueError(kind)
    sql = (
        f"select ra, dec, z from SpecObj where class='{kind}' and zWarning=0 "
        f"and z > {float(z_low)} and z <= {float(z_high)}"
    )
    return SKYSERVER + urllib.parse.urlencode({"cmd": sql, "format": "csv"})


def sdss_slice(kind: str, z_low: float, z_high: float) -> np.ndarray:
    """Rows of (ra, dec, z) in degrees: good redshifts, each object's best spectrum only."""
    answer = fetch(sdss_url(kind, z_low, z_high), timeout=300, retries=3, max_bytes=100_000_000)
    text = answer[1].decode("utf-8")
    lines = list(csv.reader(io.StringIO(text)))
    if lines[0] != ["#Table1"] or lines[1] != ["ra", "dec", "z"]:
        raise OSError(f"SDSS did not answer the question: {text[:200]}")
    rows = np.array(lines[2:], dtype=float).reshape(-1, 3)
    if len(rows) >= MOST_ROWS:
        raise ValueError("the slice is too wide: SDSS cut the answer short")
    return rows


def desi_bright(folder: Path, z_low: float, z_high: float) -> np.ndarray:
    """Rows of (ra, dec, z) from DESI's Bright Galaxy Survey. Its files (460 MB) are kept."""
    from astropy.io import fits

    parts = []
    for name in DESI_FILES:
        file = folder / name
        if not file.exists():
            file.write_bytes(fetch(DESI + name, timeout=1200, retries=2, max_bytes=600_000_000)[1])
        with fits.open(file, memmap=True) as hdus:
            d = hdus[1].data
            z = np.asarray(d["Z"], float)
            ok = (z > z_low) & (z <= z_high)
            parts.append(np.column_stack([np.asarray(d[k], float)[ok] for k in ("RA", "DEC", "Z")]))
    return np.vstack(parts)
