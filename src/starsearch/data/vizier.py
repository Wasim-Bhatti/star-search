"""Read tables from VizieR as tab-separated text, with mirror fallback.

Study tier: PLUMBING

VizieR's ASU-TSV interface returns a table as plain text: comment lines starting with
"#", a header line, a units line, a dashes line, then the rows. On 2026-12-13 the CDS
endpoint was unreachable from our build machine while the CfA mirror answered, so this
client tries the mirrors in order. Requests are made one at a time.
"""

from __future__ import annotations

import urllib.parse
from collections.abc import Callable

from starsearch.data.http import fetch

MIRRORS = ("https://vizier.cds.unistra.fr", "https://vizier.cfa.harvard.edu")


def parse_tsv(text: str) -> list[dict[str, str]]:
    """Parse an ASU-TSV response into rows of stripped strings keyed by column name."""
    lines = [ln for ln in text.splitlines() if ln and not ln.startswith("#")]
    if len(lines) < 3:
        return []
    header = [h.strip() for h in lines[0].split("\t")]
    rows = []
    for line in lines[3:]:  # skip header, units and dashes lines
        cells = [c.strip() for c in line.split("\t")]
        if len(cells) == len(header):
            rows.append(dict(zip(header, cells, strict=True)))
    return rows


def asu_url(mirror: str, params: dict[str, str]) -> str:
    return f"{mirror}/viz-bin/asu-tsv?" + urllib.parse.urlencode(params)


def query(
    params: dict[str, str], get: Callable[[str], bytes] | None = None
) -> tuple[list[dict[str, str]], str]:
    """Run one ASU query against the first mirror that answers.

    Returns the rows and the exact URL that answered (for provenance).

    Raises:
        OSError: If no mirror answers.
    """
    if get is None:

        def get(url: str) -> bytes:
            return fetch(url, timeout=300, retries=1)[1]

    errors = []
    for mirror in MIRRORS:
        url = asu_url(mirror, params)
        try:
            body = get(url)
        except OSError as exc:
            errors.append(f"{mirror}: {exc}")
            continue
        return parse_tsv(body.decode("utf-8", errors="replace")), url
    raise OSError("no VizieR mirror answered: " + "; ".join(errors))


def hipparcos_parallaxes(get=None) -> tuple[dict[int, tuple[float, float, int, float]], str]:
    """All Hipparcos parallaxes (new reduction, van Leeuwen 2007, VizieR I/311/hip2).

    Returns {HIP: (parallax_mas, error_mas, solution type Sn, goodness of fit F2)} and the URL.
    """
    rows, url = query(
        {"-source": "I/311/hip2", "-out": "HIP,Plx,e_Plx,Sn,F2", "-out.max": "unlimited"}, get
    )
    out = {}
    for r in rows:
        if r.get("HIP") and r.get("Plx") and r.get("e_Plx"):
            fit = (int(r["Sn"]), float(r["F2"])) if r.get("Sn") and r.get("F2") else (5, 0.0)
            out[int(r["HIP"])] = (float(r["Plx"]), float(r["e_Plx"]), *fit)
    return out, url


def vsx_brighter_than(max_mag: float, get=None) -> tuple[list[dict[str, str]], str]:
    """VSX entries whose maximum brightness is brighter than ``max_mag`` (B/vsx/vsx)."""
    if not 0 < max_mag <= 12:
        raise ValueError("max_mag must be between 0 and 12 to keep the request small")
    return query(
        {
            "-source": "B/vsx/vsx",
            "-out": "OID,Name,Type,Period,max,n_max,RAJ2000,DEJ2000",
            "max": f"<{max_mag}",
            "-out.max": "unlimited",
        },
        get,
    )
