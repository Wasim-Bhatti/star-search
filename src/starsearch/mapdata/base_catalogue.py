"""The map's base catalogue: nearby and naked-eye stars, with honest distances.

Study tier: SUPPORTING

Approach and trade-offs:
    The map opens "Around us", so the base catalogue holds every star within 100 light
    years and every star a person could see without a telescope (magnitude 6.5 or
    brighter), from AT-HYG v4.0. Each star's distance is recomputed from the single best
    parallax we have: Gaia DR3 or Hipparcos (new reduction), whichever has the smaller
    relative error, because Gaia measures most stars far better but saturates on the very
    brightest. The parallax-over-error decides the distance class Wasim accepted on
    2026-12-13: "sure" at 10 or more, "rough" from 3 to 10, "unknown" below 3 or with no
    usable parallax. We do not invert parallaxes into distances more cleverly (no prior,
    no zero-point correction): simple and checkable now, and the class tells the map how
    much to trust it. Temperature comes, in order, from Gaia DR3 GSP-Phot, the TIC, the
    colour index through a published formula (Ballesteros 2012), and last an estimate
    from the spectral type (marked as an estimate). Each star is joined to the TIC by its
    HIP number (choosing, when a HIP number has several TIC rows, the one whose V
    magnitude is closest to ours) or else by its Gaia ID; the TIC gives the radius and
    luminosity (as published there, from 2019) and the TIC ID that names its TESS light
    curves. Every value records its source so a panel can show it.
"""

from __future__ import annotations

import math
from collections.abc import Iterable, Mapping
from dataclasses import asdict, dataclass
from typing import Any

import numpy as np
from astropy import units as u
from astropy.coordinates import SkyCoord

from starsearch.mapdata import spectral_type

LY_PER_PC = 3.26156
NEAR_LY = 100.0
NAKED_EYE_MAG = 6.5
SURE_AT = 10.0
ROUGH_AT = 3.0
_FIVE_OVER_LN10 = 5.0 / math.log(10.0)


@dataclass(frozen=True)
class Parallax:
    value_mas: float
    error_mas: float
    source: str


@dataclass
class BaseStar:
    athyg_id: int
    name: str
    proper: str
    hip: int | None
    hd: int | None
    gaia_dr3: int | None
    tyc: str
    ra_deg: float
    dec_deg: float
    glon_deg: float
    glat_deg: float
    dist_pc: float | None
    dist_lo_pc: float | None
    dist_hi_pc: float | None
    plx_mas: float | None
    plx_err_mas: float | None
    plx_over_err: float | None
    dist_class: str
    dist_source: str
    mag: float | None
    mag_band: str
    abs_mag: float | None
    abs_mag_err: float | None
    colour_index: float | None
    colour_system: str
    teff_k: float | None
    teff_source: str
    pm_ra_mas_yr: float | None
    pm_dec_mas_yr: float | None
    rv_km_s: float | None
    spect: str
    near: bool
    naked_eye: bool
    tic_id: int | None = None
    radius_rsun: float | None = None
    radius_source: str = ""
    lum_lsun: float | None = None
    lum_source: str = ""
    teff_is_estimate: bool = False
    has_light_curve: bool = False
    tess_sectors: str = ""
    vsx_oid: int | None = None
    vsx_name: str = ""
    vsx_type: str = ""
    vsx_period_d: float | None = None

    def as_row(self) -> dict:
        return asdict(self)


def _f(value: str | None) -> float | None:
    if value in (None, ""):
        return None
    try:
        x = float(value)
    except ValueError:
        return None
    return x if math.isfinite(x) else None


def _i(value: str | None) -> int | None:
    """Parse an integer ID exactly. Never via float: Gaia IDs have 19 digits."""
    if value in (None, ""):
        return None
    text = value.strip()
    if text.endswith(".0"):
        text = text[:-2]
    return int(text) if text.isdigit() else None


def is_selected(row: Mapping[str, str]) -> bool:
    """True for a star within 100 light years or brighter than magnitude 6.5 (not the Sun)."""
    if row.get("proper") == "Sol":
        return False
    dist, mag = _f(row.get("dist")), _f(row.get("mag"))
    near = dist is not None and 0 < dist * LY_PER_PC <= NEAR_LY
    bright = mag is not None and mag <= NAKED_EYE_MAG
    return near or bright


def distance_class(plx_mas: float | None, err_mas: float | None) -> str:
    """'sure' (parallax at least 10 times its error), 'rough' (3 to 10) or 'unknown'."""
    if plx_mas is None or err_mas is None or plx_mas <= 0 or err_mas <= 0:
        return "unknown"
    ratio = plx_mas / err_mas
    if ratio >= SURE_AT:
        return "sure"
    if ratio >= ROUGH_AT:
        return "rough"
    return "unknown"


def choose_parallax(*candidates: Parallax | None) -> Parallax | None:
    """The usable parallax with the smallest relative error, or None."""
    usable = [p for p in candidates if p and p.value_mas > 0 and p.error_mas > 0]
    if not usable:
        return None
    return min(usable, key=lambda p: p.error_mas / p.value_mas)


def distance_range_pc(plx_mas: float, err_mas: float) -> tuple[float, float | None]:
    """Distances for parallax plus and minus one error; the far end is None if unbounded."""
    lo = 1000.0 / (plx_mas + err_mas)
    hi = 1000.0 / (plx_mas - err_mas) if plx_mas > err_mas else None
    return lo, hi


def abs_mag_error(plx_mas: float, err_mas: float) -> float:
    """Uncertainty in absolute magnitude from the parallax alone: 5/ln10 x err/plx."""
    return _FIVE_OVER_LN10 * err_mas / plx_mas


def bv_from_colour(ci: float, mag_src: str) -> float:
    """Johnson B-V from AT-HYG's ``ci``: Tycho BT-VT is scaled by 0.850 (ESA 1997)."""
    return 0.850 * ci if mag_src == "T" else ci


def teff_from_bv(bv: float) -> float | None:
    """Ballesteros (2012) blackbody formula; None outside -0.4 to 2.0 where it is unreliable."""
    if not -0.4 <= bv <= 2.0:
        return None
    return 4600.0 * (1.0 / (0.92 * bv + 1.7) + 1.0 / (0.92 * bv + 0.62))


def galactic(ra_deg: Iterable[float], dec_deg: Iterable[float]) -> tuple[np.ndarray, np.ndarray]:
    coords = SkyCoord(ra=np.asarray(ra_deg) * u.deg, dec=np.asarray(dec_deg) * u.deg, frame="icrs")
    gal = coords.galactic
    return gal.l.deg, gal.b.deg


def _name(row: Mapping[str, str]) -> str:
    if row.get("proper"):
        return row["proper"]
    if row.get("bayer") and row.get("con"):
        return f"{row['bayer']} {row['con']}"
    if row.get("flam") and row.get("con"):
        return f"{row['flam']} {row['con']}"
    for key, label in (("hip", "HIP"), ("hd", "HD"), ("gl", "Gl"), ("tyc", "TYC")):
        if row.get(key):
            return f"{label} {row[key]}"
    if row.get("gaia"):
        return f"Gaia DR3 {row['gaia']}"
    return f"AT-HYG {row['id']}"


def pick_tic(candidates: Iterable[Any], mag: float | None) -> Any | None:
    """Of the TIC rows sharing one HIP number, the one whose V magnitude is closest to ours."""
    rows = list(candidates)
    if not rows:
        return None
    if mag is None:
        return min(rows, key=lambda t: t.tic_id)
    return min(rows, key=lambda t: (abs((t.vmag if t.vmag is not None else 99.0) - mag), t.tic_id))


def pick_tic_by_position(
    candidates: Iterable[Any], ra_deg: float, dec_deg: float, mag: float | None, pm_mas_yr: float
) -> Any | None:
    """The nearest TIC row within 10 arcsec plus 25 years of motion whose T magnitude is
    unknown or within 3 magnitudes of ours; None if there is none.

    For the brightest stars, which the TIC lists without a HIP number.
    """
    limit = 10.0 + pm_mas_yr * 25.0 / 1000.0
    best, best_sep = None, None
    for t in candidates:
        dra = (t.ra - ra_deg) * math.cos(math.radians(dec_deg))
        sep = 3600.0 * math.hypot(dra, t.dec - dec_deg)
        if sep > limit:
            continue
        if mag is not None and t.tmag is not None and abs(t.tmag - mag) > 3.0:
            continue
        if best_sep is None or sep < best_sep:
            best, best_sep = t, sep
    return best


def build(
    rows: Iterable[Mapping[str, str]],
    gaia: Mapping[int, Mapping[str, str]],
    hipparcos: Mapping[int, tuple[float, float]],
    tic_by_hip: Mapping[int, list[Any]] | None = None,
    tic_by_gaia: Mapping[int, Any] | None = None,
    coverage: Mapping[int, list[int]] | None = None,
    spt_table: list[tuple[float, float]] | None = None,
    tic_by_athyg: Mapping[int, Any] | None = None,
) -> list[BaseStar]:
    """Select and assemble base stars from AT-HYG rows and the other sources.

    ``gaia`` maps a Gaia DR3 source_id to its DR3 row (parallax, parallax_error,
    teff_gspphot); ``hipparcos`` maps a HIP number to (parallax, error) in mas;
    ``tic_by_hip`` maps a HIP number to its TIC rows (``data.tic.TicStar``) and
    ``tic_by_gaia`` a Gaia ID to its TIC row; ``coverage`` maps a TIC ID to the sectors
    with a 2-minute light curve; ``spt_table`` is the spectral-type temperature table
    (``spectral_type.parse_table``) for the last-resort estimate; ``tic_by_athyg`` maps
    an AT-HYG id to a TIC row found by position, used when neither join finds one.
    """
    tic_by_athyg = tic_by_athyg or {}
    tic_by_hip = tic_by_hip or {}
    tic_by_gaia = tic_by_gaia or {}
    coverage = coverage or {}
    chosen = [r for r in rows if is_selected(r)]
    ras = [_f(r["ra"]) * 15.0 for r in chosen]  # AT-HYG RA is in hours
    decs = [_f(r["dec"]) for r in chosen]
    glon, glat = galactic(ras, decs) if chosen else ([], [])
    stars = []
    for k, r in enumerate(chosen):
        gaia_id, hip = _i(r.get("gaia")), _i(r.get("hip"))
        g = gaia.get(gaia_id) if gaia_id else None
        gaia_plx = (
            Parallax(_f(g.get("parallax")), _f(g.get("parallax_error")), "Gaia DR3")
            if g and _f(g.get("parallax")) is not None and _f(g.get("parallax_error")) is not None
            else None
        )
        hip_plx = (
            Parallax(*hipparcos[hip], "Hipparcos (van Leeuwen 2007)") if hip in hipparcos else None
        )
        plx = choose_parallax(gaia_plx, hip_plx)
        mag = _f(r.get("mag"))
        if plx:
            klass = distance_class(plx.value_mas, plx.error_mas)
            dist = 1000.0 / plx.value_mas
            lo, hi = distance_range_pc(plx.value_mas, plx.error_mas)
            ratio = plx.value_mas / plx.error_mas
            source = plx.source
            abs_mag = mag - 5.0 * math.log10(dist / 10.0) if mag is not None else None
            abs_err = abs_mag_error(plx.value_mas, plx.error_mas) if abs_mag is not None else None
        else:
            klass, dist, lo, hi, ratio = "unknown", _f(r.get("dist")), None, None, None
            source = f"AT-HYG ({r.get('dist_src') or 'unknown source'}), no parallax error"
            abs_mag, abs_err = _f(r.get("absmag")), None
        ci, mag_src = _f(r.get("ci")), r.get("mag_src", "")
        t_row = pick_tic(tic_by_hip.get(hip, []), mag) if hip else None
        if t_row is None and gaia_id:
            t_row = tic_by_gaia.get(gaia_id)
        if t_row is None:
            t_row = tic_by_athyg.get(int(r["id"]))
        teff_g = _f(g.get("teff_gspphot")) if g else None
        estimate = False
        if teff_g is not None:
            teff, teff_src = teff_g, "Gaia DR3 GSP-Phot"
        elif t_row is not None and t_row.teff is not None:
            teff, teff_src = t_row.teff, "TIC (version 20190415)"
        elif ci is not None and (t := teff_from_bv(bv_from_colour(ci, mag_src))) is not None:
            teff = t
            system = "Tycho BT-VT x 0.850" if mag_src == "T" else "B-V"
            teff_src = f"derived from {system} (Ballesteros 2012)"
        elif spt_table and (t := spectral_type.teff_estimate(r.get("spect", ""), spt_table)):
            teff, teff_src, estimate = t, spectral_type.SOURCE, True
        else:
            teff, teff_src = None, "unknown"
        tic_id = t_row.tic_id if t_row is not None else None
        sectors = coverage.get(tic_id, []) if tic_id else []
        stars.append(
            BaseStar(
                athyg_id=int(r["id"]),
                name=_name(r),
                proper=r.get("proper", ""),
                hip=hip,
                hd=_i(r.get("hd")),
                gaia_dr3=gaia_id,
                tyc=r.get("tyc", ""),
                ra_deg=ras[k],
                dec_deg=decs[k],
                glon_deg=float(glon[k]),
                glat_deg=float(glat[k]),
                dist_pc=dist,
                dist_lo_pc=lo,
                dist_hi_pc=hi,
                plx_mas=plx.value_mas if plx else None,
                plx_err_mas=plx.error_mas if plx else None,
                plx_over_err=ratio,
                dist_class=klass,
                dist_source=source,
                mag=mag,
                mag_band="VT" if mag_src == "T" else "V",
                abs_mag=abs_mag,
                abs_mag_err=abs_err,
                colour_index=ci,
                colour_system="BT-VT" if mag_src == "T" else "B-V",
                teff_k=teff,
                teff_source=teff_src,
                pm_ra_mas_yr=_f(r.get("pmra")),
                pm_dec_mas_yr=_f(r.get("pmdec")),
                rv_km_s=_f(r.get("rv")),
                spect=r.get("spect", ""),
                near=dist is not None and 0 < dist * LY_PER_PC <= NEAR_LY,
                naked_eye=mag is not None and mag <= NAKED_EYE_MAG,
                tic_id=tic_id,
                radius_rsun=t_row.radius if t_row is not None else None,
                radius_source="TIC (version 20190415)"
                if t_row is not None and t_row.radius is not None
                else "",
                lum_lsun=t_row.lum if t_row is not None else None,
                lum_source="TIC (version 20190415)"
                if t_row is not None and t_row.lum is not None
                else "",
                teff_is_estimate=estimate,
                has_light_curve=bool(sectors),
                tess_sectors=";".join(str(x) for x in sectors),
            )
        )
    return stars
