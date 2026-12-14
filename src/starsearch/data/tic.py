"""Look up stars in the TESS Input Catalog (TIC) through the MAST API.

Study tier: SUPPORTING

Approach and trade-offs:
    The TIC is the catalogue every TESS light curve is named in, so it is the bridge
    from a light curve to the star's position, distance, temperature, radius and other
    identifiers. We call MAST's public ``Mast.Catalogs.Filtered.Tic`` service (no account;
    checked live on 2026-12-13) with up to 500 IDs per request and a one-second pause
    between requests, which keeps us far inside fair use. The TIC (version 20190415) was
    built on Gaia DR2 and its distances come from Bailer-Jones et al. 2018 (`distflag`
    bj2018), so its values are older than Gaia DR3 and DR4: use it to link and to label,
    and prefer Gaia DR3 or DR4 for distances and temperatures where both exist. Missing
    values stay missing (``None``); nothing is filled in.
"""

from __future__ import annotations

import json
import time
import urllib.parse
from collections.abc import Callable, Iterable
from dataclasses import dataclass

from starsearch.data.http import fetch

MAST_INVOKE = "https://mast.stsci.edu/api/v0/invoke"
SERVICE = "Mast.Catalogs.Filtered.Tic"
BATCH = 500
PAUSE_S = 1.0
_MAX_TIC = 10**16 - 1


@dataclass(frozen=True)
class TicStar:
    """The TIC fields Star Search uses. Units: degrees, mas, mas/yr, pc, K, Sun = 1."""

    tic_id: int
    version: str
    ra: float
    dec: float
    tmag: float | None
    vmag: float | None
    plx: float | None
    e_plx: float | None
    dist_pc: float | None
    e_dist_pc: float | None
    dist_flag: str | None
    teff: float | None
    e_teff: float | None
    radius: float | None
    e_radius: float | None
    lum: float | None
    e_lum: float | None
    pm_ra: float | None
    pm_dec: float | None
    gaia_dr2: int | None
    hip: int | None
    tyc: str | None
    twomass: str | None


def _check_ids(tic_ids: Iterable[int]) -> list[int]:
    ids = []
    for tic in tic_ids:
        if not isinstance(tic, int) or isinstance(tic, bool) or not 1 <= tic <= _MAX_TIC:
            raise ValueError(f"not a valid TIC ID: {tic!r}")
        ids.append(tic)
    return sorted(set(ids))


def _opt_float(value) -> float | None:
    return None if value is None else float(value)


def _opt_int(value) -> int | None:
    return None if value in (None, "") else int(value)


def parse_response(body: bytes) -> list[TicStar]:
    """Turn a MAST ``Filtered.Tic`` JSON response into TicStar records, ordered by ID."""
    payload = json.loads(body)
    if payload.get("status") != "COMPLETE":
        raise ValueError(f"MAST returned status {payload.get('status')!r}: {payload.get('msg')}")
    stars = []
    for row in payload.get("data", []):
        stars.append(
            TicStar(
                tic_id=int(row["ID"]),
                version=str(row.get("version")),
                ra=float(row["ra"]),
                dec=float(row["dec"]),
                tmag=_opt_float(row.get("Tmag")),
                vmag=_opt_float(row.get("Vmag")),
                plx=_opt_float(row.get("plx")),
                e_plx=_opt_float(row.get("e_plx")),
                dist_pc=_opt_float(row.get("d")),
                e_dist_pc=_opt_float(row.get("e_d")),
                dist_flag=row.get("distflag"),
                teff=_opt_float(row.get("Teff")),
                e_teff=_opt_float(row.get("e_Teff")),
                radius=_opt_float(row.get("rad")),
                e_radius=_opt_float(row.get("e_rad")),
                lum=_opt_float(row.get("lum")),
                e_lum=_opt_float(row.get("e_lum")),
                pm_ra=_opt_float(row.get("pmRA")),
                pm_dec=_opt_float(row.get("pmDEC")),
                gaia_dr2=_opt_int(row.get("GAIA")),
                hip=_opt_int(row.get("HIP")),
                tyc=row.get("TYC"),
                twomass=row.get("TWOMASS"),
            )
        )
    return sorted(stars, key=lambda s: s.tic_id)


def request_body(ids: list[int], by: str = "ID") -> bytes:
    """The form body MAST expects for one batch of TIC IDs (``by="ID"``) or HIP numbers."""
    request = {
        "service": SERVICE,
        "format": "json",
        "params": {
            "columns": "*",
            "filters": [{"paramName": by, "values": [str(t) for t in ids]}],
        },
    }
    return urllib.parse.urlencode({"request": json.dumps(request)}).encode()


def lookup(
    tic_ids: Iterable[int],
    post: Callable[[str, bytes], bytes] | None = None,
    by: str = "ID",
) -> list[TicStar]:
    """Return the TIC records for the given IDs. IDs the TIC does not hold are absent.

    ``by="HIP"`` looks the stars up by Hipparcos number instead of TIC ID.

    ``post`` sends one request and returns the body; it defaults to a polite HTTPS POST
    and exists so tests can run without the network.

    Raises:
        ValueError: If any ID is not an integer between 1 and 16 digits, or MAST reports
            an error.
    """
    if by not in ("ID", "HIP"):
        raise ValueError("by must be 'ID' or 'HIP'")
    ids = _check_ids(tic_ids)
    if post is None:

        def post(url: str, body: bytes) -> bytes:
            return fetch(url, data=body, method="POST", retries=2)[1]

    stars: list[TicStar] = []
    for start in range(0, len(ids), BATCH):
        if start:
            time.sleep(PAUSE_S)
        body = request_body(ids[start : start + BATCH], by)
        stars.extend(parse_response(post(MAST_INVOKE, body)))
    return sorted(stars, key=lambda s: s.tic_id)
