"""A small, polite HTTPS client shared by every data client.

Study tier: PLUMBING

It allows only https URLs, sends an honest User-Agent, caps how many bytes it reads,
times out, and retries a few times with a growing pause when a service answers 429,
502, 503 or 504 or drops the connection, waiting as long as the service asks. Every data
provider we use asks for exactly this kind of behaviour.
"""

from __future__ import annotations

import http.client
import time
import urllib.error
import urllib.request

USER_AGENT = "star-search/0.1 (+public read-only research queries)"
TIMEOUT_S = 120
MAX_BYTES = 50_000_000
RETRY_STATUSES = frozenset({429, 502, 503, 504})


def fetch(
    url: str,
    data: bytes | None = None,
    method: str | None = None,
    *,
    timeout: float = TIMEOUT_S,
    max_bytes: int = MAX_BYTES,
    retries: int = 0,
    backoff_s: float = 10.0,
    agent: str = USER_AGENT,
) -> tuple[int, bytes]:
    """Fetch a URL and return (status, body), reading at most ``max_bytes``.

    Raises:
        ValueError: If the URL is not https, or the body is larger than ``max_bytes``.
        urllib.error.URLError: If the request still fails after the retries.
    """
    if not url.startswith("https://"):
        raise ValueError("only https URLs are allowed")
    attempt = 0
    while True:
        req = urllib.request.Request(url, data=data, method=method, headers={"User-Agent": agent})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:  # https only
                body = resp.read(max_bytes + 1)
                if len(body) > max_bytes:
                    raise ValueError(f"response from {url} is larger than {max_bytes} bytes")
                return resp.status, body
        except urllib.error.HTTPError as exc:
            if exc.code not in RETRY_STATUSES or attempt >= retries:
                raise
            asked = exc.headers.get("Retry-After", "")
            if asked.isdigit():  # the service says how long to wait, which beats our guess
                time.sleep(min(int(asked), 120))
                attempt += 1
                continue
        except (urllib.error.URLError, TimeoutError, ConnectionError, http.client.IncompleteRead):
            if attempt >= retries:
                raise
        attempt += 1
        time.sleep(backoff_s * attempt)
