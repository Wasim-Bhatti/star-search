"""Fetch Gaia DR3 parallaxes and temperatures for known source IDs, via the archive's TAP.

Study tier: PLUMBING

Queries are built only from validated integer IDs, in batches of 1,000, one at a time,
with a pause and a retry when the archive's shared queue is full (it answered 503 twice
on 2026-12-13). Results are returned as plain dictionaries keyed by source ID.
"""

from __future__ import annotations

import csv
import io
import time
import urllib.parse
from collections.abc import Callable, Iterable

from starsearch.data.http import fetch

TAP_SYNC = "https://gea.esac.esa.int/tap-server/tap/sync"
BATCH = 1000
PAUSE_S = 2.0
COLUMNS = (
    "source_id",
    "parallax",
    "parallax_error",
    "teff_gspphot",
    "phot_g_mean_mag",
    "bp_rp",
    "ruwe",
    "phot_variable_flag",
    "radial_velocity",
)
SIZE_COLUMNS = ("source_id", "radius_flame", "lum_flame")
_MAX_ID = 2**63 - 1


def adql_for(ids: list[int], columns=COLUMNS, table: str = "gaia_source") -> str:
    """ADQL for one batch. IDs must already be validated integers."""
    id_list = ",".join(str(i) for i in ids)
    return f"SELECT {', '.join(columns)} FROM gaiadr3.{table} WHERE source_id IN ({id_list})"


def _check(ids: Iterable[int]) -> list[int]:
    out = []
    for i in ids:
        if not isinstance(i, int) or isinstance(i, bool) or not 0 < i <= _MAX_ID:
            raise ValueError(f"not a Gaia source_id: {i!r}")
        out.append(i)
    return sorted(set(out))


def parse_csv(text: str) -> dict[int, dict[str, str]]:
    return {int(r["source_id"]): r for r in csv.DictReader(io.StringIO(text))}


def dr3_rows(
    source_ids: Iterable[int],
    post: Callable[[str, bytes], bytes] | None = None,
    columns=COLUMNS,
    table: str = "gaia_source",
) -> tuple[dict[int, dict[str, str]], list[str]]:
    """Return {source_id: row} for the IDs Gaia DR3 holds, and the ADQL texts sent."""
    ids = _check(source_ids)
    if post is None:

        def post(url: str, body: bytes) -> bytes:
            return fetch(url, data=body, method="POST", timeout=300, retries=4, backoff_s=30)[1]

    result: dict[int, dict[str, str]] = {}
    queries = []
    for start in range(0, len(ids), BATCH):
        if start:
            time.sleep(PAUSE_S)
        adql = adql_for(ids[start : start + BATCH], columns, table)
        queries.append(adql)
        body = urllib.parse.urlencode(
            {"REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "csv", "QUERY": adql}
        ).encode()
        result.update(parse_csv(post(TAP_SYNC, body).decode("utf-8")))
    return result, queries


def dr3_sizes(source_ids: Iterable[int], post=None) -> tuple[dict[int, dict[str, str]], list[str]]:
    """Radius and luminosity (Sun = 1) from DR3's FLAME module, for the stars that have them."""
    return dr3_rows(source_ids, post, SIZE_COLUMNS, "astrophysical_parameters")
