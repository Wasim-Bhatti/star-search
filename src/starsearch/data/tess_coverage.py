"""Which stars TESS observed with a 2-minute light curve, and in which sectors.

Study tier: PLUMBING

It asks MAST's public observation service (``Mast.Caom.Filtered``) for TESS time series
whose target name is one of the given TIC IDs, 500 IDs per request, one request a
second. MAST lists both the 120-second and the 20-second SPOC light curves; we keep the
sectors that have a 120-second one, because that is what ``tess.load_light_curve`` reads.
"""

from __future__ import annotations

import json
import time
import urllib.parse
from collections.abc import Callable, Iterable

from starsearch.data.http import fetch

MAST_INVOKE = "https://mast.stsci.edu/api/v0/invoke"
BATCH = 500
PAUSE_S = 1.0
#: TESS observes 13 to 14 sectors a year from 2018, so it cannot pass this for decades.
LAST_POSSIBLE_SECTOR = 500
CADENCE_S = 120


def request_body(tic_ids: list[int]) -> bytes:
    request = {
        "service": "Mast.Caom.Filtered",
        "format": "json",
        "params": {
            "columns": "target_name,sequence_number,t_exptime,provenance_name",
            "filters": [
                {"paramName": "obs_collection", "values": ["TESS"]},
                {"paramName": "dataproduct_type", "values": ["timeseries"]},
                {"paramName": "target_name", "values": [str(t) for t in tic_ids]},
            ],
        },
    }
    return urllib.parse.urlencode({"request": json.dumps(request)}).encode()


def parse_response(body: bytes) -> dict[int, list[int]]:
    """{tic_id: sorted sectors with a 120-second SPOC light curve} from one response."""
    payload = json.loads(body)
    if payload.get("status") != "COMPLETE":
        raise ValueError(f"MAST returned status {payload.get('status')!r}")
    out: dict[int, set[int]] = {}
    for row in payload.get("data", []):
        name = str(row.get("target_name", ""))
        if not name.isdigit() or row.get("provenance_name") != "SPOC":
            continue
        if row.get("t_exptime") != CADENCE_S or row.get("sequence_number") is None:
            continue
        sector = int(row["sequence_number"])
        if not 1 <= sector <= LAST_POSSIBLE_SECTOR:
            continue  # why: on 2026-12-23 the archive listed a "sector 1751" for two stars
        out.setdefault(int(name), set()).add(sector)
    return {tic: sorted(sectors) for tic, sectors in out.items()}


def observed(
    tic_ids: Iterable[int], post: Callable[[str, bytes], bytes] | None = None
) -> dict[int, list[int]]:
    """Sectors with a 2-minute SPOC light curve for each TIC ID that has any."""
    ids = sorted({int(t) for t in tic_ids if int(t) > 0})
    if post is None:

        def post(url: str, body: bytes) -> bytes:
            return fetch(url, data=body, method="POST", timeout=300, retries=2)[1]

    result: dict[int, list[int]] = {}
    for start in range(0, len(ids), BATCH):
        if start:
            time.sleep(PAUSE_S)
        result.update(parse_response(post(MAST_INVOKE, request_body(ids[start : start + BATCH]))))
    return result
