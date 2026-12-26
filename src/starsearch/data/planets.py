"""Known planets, from the NASA Exoplanet Archive, joined to the map's stars.

Study tier: PLUMBING

One request asks for one row per planet (the archive's composite table, ``pscomppars``).
A planet belongs to a star of ours when they share a Hipparcos number, a Gaia DR3 number or
a TESS Input Catalog number, tried in that order. Names are never compared: two catalogues
rarely spell a star the same way.
"""

from __future__ import annotations

import csv
import io
import json
import re
import urllib.parse
from collections.abc import Iterable, Mapping

from starsearch.data.http import fetch

TAP = "https://exoplanetarchive.ipac.caltech.edu/TAP/sync"
COLUMNS = (
    "pl_name", "hip_name", "gaia_dr3_id", "tic_id", "disc_year", "discoverymethod",
    "pl_orbper", "pl_rade", "pl_bmasse", "pl_eqt", "pl_rade_reflink", "pl_bmassprov",
)  # fmt: skip


def download(get=None) -> list[dict[str, str]]:
    query = f"select {','.join(COLUMNS)} from pscomppars"
    url = TAP + "?" + urllib.parse.urlencode({"query": query, "format": "csv"})
    text = (get(url) if get else fetch(url, timeout=300, retries=2)[1]).decode("utf-8")
    return list(csv.DictReader(io.StringIO(text)))


def _digits(text: str | None) -> int | None:
    """The last whole number in 'HIP 14576 A' or 'Gaia DR3 4472832130942575872'."""
    found = re.findall(r"\d+", text or "")
    return int(max(found, key=len)) if found else None


def _num(text: str | None) -> float | None:
    try:
        return float(text) if text else None
    except ValueError:
        return None


def marks(r: Mapping[str, str]) -> dict[str, bool]:
    """Which of a planet's numbers nobody measured. Only true ones are given.

    The archive fills its gaps by a rule that ties width to weight, and says so in columns that
    are easily overlooked. A wobbling star tells only the least its planet can weigh ("Msini")."""
    found = {
        "radius_by_rule": bool(r.get("pl_rade")) and "Calculated" in r.get("pl_rade_reflink", ""),
        "mass_by_rule": bool(r.get("pl_bmasse")) and r.get("pl_bmassprov") == "M-R relationship",
        "mass_at_least": bool(r.get("pl_bmasse")) and r.get("pl_bmassprov") == "Msini",
    }
    return {k: True for k, v in found.items() if v}


def by_star(rows: Iterable[Mapping[str, str]], stars: Iterable) -> dict[int, list[dict]]:
    """{star_id: its planets, shortest year first} for every planet whose star is ours."""
    keys = {("hip", s.hip): s.star_id for s in stars if s.hip}
    keys |= {("gaia_dr3", s.gaia_dr3): s.star_id for s in stars if s.gaia_dr3}
    keys |= {("tic_id", s.tic_id): s.star_id for s in stars if s.tic_id}
    out: dict[int, list[dict]] = {}
    for r in rows:
        for mine, theirs in (
            ("hip", "hip_name"),
            ("gaia_dr3", "gaia_dr3_id"),
            ("tic_id", "tic_id"),
        ):
            star = keys.get((mine, _digits(r.get(theirs))))
            if star is not None:
                break
        else:
            continue
        out.setdefault(star, []).append(
            {
                "name": r["pl_name"],
                "year": _digits(r.get("disc_year")),
                "method": r.get("discoverymethod", ""),
                "period_d": _num(r.get("pl_orbper")),
                "radius_earth": _num(r.get("pl_rade")),
                "mass_earth": _num(r.get("pl_bmasse")),
                "temperature_k": _num(r.get("pl_eqt")),
            }
            | marks(r)
        )
    for planets in out.values():
        planets.sort(key=lambda p: (p["period_d"] is None, p["period_d"] or 0, p["name"]))
    return out


def name_hosts(found: Mapping[int, list[dict]], stars: Iterable) -> int:
    """Give a star we know only by a list number the name its planets are known by.

    ``TRAPPIST-1 b`` goes round ``TRAPPIST-1``, which few would know as GJ 13320.
    Returns how many stars were named.
    """
    named = 0
    for star in stars:
        if star.star_id in found and star.name.startswith(("Gaia DR3 ", "GJ ")):
            host = re.sub(r" [b-z]$", "", found[star.star_id][0]["name"])
            if host != found[star.star_id][0]["name"]:
                star.name = host
                named += 1
    return named


def to_json(found: Mapping[int, list[dict]]) -> str:
    return json.dumps(
        {
            "format": "star-search-planets",
            "version": 1,
            "source": "NASA Exoplanet Archive, pscomppars",
            "stars": {str(k): found[k] for k in sorted(found)},
        },
        separators=(",", ":"),
    )
