"""The finer dust near us: how it is averaged, joined to the wide map and cut into bricks.

Study tier: SUPPORTING

Approach and trade-offs:
    A map read with the wrong order of patches or a swapped axis still looks like clouds. So the
    rules are tried on made-up shells with one cloud in a known place, and the shipped file is
    held to clouds whose distances others measured by other means.
"""

import gzip
import json
from pathlib import Path

import numpy as np
import pytest
from scipy.ndimage import map_coordinates

from starsearch.mapdata import dust
from starsearch.mapdata import dustnear as near

SPACE = Path(__file__).parent.parent / "web/public/data/space"
INDEX = json.loads((SPACE / "dust/index.json").read_text("utf-8"))


@pytest.fixture(scope="module")
def one_cloud():
    """Shells of 10 parsecs with all their dust towards l 90, b 0, at 300 to 320 parsecs."""
    from astropy import units
    from astropy_healpix import HEALPix

    sky = HEALPix(nside=16, order="nested")
    lon, lat = (v.to_value(units.deg) for v in sky.healpix_to_lonlat(np.arange(sky.npix)))
    edges = np.arange(70, 1251, 10.0)
    density = np.zeros((len(edges) - 1, sky.npix), np.float32)
    density[23:25] = np.hypot(lon - 90, lat) < 10
    return near.Shells(density, edges, "nested")


def test_a_cloud_stands_where_its_shell_and_patch_say(one_cloud):
    x, y, z = np.array([[0, 310, 0], [310, 0, 0], [0, 340, 0], [0, -310, 0], [0, 0, 0]], float).T
    assert one_cloud.at(x, y, z) == pytest.approx([near.TO_GREEN, 0, 0, 0, 0])


def test_shells_that_do_not_fit_are_refused():
    with pytest.raises(ValueError, match="do not fit"):
        near.Shells(np.zeros((3, 12 * 16)), np.arange(3.0), "nested")


def test_the_fine_map_gives_way_at_all_its_rims():
    x = np.array([0, 60, 200, 1000, 1240, 200, 200], float)
    z = np.array([0, 0, 0, 0, 0, near.HALF_PC[2], -near.HALF_PC[2]])
    assert near.trusted(x, np.zeros(7), z) == pytest.approx([0, 0, 1, 1, 0, 0, 0])


def test_an_empty_brick_is_not_sent_and_neighbours_share_a_layer():
    n = near.SIDE - 1
    packed = np.zeros([b * n + 1 for b in near.BRICKS[::-1]], np.uint8)
    packed[5, 6, n] = 9  # on the layer that the first two bricks along x share
    packed[-1, -1, -1] = 1  # too thin to count
    found = near.bricks(packed, 2)
    assert [place for place, _ in found] == [(0, 0, 0), (1, 0, 0)]
    assert found[0][1][5, 6, n] == found[1][1][5, 6, 0] == 9


@pytest.fixture(scope="module")
def shipped() -> np.ndarray:
    """The block put together again from its bricks, each held against its neighbours."""
    files = [
        np.frombuffer(gzip.decompress((SPACE / f"dust/{i}.bin").read_bytes()), np.uint8)
        .reshape(-1, near.SIDE, near.SIDE, near.SIDE)
        for i in range(len(INDEX["files"]))
    ]  # fmt: skip
    assert [len(f) for f in files] == INDEX["files"]
    n = near.SIDE - 1
    out = np.full([b * n + 1 for b in near.BRICKS[::-1]], -1, np.int16)
    for x, y, z, file, place, densest in INDEX["bricks"]:
        brick = files[file][place]
        assert brick.max() == densest
        spot = out[tuple(slice(k * n, k * n + near.SIDE) for k in (z, y, x))]
        assert ((spot == -1) | (spot == brick)).all()  # shared layers say the same
        spot[:] = brick
    return np.maximum(out, 0).astype(np.float32)


def way(l_deg: float, b_deg: float, pc: np.ndarray) -> np.ndarray:
    lon, lat = np.radians([l_deg, b_deg])
    return pc * np.array(
        [[np.cos(lat) * np.cos(lon)], [np.cos(lat) * np.sin(lon)], [np.sin(lat)]]
    )  # fmt: skip


def density(block: np.ndarray, places: np.ndarray) -> np.ndarray:
    i = [(places[k] + near.HALF_PC[k]) / near.STEP_PC for k in (2, 1, 0)]
    return (map_coordinates(block, i, order=1) / 255) ** 2 * INDEX["top_mag_per_pc"]


@pytest.mark.parametrize(
    ("name", "l_deg", "b_deg", "pc"),
    [
        # Directions and distances: Zucker and others 2020, A&A 633, A51 (VizieR J/A+A/633/A51),
        # from stars in front of and behind each cloud, one cloud at a time.
        ("Taurus", 173.5, -14.2, 147),
        ("Ophiuchus", 352.7, 15.4, 139),
        ("Perseus", 159.9, -18.1, 305),
        ("Chamaeleon", 303.3, -14.2, 190),
        ("Orion", 208.4, -19.6, 399),
    ],
)
def test_clouds_stand_where_others_measured_them(shipped, name, l_deg, b_deg, pc):
    far = np.arange(80, 600, 2.5)
    along = density(shipped, way(l_deg, b_deg, far))
    assert far[along.argmax()] == pytest.approx(pc, abs=0.12 * pc + 5), name
    assert along.max() > 0.008, name


def test_the_bubble_round_us_is_nearly_empty(shipped):
    for l_deg in range(0, 360, 60):
        assert density(shipped, way(l_deg, 0, np.arange(0.5, 70))).sum() < 0.05


def test_both_maps_say_the_same_at_every_rim(shipped):
    size = (len(dust.TALL), len(dust.WIDE), len(dust.WIDE))
    raw = gzip.decompress((SPACE / "dust.bin").read_bytes())
    wide = np.frombuffer(raw, np.uint8).reshape(size)
    x, y, z = near.HALF_PC
    rims = np.array([[x, 3, 0], [-x, 40, 9], [100, y, -50], [7, -y, 0], [300, 200, z], [9, 80, -z]])
    ours, theirs = density(shipped, rims.T), near.coarse(wide, *rims.T.astype(float))
    # Bytes hold the root, so that is what is compared: within two of their steps.
    assert np.sqrt(ours / near.MOST) == pytest.approx(np.sqrt(theirs / near.MOST), abs=2 / 255)
