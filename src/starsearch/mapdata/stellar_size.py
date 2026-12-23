"""How big and how bright a star really is, when no catalogue says so.

Study tier: SUPPORTING

Approach and trade-offs:
    Three sources, best first. Gaia DR3's FLAME module gives radius and luminosity for most
    ordinary stars. The TESS Input Catalog (2019) covers many of the small ones. For the
    rest, which include the most famous (Betelgeuse, Arcturus, Algol are too bright for
    Gaia), we work them out: absolute magnitude plus a correction for the light the eye
    cannot see (the bolometric correction, from Mamajek's table at the star's temperature)
    gives luminosity, and luminosity with temperature gives radius, since a hotter surface
    shines more per square metre (the Stefan-Boltzmann law). The table is for dwarfs, so for
    a cool giant the result can be off by tens of percent; it is labelled "Derived" and is
    worth having because the portrait shows order of size, not a precise width. No value is
    made where the distance is unknown: the error would be the whole answer. White dwarfs
    are left out, since the dwarf table does not describe them.
"""

from __future__ import annotations

import math
import re

FLAME = "Gaia DR3 FLAME"
DERIVED = "Derived (absolute magnitude, Mamajek bolometric correction, Stefan-Boltzmann)"
SUN_TEFF_K = 5772.0
SUN_MBOL = 4.74
_ROW = re.compile(r"[OBAFGKM]\d+(?:\.\d+)?V")


def _num(text: str) -> float | None:
    try:
        return float(text)
    except ValueError:
        return None


def parse_dwarf_table(text: str) -> list[dict[str, float | None]]:
    """Mamajek's table as rows of temperature, bolometric correction and BP-RP, hot to cool."""
    rows = []
    for line in text.splitlines():
        p = line.split()
        if len(p) >= 12 and _ROW.fullmatch(p[0]) and _num(p[1]):
            rows.append({"teff": float(p[1]), "bcv": _num(p[3]), "bp_rp": _num(p[11])})
    if len(rows) < 10:
        raise ValueError("the dwarf table did not parse")
    return sorted(rows, key=lambda r: -r["teff"])


def interpolate(rows: list[dict], x: str, y: str, at: float) -> float | None:
    """``y`` at ``x == at``, straight-line between table rows; None outside the table."""
    pts = sorted((r[x], r[y]) for r in rows if r[x] is not None and r[y] is not None)
    for (x0, y0), (x1, y1) in zip(pts, pts[1:], strict=False):
        if x0 <= at <= x1:
            return y0 if x1 == x0 else y0 + (y1 - y0) * (at - x0) / (x1 - x0)
    return None


def is_white_dwarf(abs_g: float, bp_rp: float) -> bool:
    """Far below the main sequence: the line the Gaia nearby-star census uses for white dwarfs."""
    return abs_g > 10.0 + 2.6 * bp_rp if bp_rp > -0.5 else True


def derived(abs_v: float, teff_k: float, table: list[dict]) -> tuple[float, float] | None:
    """(radius, luminosity) in solar units, or None outside the table's temperatures."""
    bc = interpolate(table, "teff", "bcv", teff_k)
    if bc is None:
        return None
    lum = 10 ** (0.4 * (SUN_MBOL - (abs_v + bc)))
    return math.sqrt(lum) * (SUN_TEFF_K / teff_k) ** 2, lum
