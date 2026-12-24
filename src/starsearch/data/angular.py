"""How wide stars look in the sky: direct measurements, and careful estimates from colour.

Study tier: PLUMBING

Two VizieR tables. JMDC (II/345, Duvert 2016) collects the diameters measured by joining
telescopes together (interferometry). JSDC (II/346, Bourges et al. 2017) estimates them from
brightness in blue to infrared light, for stars across the sky. Positions are for J2000.
"""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Iterable, Mapping
from statistics import median

import numpy as np
from astropy import units as u
from astropy.coordinates import SkyCoord

from starsearch.data import vizier

#: why: 31 of this paper's 35 rows hold 1.02 or so where a diameter in milliarcseconds
#: should be, which looks like a conversion factor in the wrong column (found 2026-12-24).
UNTRUSTED_PAPERS = frozenset({"2009MNRAS.394.1925V"})
OPTICAL_INTERFEROMETRY = "1"
MAX_RELATIVE_ERROR = 0.08
JSDC_MAX_V = 7.2


def _num(text: str | None) -> float | None:
    try:
        return float(text) if text not in (None, "") else None
    except ValueError:
        return None


def measured(rows: Iterable[Mapping[str, str]]) -> dict[int, list[tuple[float, float, str]]]:
    """{HD number: [(diameter in mas, its error, paper), ...]}, good direct measurements only."""
    out: dict[int, list[tuple[float, float, str]]] = defaultdict(list)
    for r in rows:
        d, e = _num(r.get("LDdiam")), _num(r.get("e_LDdiam"))
        star = r.get("ID1", "").replace("HD", "").strip()
        if r.get("Method") != OPTICAL_INTERFEROMETRY or not (d and e) or not star.isdigit():
            continue
        if e > MAX_RELATIVE_ERROR * d or r.get("BibCode") in UNTRUSTED_PAPERS:
            continue
        out[int(star)].append((d, e, r.get("BibCode", "")))
    return dict(out)


def by_paper(found: list[tuple[float, float, str]]) -> list[float]:
    """One value per paper, so a paper that lists a star five times counts once."""
    papers = defaultdict(list)
    for d, _, paper in found:
        papers[paper].append(d)
    return [median(v) for v in papers.values()]


def estimated(rows: list[Mapping[str, str]], stars: list[tuple[int, float, float, float]]):
    """{star id: diameter in mas} from JSDC, for stars given as (id, ra, dec, magnitude): the
    nearest row within 5 arcseconds whose V agrees within a magnitude."""
    rows = [r for r in rows if _num(r.get("LDD")) and _num(r.get("Vmag")) is not None]
    stars = [s for s in stars if s[3] <= JSDC_MAX_V]
    if not rows or not stars:
        return {}
    table = SkyCoord(
        [r["RAJ2000"] for r in rows], [r["DEJ2000"] for r in rows], unit=(u.hourangle, u.deg)
    )
    ours = SkyCoord([s[1] for s in stars] * u.deg, [s[2] for s in stars] * u.deg)
    idx, sep, _ = ours.match_to_catalog_sky(table)
    return {
        s[0]: float(rows[i]["LDD"])
        for s, i, gap in zip(stars, idx, np.asarray(sep.arcsec), strict=True)
        if gap < 5.0 and abs(float(rows[i]["Vmag"]) - s[3]) < 1.0
    }


def download() -> tuple[list[dict[str, str]], list[dict[str, str]], list[dict]]:
    """(JMDC rows, JSDC rows, what was fetched)."""
    whole = {"-out.max": "unlimited"}
    jmdc, u1 = vizier.query(
        {"-source": "II/345/jmdc", "-out": "ID1,LDdiam,e_LDdiam,Method,BibCode"} | whole
    )
    jsdc, u2 = vizier.query(
        {"-source": "II/346/jsdc_v2", "-out": "Name,LDD,Vmag,RAJ2000,DEJ2000",
         "Vmag": f"<{JSDC_MAX_V}"} | whole
    )  # fmt: skip
    return jmdc, jsdc, [
        {"name": "Measured star diameters, JMDC (II/345)", "url": u1, "rows": len(jmdc)},
        {"name": "Stellar diameters, JSDC v2 (II/346)", "url": u2, "rows": len(jsdc)},
    ]  # fmt: skip
