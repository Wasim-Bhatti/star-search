"""Download and read the AT-HYG star database (astronexus, CC BY-SA 4.0).

Study tier: PLUMBING

AT-HYG moved from GitHub to Codeberg in 2026 and stores its files with Git LFS, so the
download URL is the Codeberg "media" path (the "raw" path returns only an LFS pointer).
Version 4.0 was current on 2026-12-14. The subset used by default,
``athyg_40_reduced_m10``, holds every star to magnitude 10 plus every star within 100
light years whatever its brightness.
"""

from __future__ import annotations

import csv
import gzip
from collections.abc import Iterator
from pathlib import Path

from starsearch.data.http import fetch

VERSION = "4.0"
BASE_URL = "https://codeberg.org/astronexus/athyg/media/branch/main/data/subsets/"
SUBSET_M10 = "athyg_40_reduced_m10.csv.gz"
LICENCE = "CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)"
CREDIT = "AT-HYG v4.0 by astronexus (https://codeberg.org/astronexus/athyg)"


def download(dest_dir: Path, name: str = SUBSET_M10) -> tuple[Path, str]:
    """Download one AT-HYG file into ``dest_dir``; returns its path and URL."""
    url = BASE_URL + name
    _, body = fetch(url, timeout=600, max_bytes=250_000_000, retries=1)
    path = Path(dest_dir) / name
    path.write_bytes(body)
    return path, url


def read_rows(path: Path) -> Iterator[dict[str, str]]:
    """Yield AT-HYG rows as dictionaries of strings (gzip or plain CSV)."""
    path = Path(path)
    opener = gzip.open if path.suffix == ".gz" else open
    with opener(path, "rt", encoding="utf-8", newline="") as fh:
        yield from csv.DictReader(fh)
