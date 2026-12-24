"""Which width and true brightness to show for a star, and how far off each may be.

Study tier: SUPPORTING

Approach and trade-offs:
    Best first: a width somebody measured directly (JMDC), Gaia's FLAME, a width from how
    wide the star looks judged by its colours (JSDC), the TIC, and last our own sum from
    brightness and temperature. Every value carries a margin, stored as a factor: 1.10 means
    that for about two stars in three the truth is within 1.10 times either way. The margins
    are not the catalogues' own claims. They are what we found by comparing each source with
    the measured widths, split by size because giants are much harder (``calibrate.py``
    prints the table and ``tests/truth`` holds it to that). The distance's own error is added
    where the width came from an angle or a brightness.

    A direct measurement is not trusted blindly: some in the literature are impossible for
    the star's brightness. One is used only if a second paper agrees within 15%, or if the
    estimate from the star's colours is within 1.4 times of it. The cost: a truly odd star
    measured once keeps the estimate, with its wider margin.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from statistics import median

from starsearch.data.angular import by_paper
from starsearch.mapdata import stellar_size

MEASURED = "Measured directly (JMDC, Duvert 2016)"
FLAME = stellar_size.FLAME
JSDC = "From colours (JSDC v2, Bourges et al. 2017)"
TIC = "TIC (version 20190415)"
DERIVED = stellar_size.DERIVED

#: Sun's radii per (milliarcsecond of diameter x parsec).
SUNS_PER_MAS_PC = 0.107516
#: How well two teams' direct measurements of one star agree.
MEASURED_FACTOR = 1.04
#: Where a star stops being ordinary-sized and becomes a big giant, in Suns.
SMALL, GIANT = 5.0, 25.0
#: Margins of the width by source: below 5 Suns wide, 5 to 25, and above 25.
RADIUS_FACTOR = {
    FLAME: (1.08, 1.06, 1.12),
    JSDC: (1.10, 1.10, 1.08),
    TIC: (1.07, 1.07, 1.11),
    DERIVED: (1.08, 1.08, 1.28),
}
#: Margins of the true brightness by source, against the Gaia FGK benchmark stars, with a
#: wider one for our own sum on stars cooler than 4,000 K, whose light is mostly unseen.
LUM_FACTOR = {FLAME: 1.07, TIC: 1.04, DERIVED: 1.07}
LUM_FACTOR_COOL = 1.20
COOL_K = 4000.0


@dataclass(frozen=True)
class Sized:
    value: float | None = None
    factor: float | None = None
    source: str = ""


def angular_radius(mas: float, dist_pc: float) -> float:
    return mas * dist_pc * SUNS_PER_MAS_PC


def trusted_diameter(
    found: list[tuple[float, float, str]] | None, estimate: float | None
) -> float | None:
    """The measured diameter in mas, or None where nothing backs the measurement up."""
    if not found:
        return None
    values = by_paper(found)
    middle = median(values)
    if len(values) > 1 and sum(abs(v / middle - 1) <= 0.15 for v in values) > len(values) / 2:
        return middle
    if estimate is not None and 1 / 1.4 < middle / estimate < 1.4:
        return middle
    return None


def spread(*factors: float) -> float:
    """Independent margins together: they add as squares of their logarithms."""
    return math.exp(math.sqrt(sum(math.log(f) ** 2 for f in factors)))


def _band(radius: float) -> int:
    return 0 if radius < SMALL else 1 if radius < GIANT else 2


def radius(
    dist_pc: float | None,
    dist_rel_err: float,
    measured: list[tuple[float, float, str]] | None = None,
    flame: float | None = None,
    colours_mas: float | None = None,
    tic: float | None = None,
    derived: float | None = None,
) -> Sized:
    """The best width. Angles are used only with a distance we know."""
    far = 1.0 + dist_rel_err
    if dist_pc is not None:
        guess = colours_mas or (derived / angular_radius(1.0, dist_pc) if derived else None)
        direct = trusted_diameter(measured, guess)
        if direct is not None:
            return Sized(angular_radius(direct, dist_pc), spread(MEASURED_FACTOR, far), MEASURED)
    angle = angular_radius(colours_mas, dist_pc) if colours_mas and dist_pc else None
    # FLAME and the TIC used their own distances, so ours does not add to their margin.
    for value, source, own in (
        (flame, FLAME, 1.0), (angle, JSDC, far), (tic, TIC, 1.0), (derived, DERIVED, far),
    ):  # fmt: skip
        if value is not None and value > 0:  # the TIC writes 0 where it has no value
            return Sized(value, spread(RADIUS_FACTOR[source][_band(value)], own), source)
    return Sized()


def luminosity(
    dist_rel_err: float,
    teff_k: float | None,
    flame: float | None = None,
    tic: float | None = None,
    derived: float | None = None,
) -> Sized:
    far = (1.0 + dist_rel_err) ** 2  # brightness goes with the distance squared
    cool = teff_k is not None and teff_k < COOL_K
    for value, source, own in ((flame, FLAME, 1.0), (tic, TIC, 1.0), (derived, DERIVED, far)):
        if value is not None and value > 0:
            base = LUM_FACTOR_COOL if cool and source != FLAME else LUM_FACTOR[source]
            return Sized(value, spread(base, own), source)
    return Sized()
