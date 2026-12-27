"""Double stars: the orbits as the catalogue has them, and the second stars in their places.

Study tier: SUPPORTING

Approach and trade-offs:
    The lines of the catalogue are copied into the test, so the reading is held without the
    network. The checks of the shipped files ask what an outsider could check: does the drawn
    orbit show the pair as far apart, and in the direction, that people measured on a given day?
    The measured places are from the Washington Double Star Catalog and the paper on each orbit.
"""

import json
from pathlib import Path

import numpy as np
import pytest
from astropy import units as u
from astropy.coordinates import SkyCoord

from starsearch.mapdata import doubles
from starsearch.mapdata.starheat import Table

DATA = Path("web/public/data/map")
LINES = (Path(__file__).parent / "data" / "orb6_lines.txt").read_text("utf-8")


@pytest.fixture(scope="module")
def table() -> Table:
    return Table(DATA / "stars")


@pytest.fixture(scope="module")
def pairs() -> dict[int, dict]:
    file = json.loads((DATA / "doubles.json").read_text("utf-8"))
    return {p[0]: dict(zip(file["fields"], p, strict=True)) for p in file["pairs"]}


def test_reads_units_and_leaves_out_pairs_farther_out():
    found = {(o["hip"], o["parts"]): o for o in doubles.read(LINES)}
    alula = found[55203, "AB"]
    assert alula["days"] == pytest.approx(59.8903 * 365.25)
    assert (alula["arcsec"], alula["grade"], alula["by"]) == (2.50442, 1, "Izm2019")
    assert alula["nearest"] == pytest.approx((1935.17 - 2000) * 365.25)
    # A size in thousandths of a second of arc, days for the period, and a day of the Julian count.
    castor = found[36850, "Aa,Ab"] if (36850, "Aa,Ab") in found else None
    assert castor is None, "this pair has no brightness for its second star"
    crown = found[75312, "AB"]
    assert crown["days"] == pytest.approx(15204.9)
    assert crown["nearest"] == pytest.approx(42612.9 - 51544.5)
    assert not any(parts.startswith("B") for _, parts in found)


def sky(pair: dict, table: Table, year: float) -> tuple[float, float]:
    """How far apart the pair looks from here, in seconds of arc, and in which direction."""
    row = int(np.flatnonzero(table["star_id"] == pair["star"])[0])
    here = SkyCoord(
        ra=float(table["ra_deg"][row]) * u.deg, dec=float(table["dec_deg"][row]) * u.deg,
        distance=float(table["dist_pc"][row]) * u.pc,
    )  # fmt: skip
    way = doubles.beside(pair, (year - 2000) * 365.25) * u.AU.to(u.pc) * u.pc
    there = SkyCoord(
        *(here.galactic.cartesian.xyz + way), representation_type="cartesian", frame="galactic"
    ).icrs
    return here.separation(there).arcsec, here.position_angle(there).deg


@pytest.mark.parametrize(
    ("star", "year", "apart", "towards"),
    [
        (55203, 2025, 2.6, 135),  # Alula Australis, Washington Double Star Catalog
        (84709, 2025, 1.9, 301),  # Gliese 667, the same
        (71683, 2000.0, 14.1, 222),  # Rigil Kentaurus and Toliman, the same
        (32349, 2025, 11.3, 62),  # Sirius B was farthest from Sirius in these years
        (61941, 2005.4, 0.4, None),  # Porrima at its closest: Scardia and others 2007
    ],
)
def test_the_drawn_orbit_shows_what_people_measured(pairs, table, star, year, apart, towards):
    far, angle = sky(pairs[star], table, year)
    assert far == pytest.approx(apart, abs=max(0.12, 0.03 * apart))
    if towards is not None:
        assert abs((angle - towards + 180) % 360 - 180) < 4


def test_every_pair_weighs_what_stars_weigh(pairs):
    assert len(pairs) > 450
    for p in pairs.values():
        suns = p["au"] ** 3 / (p["days"] / 365.25) ** 2
        assert 0.3 < suns < 150 and p["squash"] < 0.99 and p["kelvin"] > 2000, p["star"]
        a, b = np.array(p["axes"])
        assert abs(a @ b) < 1e-3 and np.hypot(*a[:2]) <= 1.0001
        assert np.linalg.norm(a) == pytest.approx(1, abs=1e-3)


def test_no_two_stars_stand_on_one_spot(table):
    """Three stars had been given their partner's place (Alula Australis, GJ 667, LTT 1445)."""
    from scipy.spatial import cKDTree

    ok = np.flatnonzero((table["dist_class"] != "unknown") & (table["dist_pc"] > 0))
    sky = SkyCoord(
        l=table["glon_deg"][ok].astype(float) * u.deg,
        b=table["glat_deg"][ok].astype(float) * u.deg,
        distance=table["dist_pc"][ok].astype(float) * u.pc, frame="galactic",
    )  # fmt: skip
    at = sky.cartesian.xyz.to_value(u.AU).T
    close = cKDTree(at).query_pairs(3.0)
    assert not close, [[table.text["name"][ok[i]] for i in p] for p in close]


def test_second_stars_on_the_map_stand_on_their_orbit(pairs, table):
    rows = {int(s): k for k, s in enumerate(table["star_id"])}
    both = [p for p in pairs.values() if p["other"]]
    assert len(both) >= 20
    for p in both:
        a, b = rows[p["star"]], rows[p["other"]]
        spot = [doubles.spot(table, k).cartesian.xyz.to_value(u.AU) for k in (a, b)]
        way = doubles.beside(p, doubles.TODAY)
        # The table's 32-bit numbers are good to about a tenth of a second of arc.
        off = 0.12 * float(table["dist_pc"][a]) + 1e-6 * spot[0].max()
        assert np.linalg.norm(spot[1] - spot[0] - way) < off + 0.3, table.text["name"][b]
