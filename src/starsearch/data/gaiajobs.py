"""Ask the Gaia archive for more rows than one quick answer holds.

Study tier: PLUMBING

A longer question to ESA's archive is left as a job: we hand it in, look now and then whether
it is done, and fetch the result. The archive answers 503 in spells of some minutes, so every
step is tried again with growing pauses. Without ``MAXREC`` it cuts a stranger's answer at
50,000 rows and says nothing, so we always name a limit and refuse an answer that reaches it.
The text of each question is written by us and holds numbers only, never words from outside.
"""

from __future__ import annotations

import re
import time
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Callable

from starsearch.data.http import USER_AGENT, fetch

TAP_ASYNC = "https://gea.esac.esa.int/tap-server/tap/async"
#: The most rows we ask for at once. A result with this many was cut off, so we refuse it.
ROW_LIMIT = 1_500_000
MAX_RESULT = 400_000_000


def _get(url: str) -> bytes:
    return fetch(url, timeout=600, retries=12, backoff_s=10, max_bytes=MAX_RESULT)[1]


class _Stay(urllib.request.HTTPRedirectHandler):
    """The archive answers a new job with "303, look over there": we want the address itself."""

    def redirect_request(self, *args, **kwargs):  # noqa: ANN002, ANN003
        return None


def _hand_in(body: bytes) -> str:
    opener = urllib.request.build_opener(_Stay)
    for attempt in range(1, 14):
        request = urllib.request.Request(TAP_ASYNC, data=body, headers={"User-Agent": USER_AGENT})
        try:
            with opener.open(request, timeout=120) as answer:
                where = answer.headers.get("Location")
        except urllib.error.HTTPError as exc:
            where = exc.headers.get("Location") if exc.code == 303 else None
            if where is None and exc.code not in (429, 500, 502, 503, 504):
                raise
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            where = None
        if where:
            # why check: the address comes from outside, and we only ever talk to the archive.
            if not where.replace("http://", "https://").startswith(TAP_ASYNC + "/"):
                raise ValueError("the archive sent us to an address that is not its own")
            return where.replace("http://", "https://")
        time.sleep(10 * attempt)
    raise RuntimeError("the Gaia archive did not take the question")


def ask(
    adql: str,
    *,
    hand_in: Callable[[bytes], str] = _hand_in,
    get: Callable[[str], bytes] = _get,
    pause_s: float = 10.0,
    longest_s: float = 3600.0,
) -> bytes:
    """The answer to one question, as CSV."""
    form = {"REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "csv", "PHASE": "RUN"}
    form |= {"MAXREC": str(ROW_LIMIT), "QUERY": adql}
    job = hand_in(urllib.parse.urlencode(form).encode())
    waited = 0.0
    while True:
        phase = get(f"{job}/phase").decode("ascii", "replace").strip()
        if phase == "COMPLETED":
            break
        if phase in ("ERROR", "ABORTED"):
            why = re.sub(r"<[^>]*>|\s+", " ", get(f"{job}/error").decode("utf-8", "replace"))
            raise RuntimeError(f"the Gaia archive gave up on the question: {phase} {why[:400]}")
        if waited >= longest_s:
            raise TimeoutError("the Gaia archive has not finished the question in time")
        time.sleep(pause_s)
        waited += pause_s
    result = get(f"{job}/results/result")
    if result.count(b"\n") - 1 >= ROW_LIMIT:
        raise ValueError("the answer was cut off: ask for less at a time")
    return result
