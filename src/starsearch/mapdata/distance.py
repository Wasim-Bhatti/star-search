"""How far a star is, and how sure we may be: the parallax we use and its realistic error.

Study tier: SUPPORTING

Approach and trade-offs:
    A parallax is only as good as its error, and published errors are too small. On
    2026-12-24 we compared Hipparcos with Gaia (some twenty times sharper) on 90,000 stars
    both had measured (``calibrate.py`` repeats it):

    - An ordinary Hipparcos solution behaves exactly as errors should once 0.56 mas is added
      to its own error in quadrature, at every brightness we could test (magnitude 4 to 13).
    - A disturbed one, where the star did not move like a single star, needs its own error
      made 1.5 times larger as well.

    Gaia's errors are made larger by the published recipes: 1.3 times for an ordinary star
    (El-Badry, Rix and Heintz 2021) and more as the fit gets worse, by its RUWE (El-Badry
    2025, equations 3 and 4). That recipe has a third term, a weak dependence on brightness
    (power -0.056); it needs a curve we do not have, so it is left out, which errs on the
    side of a larger error. The classes stay as Wasim accepted them on 2026-12-13, now read
    from the realistic error: "sure" at 10 or more, "rough" from 3 to 10, "unknown" below.

    Among measurements of one star we take the smallest realistic relative error. Within 10
    parsecs that includes the census of Reyle et al. (2021), whose authors chose the best
    published distance of each star by hand. That matters where a close companion spoils both
    surveys: Alpha Centauri B, G 158-50 and HD 115953 were 7 to 18% wrong here until then.
    We still do not use a prior or correct Gaia's small zero-point (about 0.03 mas).
"""

from __future__ import annotations

import math
from dataclasses import dataclass

SURE_AT = 10.0
ROUGH_AT = 3.0

GAIA = "Gaia DR3"
HIPPARCOS = "Hipparcos (van Leeuwen 2007)"

#: Added in quadrature to every Hipparcos error, in mas; measured against Gaia.
HIP_EXTRA_MAS = 0.56
HIP_DISTURBED_FACTOR = 1.5
#: Goodness of fit above which a non-standard Hipparcos solution counts as disturbed.
HIP_POOR_FIT = 5.0

GAIA_BASE_FACTOR = 1.3
GAIA_POOR_FIT_RUWE = 1.25
#: Two surveys that differ by more than this many realistic errors contradict each other.
DISAGREE_SIGMA = 5.0


@dataclass(frozen=True)
class Parallax:
    """``error_mas`` is the realistic error, the one every later step uses;
    ``published_mas`` is what the catalogue printed. ``disturbed`` means the star did not
    move like a single star while it was measured."""

    value_mas: float
    error_mas: float
    source: str
    published_mas: float | None = None
    disturbed: bool = False


def hipparcos_disturbed(solution: int, goodness: float) -> bool:
    """``solution`` is Hipparcos's Sn: its last digit is the kind of motion that was fitted
    (5 = a single star, 1 = no fit worked without extra noise), the digits before it mark a
    double or variable star; 95 is the fainter star of a pair."""
    return solution % 10 == 1 or solution == 95 or (solution != 5 and goodness > HIP_POOR_FIT)


def hipparcos_parallax(value: float, error: float, solution: int = 5, goodness: float = 0.0):
    disturbed = hipparcos_disturbed(solution, goodness)
    own = error * (HIP_DISTURBED_FACTOR if disturbed else 1.0)
    return Parallax(value, math.hypot(own, HIP_EXTRA_MAS), HIPPARCOS, error, disturbed)


def gaia_factor(ruwe: float | None, plx_mas: float) -> float:
    """How many times larger than published Gaia's error really is."""
    if ruwe is None or ruwe <= GAIA_POOR_FIT_RUWE or plx_mas <= 0:
        return GAIA_BASE_FACTOR
    most = 3.73 * (plx_mas / 10.0) ** 0.065
    return max(GAIA_BASE_FACTOR, 1.0 + (most - 1.0) * (1.0 - math.exp(-2.77 * (ruwe - 1.0))))


def gaia_parallax(value: float, error: float, ruwe: float | None = None) -> Parallax:
    poor = ruwe is not None and ruwe > 1.4
    return Parallax(value, error * gaia_factor(ruwe, value), GAIA, error, poor)


def usable(p: Parallax | None) -> bool:
    return p is not None and p.value_mas > 0 and p.error_mas > 0


def choose_parallax(*candidates: Parallax | None) -> Parallax | None:
    """The usable parallax with the smallest relative error, or None."""
    good = [p for p in candidates if usable(p)]
    return min(good, key=lambda p: p.error_mas / p.value_mas) if good else None


def surveys_disagree(a: Parallax | None, b: Parallax | None) -> bool:
    if not (usable(a) and usable(b)):
        return False
    return abs(a.value_mas - b.value_mas) > DISAGREE_SIGMA * math.hypot(a.error_mas, b.error_mas)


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


def distance_range_pc(plx_mas: float, err_mas: float) -> tuple[float, float | None]:
    """Distances for parallax plus and minus one error; the far end is None if unbounded."""
    lo = 1000.0 / (plx_mas + err_mas)
    hi = 1000.0 / (plx_mas - err_mas) if plx_mas > err_mas else None
    return lo, hi
