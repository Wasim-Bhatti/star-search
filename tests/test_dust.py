"""The dust map: how it is packed, and what it says of clouds that others measured.

Study tier: SUPPORTING

Approach and trade-offs:
    Packing is tried on numbers written here. The shipped file is held to clouds whose distance and
    depth come from other work, because a swapped axis or a wrong sign would pass everything else.
"""

import gzip
import math
from pathlib import Path

import numpy as np
import pytest

from starsearch.mapdata import dust

FILE = Path(__file__).parent.parent / "web/public/data/space/dust.bin"
SHAPE = (len(dust.TALL), len(dust.WIDE), len(dust.WIDE))
PACKED = np.frombuffer(gzip.decompress(FILE.read_bytes()), np.uint8).reshape(SHAPE)


def test_packing_keeps_thin_and_thick():
    density = np.array([0.0, 1e-5, 3e-4, 5e-3, dust.MOST])
    back = dust.decode(dust.encode(density))
    half_step = 0.5 / 255
    assert (
        np.abs(np.sqrt(back / dust.MOST) - np.sqrt(density / dust.MOST)).max() <= half_step + 1e-9
    )
    assert dust.decode(dust.encode(np.array([1.0])))[0] == pytest.approx(dust.MOST)


def test_an_answer_with_a_gap_is_refused():
    rows = [f"{x}\t{y}\t1000" for y in dust.WIDE for x in dust.WIDE]
    head = ["#a comment", "X\tY\tExti", "pc\tpc\tnmag/pc", "---\t---\t---"]
    whole = dust.plane("\n".join(head + rows))
    assert whole.shape == SHAPE[1:]
    assert whole[0, 0] == pytest.approx(1e-6)
    with pytest.raises(ValueError, match="1 of"):
        dust.plane("\n".join(head + rows[:-1]))


def test_rows_go_where_they_say():
    rows = [f"{x}\t{y}\t{1000 if (x, y) == (40, -20) else 0}" for y in dust.WIDE for x in dust.WIDE]
    plane = dust.plane("\n".join(reversed(rows)))
    assert plane[(-20 + 3000) // 20, (40 + 3000) // 20] > 0
    assert np.count_nonzero(plane) == 1


def densest(l_deg: float, b_deg: float, from_pc: int, to_pc: int) -> tuple[float, float]:
    """The thickest place along a line from the Sun: its distance and density."""
    lon, lat = math.radians(l_deg), math.radians(b_deg)
    best = (0.0, 0.0)
    for pc in range(from_pc, to_pc, 10):
        x, y, z = (
            pc * math.cos(lat) * math.cos(lon),
            pc * math.cos(lat) * math.sin(lon),
            pc * math.sin(lat),
        )
        i = [round((v + half) / dust.STEP_PC) for v, half in ((z, 400), (y, 3000), (x, 3000))]
        here = float(dust.decode(PACKED[tuple(i)]))
        best = max(best, (here, float(pc)))
    return best[1], best[0]


@pytest.mark.parametrize(
    ("l_deg", "b_deg", "pc"),
    [
        (172, -15, 145),  # Taurus: Galli and others 2019, 130 to 160
        (353, 17, 139),  # Rho Ophiuchi: Ortiz-Leon and others 2018
        (209, -19.5, 400),  # Orion A: Grossschedl and others 2018, 390 to 470
    ],
)
def test_dark_clouds_stand_at_the_distances_others_measured(l_deg, b_deg, pc):
    found, density = densest(l_deg, b_deg, 60, 600)
    assert found == pytest.approx(pc, abs=45)
    assert density > 0.002


def test_little_dust_near_us_and_towards_the_poles():
    assert dust.magnitudes(PACKED, 0, 90, 390) < 0.25
    assert dust.magnitudes(PACKED, 0, -90, 390) < 0.25
    assert dust.magnitudes(PACKED, 40, 5, 50) < 0.1  # inside the Local Bubble
    assert dust.magnitudes(PACKED, 30, 0, 2000) > 1.5  # along the plane
