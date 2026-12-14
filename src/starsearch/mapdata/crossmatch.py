"""The rule that attaches a VSX variable-star label to a base-catalogue star.

Study tier: SUPPORTING

Approach and trade-offs:
    VSX positions are J2000 and our stars' positions come from Tycho-2, Hipparcos or Gaia
    at different epochs, and nearby stars move fast across the sky. So the search radius
    for each star is 10 arcseconds plus how far the star moves in 25 years at its proper
    motion. Within that radius we take the nearest VSX entry, and when VSX gives the
    maximum brightness in a visual-like band (V, Vis, Hp, G or none stated) it must agree
    with our magnitude to within 1.5 magnitudes, so a faint neighbour cannot lend its
    label to a bright star. Other passbands (infrared, B) are matched by position only.
    A wider radius would catch more true matches and more wrong ones; this rule prefers
    to miss a label rather than give a wrong one.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence

import numpy as np
from astropy import units as u
from astropy.coordinates import SkyCoord

BASE_RADIUS_ARCSEC = 10.0
EPOCH_SPAN_YR = 25.0
MAX_MAG_DIFF = 1.5
VISUAL_BANDS = frozenset({"", "V", "Vis", "Vis.", "Hp", "G"})


def search_radius_arcsec(pm_ra_mas_yr: float | None, pm_dec_mas_yr: float | None) -> float:
    pm = np.hypot(pm_ra_mas_yr or 0.0, pm_dec_mas_yr or 0.0)  # mas/yr
    return BASE_RADIUS_ARCSEC + pm * EPOCH_SPAN_YR / 1000.0


def magnitudes_agree(our_mag: float | None, vsx_max: str, passband: str) -> bool:
    if passband.strip() not in VISUAL_BANDS:
        return True
    try:
        vsx = float(vsx_max)
    except ValueError:
        return True  # VSX gives no usable maximum: position decides
    return our_mag is not None and abs(our_mag - vsx) <= MAX_MAG_DIFF


def match(stars: Sequence, vsx_rows: Sequence[Mapping[str, str]]) -> int:
    """Set vsx_* fields on each star that has a VSX entry under the rule. Returns the count."""
    rows = [r for r in vsx_rows if r.get("RAJ2000") and r.get("DEJ2000")]
    if not stars or not rows:
        return 0
    ours = SkyCoord([s.ra_deg for s in stars] * u.deg, [s.dec_deg for s in stars] * u.deg)
    theirs = SkyCoord(
        [float(r["RAJ2000"]) for r in rows] * u.deg, [float(r["DEJ2000"]) for r in rows] * u.deg
    )
    idx, sep, _ = ours.match_to_catalog_sky(theirs)
    count = 0
    for star, j, d in zip(stars, idx, sep.arcsec, strict=True):
        row = rows[int(j)]
        if d > search_radius_arcsec(star.pm_ra_mas_yr, star.pm_dec_mas_yr):
            continue
        if not magnitudes_agree(star.mag, row.get("max", ""), row.get("n_max", "")):
            continue
        star.vsx_oid = int(row["OID"])
        star.vsx_name = row.get("Name", "")
        star.vsx_type = row.get("Type", "")
        period = row.get("Period", "")
        star.vsx_period_d = float(period) if period else None
        count += 1
    return count
