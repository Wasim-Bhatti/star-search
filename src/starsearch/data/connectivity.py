"""Check that the first-set data services answer, with one tiny read-only query each.

Study tier: PLUMBING

Run it with ``python -m starsearch.data.connectivity``. It prints one line per source
and exits 0 only if every check passed. Requests go one at a time with a pause between
them, each with a timeout, so it stays well inside every provider's fair-use rules. It
uses only the standard library, so it runs before anything else is installed. The
results of each run are recorded by hand in docs/data/CONNECTIVITY.md.
"""

from __future__ import annotations

import json
import re
import sys
import time
import urllib.parse
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass

TIMEOUT_S = 60
PAUSE_S = 1.0
MAX_BYTES = 2_000_000
USER_AGENT = "star-search-connectivity-check/0.1 (+public read-only checks)"

# A known star: TIC 25155310 (WASP-126), sector 1, RA 63.37394, Dec -69.22682.
TIC_ID = 25155310
EXPECTED_LC_KEY = (
    "tess/public/tid/s0001/0000/0000/2515/5310/"
    "tess2018206045859-s0001-0000000025155310-0120-s_lc.fits"
)


@dataclass(frozen=True)
class CheckResult:
    name: str
    ok: bool
    detail: str
    url: str


def _get(url: str, data: bytes | None = None, method: str | None = None) -> tuple[int, bytes]:
    """Fetch a URL and return (status, body), reading at most MAX_BYTES."""
    if not url.startswith("https://"):
        raise ValueError("only https URLs are allowed")
    req = urllib.request.Request(url, data=data, method=method, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=TIMEOUT_S) as resp:  # https only
        return resp.status, resp.read(MAX_BYTES)


def parse_s3_keys(xml: str) -> list[str]:
    """Return the object keys in an S3 ListObjectsV2 XML response."""
    return re.findall(r"<Key>([^<]+)</Key>", xml)


def parse_hips_properties(text: str) -> dict[str, str]:
    """Parse a HiPS ``properties`` file (``key = value`` lines) into a dict."""
    props: dict[str, str] = {}
    for line in text.splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            key, _, value = line.partition("=")
            props[key.strip()] = value.strip()
    return props


def check_tess_bucket() -> CheckResult:
    prefix = EXPECTED_LC_KEY.rsplit("/", 1)[0] + "/"
    url = "https://stpubdata.s3.amazonaws.com/?" + urllib.parse.urlencode(
        {"list-type": "2", "prefix": prefix}
    )
    _, body = _get(url)
    keys = parse_s3_keys(body.decode("utf-8"))
    ok = EXPECTED_LC_KEY in keys
    return CheckResult("tess-s3", ok, f"{len(keys)} keys; expected _lc.fits present={ok}", url)


def check_tic() -> CheckResult:
    request = {
        "service": "Mast.Catalogs.Filtered.Tic",
        "format": "json",
        "params": {
            "columns": "ID,ra,dec,Tmag,GAIA",
            "filters": [{"paramName": "ID", "values": [str(TIC_ID)]}],
        },
    }
    url = "https://mast.stsci.edu/api/v0/invoke"
    payload = urllib.parse.urlencode({"request": json.dumps(request)}).encode()
    _, body = _get(url, data=payload, method="POST")
    rows = json.loads(body).get("data", [])
    ok = len(rows) == 1 and int(rows[0]["ID"]) == TIC_ID
    detail = f"rows={len(rows)}" + (f" Gaia={rows[0].get('GAIA')}" if rows else "")
    return CheckResult("tic-mast", ok, detail, url)


def check_gaia() -> CheckResult:
    url = "https://gea.esac.esa.int/tap-server/tap/availability"
    _, body = _get(url)
    ok = "<available>true</available>" in body.decode("utf-8")
    return CheckResult("gaia-tap", ok, f"available={ok}", url)


_VIZIER_MIRRORS = ("https://vizier.cds.unistra.fr", "https://vizier.cfa.harvard.edu")


def check_vsx() -> CheckResult:
    query = urllib.parse.urlencode(
        {
            "-source": "B/vsx/vsx",
            "-out": "OID,Name,Type,Period",
            "-c": "63.37394 -69.22682",
            "-c.rs": "60",
            "-out.max": "5",
        }
    )
    last_error = ""
    for mirror in _VIZIER_MIRRORS:
        url = f"{mirror}/viz-bin/asu-tsv?{query}"
        try:
            _, body = _get(url)
        except OSError as exc:  # includes URLError and timeouts
            last_error = f"{mirror}: {exc}"
            continue
        ok = "WASP-126" in body.decode("utf-8", errors="replace")
        return CheckResult("vsx-vizier", ok, f"mirror={mirror} WASP-126 found={ok}", url)
    return CheckResult("vsx-vizier", False, last_error, _VIZIER_MIRRORS[0])


def check_athyg() -> CheckResult:
    url = (
        "https://codeberg.org/astronexus/athyg/media/branch/main/data/subsets/"
        "hyglike_from_athyg_v40.csv.gz"
    )
    req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=TIMEOUT_S) as resp:  # https only
        size = int(resp.headers.get("Content-Length", "0"))
    ok = size > 1_000_000
    return CheckResult("athyg-codeberg", ok, f"HYGLike v4.0 size={size} bytes", url)


def check_hips() -> CheckResult:
    url = "https://alasky.cds.unistra.fr/DSS/DSSColor/properties"
    _, body = _get(url)
    props = parse_hips_properties(body.decode("utf-8", errors="replace"))
    copyright_line = props.get("obs_copyright", "")
    ok = bool(copyright_line)
    return CheckResult("hips-dss2", ok, f"obs_copyright={copyright_line!r}", url)


CHECKS: tuple[Callable[[], CheckResult], ...] = (
    check_tess_bucket,
    check_tic,
    check_gaia,
    check_vsx,
    check_athyg,
    check_hips,
)


def run_all() -> list[CheckResult]:
    results = []
    for i, check in enumerate(CHECKS):
        if i:
            time.sleep(PAUSE_S)
        try:
            results.append(check())
        except Exception as exc:  # report every failure as a line, never crash the run
            name = check.__name__.removeprefix("check_")
            results.append(CheckResult(name, False, f"{type(exc).__name__}: {exc}", ""))
    return results


def main() -> int:
    stamp = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    print(f"star-search connectivity check {stamp}")
    results = run_all()
    for r in results:
        print(f"{'OK  ' if r.ok else 'FAIL'} {r.name:15} {r.detail}")
    return 0 if all(r.ok for r in results) else 1


if __name__ == "__main__":
    sys.exit(main())
