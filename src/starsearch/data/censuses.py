"""The stars nearest to us that Gaia could not measure, from two hand-checked censuses.

Study tier: SUPPORTING

Approach and trade-offs:
    Gaia gives no usable distance to some of our closest neighbours, because a companion
    pulls them about while it watches. They were simply missing from the map: ten systems
    within 33 light years, EZ Aquarii at 11 light years among them. Two published censuses
    list them: Reyle et al. 2021 (every known object within 10 parsecs) and the Fifth
    Catalogue of Nearby Stars, CNS5 (Golovin et al. 2023, to 25 parsecs).

    Only stars are taken (no brown dwarfs or planets), and only those with a brightness
    somebody measured. Two copies of one star would be worse than a gap, so a census star is
    first looked for among the stars we have: by its Gaia or Hipparcos number, then by
    position and brightness, each of our stars standing for at most one census star. The cost:
    about eight CNS5 companions have only an infrared brightness and stay off the map
    (listed in ``docs/quality/known-issues.md``). Beyond 25 parsecs nobody has made such a
    list, so stars Gaia failed on between 82 and 100 light years are still missing.
"""

from __future__ import annotations

import math
from collections.abc import Iterable, Mapping

from starsearch.data import vizier

CENSUS_10PC = "10 parsec census (Reyle et al. 2021)"
CENSUS_CNS5 = "Fifth Catalogue of Nearby Stars (Golovin et al. 2023)"
REYLE_ID_BASE = 2_000_000
CNS5_ID_BASE = 2_100_000
STAR_TYPES = ("*", "LM", "WD")
#: Fainter than this at 10 parsecs (Gaia's G) and it is a brown dwarf, not a star.
FAINTEST_STAR_ABS_G = 17.5
#: Where a census only repeats a parallax we already read from its source.
#: For CNS5 we never replace a distance we have (``own`` is false), only fill a gap.
SAME_AS_OURS = ("2020yCat.1350", "2007A&A...474..653V")


def _num(text: str | None) -> float | None:
    try:
        x = float(text) if text not in (None, "") else None
    except ValueError:
        return None
    return x if x is not None and math.isfinite(x) else None


def _digits(text: str | None) -> int | None:
    t = (text or "").replace("HIP", "").strip()
    return int(t) if t.isdigit() else None


def _tidy(name: str) -> str:
    return name.replace("ksi ", "Xi ").replace("alf ", "Alpha ").replace("chi ", "Chi ")


def reyle_stars(rows: Iterable[Mapping[str, str]]) -> list[dict]:
    out = []
    for r in rows:
        v, g = _num(r.get("Vmag")), _num(r.get("Gmag"))
        plx, err = _num(r.get("plx")), _num(r.get("e_plx"))
        if r.get("ObjType") not in STAR_TYPES or (v is None and g is None) or not (plx and err):
            continue
        common = r.get("Common", "")
        out.append(
            {
                "id": REYLE_ID_BASE + int(r["Seq"]),
                "label": _tidy(common if common and len(common) < 24 else r["ObjName"]),
                "gj": r.get("GJ", "").replace("GJ", "").strip(),
                "hip": _digits(r.get("HIP")), "gaia": _digits(r.get("GaiaEDR3")),
                "ra": float(r["RAICRS"]), "dec": float(r["DEICRS"]),
                "epoch": _num(r.get("Epoch")) or 2016.0,
                "pmra": _num(r.get("pmRA")) or 0.0, "pmdec": _num(r.get("pmDE")) or 0.0,
                "v": v, "g": g, "bp": _num(r.get("GBPmag")), "rp": _num(r.get("GRPmag")),
                "spect": r.get("SpType", ""), "rv": _num(r.get("RV")),
                "plx": plx, "err": err, "source": CENSUS_10PC,
                "own": not r.get("r_plx", "").startswith(SAME_AS_OURS),
                "copied": r.get("r_plx", "").startswith(SAME_AS_OURS),
            }
        )  # fmt: skip
    return out


def cns5_stars(rows: Iterable[Mapping[str, str]]) -> list[dict]:
    out = []
    for r in rows:
        g = _num(r.get("Gmag"))
        plx, err = _num(r.get("plx")), _num(r.get("e_plx"))
        if g is None or not (plx and err) or not r.get("RAJ2000"):
            continue
        if g + 5.0 + 5.0 * math.log10(plx / 1000.0) > FAINTEST_STAR_ABS_G:
            continue
        gj = f"{r.get('GJ', '')} {r.get('Comp', '')}".strip()
        out.append(
            {
                "id": CNS5_ID_BASE + int(r["CNS5"]), "label": "", "gj": gj,
                "hip": _digits(r.get("HIP")), "gaia": _digits(r.get("GaiaDR3")),
                "ra": float(r["RAJ2000"]), "dec": float(r["DEJ2000"]),
                "epoch": _num(r.get("Epoch")) or 2016.0,
                "pmra": _num(r.get("pmRA")) or 0.0, "pmdec": _num(r.get("pmDE")) or 0.0,
                "v": None, "g": g, "bp": _num(r.get("BPmag")), "rp": _num(r.get("RPmag")),
                "spect": "", "rv": _num(r.get("RV")),
                "plx": plx, "err": err, "source": CENSUS_CNS5, "own": False,
                "copied": r.get("r_plx", "").startswith(SAME_AS_OURS),
            }
        )  # fmt: skip
    return out


def download() -> tuple[list[dict[str, str]], list[dict[str, str]], list[dict]]:
    """(Reyle rows, CNS5 rows, what was fetched)."""
    whole = {"-out": "**", "-out.max": "unlimited"}
    reyle, u1 = vizier.query({"-source": "J/A+A/650/A201/tablea1"} | whole)
    if not reyle:  # the table's own name on VizieR; the catalogue has only one
        reyle, u1 = vizier.query({"-source": "J/A+A/650/A201"} | whole)
    cns, u2 = vizier.query({"-source": "J/A+A/670/A19/cns5"} | whole)
    return reyle, cns, [
        {"name": "The 10 parsec sample (J/A+A/650/A201)", "url": u1, "rows": len(reyle)},
        {"name": "Fifth Catalogue of Nearby Stars (J/A+A/670/A19)", "url": u2, "rows": len(cns)},
    ]  # fmt: skip
