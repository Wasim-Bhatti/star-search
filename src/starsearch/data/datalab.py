"""Tables of NOIRLab's Astro Data Lab, asked with one ADQL question.

Study tier: PLUMBING

When the service is busy it answers with status 200 and an XML page that names the error, so an
answer that is not a table is asked for again. The questions hold no words from outside.
"""

from __future__ import annotations

import csv
import io
import time
import urllib.parse
from collections.abc import Callable

from starsearch.data.http import fetch

TAP = "https://datalab.noirlab.edu/tap/sync"
ROW_LIMIT = 600_000


def _post(url: str, form: bytes) -> bytes:
    # why POST: a question with many places in it is longer than an address may be.
    return fetch(url, form, "POST", timeout=300, retries=2, max_bytes=200_000_000)[1]


def query(
    adql: str, post: Callable[[str, bytes], bytes] = _post, pause_s: float = 10
) -> list[dict]:
    form = {"REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "csv", "MAXREC": ROW_LIMIT}
    body = urllib.parse.urlencode(form | {"QUERY": adql}).encode()
    text = ""
    for attempt in range(5):
        text = post(TAP, body).decode("utf-8")
        if not text.lstrip().startswith("<"):
            rows = list(csv.DictReader(io.StringIO(text)))
            if len(rows) >= ROW_LIMIT:
                raise ValueError("the answer was cut off at the limit")
            return rows
        time.sleep(pause_s * (attempt + 1))
    raise RuntimeError(f"the Data Lab did not answer: {text[:300]}")
