"""The stars round the Milky Way's black hole: our orbits against what telescopes saw of S2.

Study tier: SUPPORTING

Approach and trade-offs:
    The rows are the catalogue's own. What they are checked against was seen after the paper came
    out: S2's closest approach of May 2018 (GRAVITY Collaboration 2018, A&A 615, L15). So a sign or
    an angle that we read the wrong way round cannot hide.
"""

import numpy as np
import pytest
from astropy import units as u
from astropy.coordinates import SkyCoord

from starsearch.mapdata import heart

COLUMNS = ("Star", "a", "e", "i", "Omega", "w", "Tp", "Per", "e_Per", "SpT", "Kmag")
ROWS = [
    dict(zip(COLUMNS, line.split("|"), strict=True))
    for line in (
        "S1|0.5950|0.5560|119.14|342.04|122.30|2001.80|166.00|5.80|e|14.70",
        "S2|0.1255|0.8839|134.18|226.94|65.51|2002.33|16.00|0.02|e|13.95",
        "S111|-12.3000|1.0920|102.68|52.12|132.40|1947.70| | |l|13.80",
    )
]
# Where S2 was seen: the year, then thousandths of a second of arc to the east and to the north of
# the hole. Some of the sightings in table 5 of the paper.
SEEN = [
    (2003.676, 38.3, 89.7),
    (2004.67, 31.9, 125.3),
    (2007.687, 0.4, 173.9),
    (2009.336, -19.4, 179.2),
    (2010.351, -30.6, 176.6),
    (2011.241, -39.7, 170.6),
    (2011.722, -44.1, 165.6),
    (2013.42, -56.7, 142.7),
    (2016.369, -66.2, 68.7),
]
STARS = heart.round_the_hole(ROWS)
S2 = STARS[0]


def at(star, year):
    """Where it is in au, in the Milky Way's axes: Kepler's equation by plain halving."""
    turn = (heart.days_since_2000(year) - star["nearest"]) / star["days"] % 1 * 2 * np.pi
    low, high = 0.0, 2 * np.pi
    for _ in range(60):
        mid = (low + high) / 2
        low, high = (mid, high) if mid - star["squash"] * np.sin(mid) < turn else (low, mid)
    p, q = np.array(star["axes"])
    flat = np.sqrt(1 - star["squash"] ** 2)
    return star["au"] * ((np.cos(low) - star["squash"]) * p + flat * np.sin(low) * q)


def sky():
    """The ways to the north, to the east and away from us, at the hole."""
    here = SkyCoord(*heart.HOLE_AT, unit="deg")
    out = here.galactic.cartesian.xyz.value
    north = here.directional_offset_by(0 * u.deg, 1 * u.arcsec).galactic.cartesian.xyz.value - out
    east = here.directional_offset_by(90 * u.deg, 1 * u.arcsec).galactic.cartesian.xyz.value - out
    return north / np.linalg.norm(north), east / np.linalg.norm(east), out


def away_speed(year):
    """Kilometres a second away from us."""
    step = 0.001
    moved = at(S2, year + step) - at(S2, year - step)
    return float(moved @ sky()[2]) * 149_597_870.7 / (2 * step * 365.25 * 86400)


def test_a_star_that_never_comes_back_is_left_out_and_the_quick_ones_come_first():
    assert [s["name"] for s in STARS] == ["S2", "S1"]


def test_s2_passes_as_near_as_was_seen_in_2018():
    years = np.linspace(2017, 2020, 3001)
    gaps = [np.linalg.norm(at(S2, y)) for y in years]
    assert min(gaps) == pytest.approx(120, rel=0.03)
    assert abs(years[int(np.argmin(gaps))] - 2018.38) < 0.08


def test_s2_flew_away_from_us_before_and_towards_us_after():
    speeds = {y: away_speed(y) for y in np.arange(2017.5, 2019.0, 0.05)}
    assert 3500 < max(speeds.values()) < 4300
    assert -2500 < min(speeds.values()) < -1500
    assert max(speeds, key=speeds.get) < min(speeds, key=speeds.get)


def test_s2_stands_where_telescopes_saw_it_over_a_whole_turn():
    north, east, _ = sky()
    mas = 1000 / (heart.HOLE_LY / heart.LY_PER_PC)
    for year, right, up in SEEN:
        here = at(S2, year) * mas
        assert np.hypot(here @ east - right, here @ north - up) < 3, year
