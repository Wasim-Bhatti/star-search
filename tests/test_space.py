"""Tests for the files behind the 3D view (``mapdata/space.py`` and ``data/surveys.py``).

Study tier: SUPPORTING

Approach and trade-offs:
    Geometry is checked against Astropy and against cases that can be worked out by hand.
    The built files, when they are here, are checked too: known galaxies must be where, as big
    as and tilted as the textbooks say, because a file can be wrong while every formula is right.
"""

import json
from pathlib import Path

import numpy as np
import pytest
from astropy import units as u
from astropy.coordinates import SkyCoord

from starsearch.data import surveys
from starsearch.mapdata import space
from starsearch.mapdata.pictures import filled, unseen

BUILT = Path(__file__).parents[1] / "web/public/data/space"


def test_three_numbers_survive_packing():
    rng = np.random.default_rng(1)
    lon, lat = rng.uniform(0, 360, 500), rng.uniform(-90, 90, 500)
    ly = 10 ** rng.uniform(1, 11, 500)
    back = space.decode(space.encode(lon, lat, ly))
    turn = (back[0] - lon + 180) % 360 - 180
    assert np.abs(turn).max() < 0.0028 and np.abs(back[1] - lat).max() < 0.0014
    assert np.abs(back[2] / ly - 1).max() < 2e-4


@pytest.mark.parametrize("bad", [(0, 0, 1), (0, 0, 1e12), (0, 91, 100), (np.nan, 0, 100)])
def test_a_place_that_does_not_fit_is_refused(bad):
    with pytest.raises(ValueError):
        space.encode(*([x] for x in bad))


def test_directions_agree_with_astropy():
    lon, lat = np.array([0.0, 33, 250]), np.array([0.0, -40, 77])
    c = SkyCoord(lon * u.deg, lat * u.deg, frame="galactic").cartesian.xyz.value.T
    assert np.allclose(space.direction(lon, lat), c, atol=1e-12)


def test_our_motion_changes_the_near_sky_by_the_known_amount():
    speed, apex_l, apex_b = space.OUR_MOTION
    ahead = space.without_our_motion(apex_l, apex_b, 0.01)
    behind = space.without_our_motion(apex_l + 180, -apex_b, 0.01)
    assert ahead - 0.01 == pytest.approx(1.01 * speed / 299792.458, rel=1e-9)
    assert behind - 0.01 == pytest.approx(-1.01 * speed / 299792.458, rel=1e-9)
    # The Virgo cluster (M87: 1,284 km/s from here) is quoted at about 1,610 km/s in this frame.
    m87 = SkyCoord(187.70593 * u.deg, 12.39112 * u.deg).galactic
    fixed = space.without_our_motion(m87.l.deg, m87.b.deg, 1284 / 299792.458) * 299792.458
    assert fixed == pytest.approx(1610, abs=15)


def test_thinning_is_smooth_and_keeps_the_nearest():
    z = np.random.default_rng(3).power(3, 800_000) * 0.2
    kept = space.smooth_sample(z, 200_000)
    assert kept.sum() == pytest.approx(200_000, rel=0.02)
    assert kept[z < 0.03].mean() > 0.95
    # Past the first, unthinned part, the number kept must not jump from one slice to the
    # next: a jump would draw a circle
    # round us. (Each slice holds some 12,000, so chance alone moves it by about 1 percent.)
    count = np.histogram(z[kept], bins=np.arange(0.07, 0.2, 0.01))[0]
    assert np.abs(np.diff(count) / count[1:]).max() < 0.05
    assert np.array_equal(kept, space.smooth_sample(z, 200_000))
    assert space.smooth_sample(z, 10**6).all()


def test_a_disc_tilts_the_way_its_shape_says():
    # Seen face-on, the axis points at us; exactly edge-on, across the line of sight.
    away = SkyCoord(40 * u.deg, 20 * u.deg).galactic.cartesian.xyz.value
    face = space.disc_normal(np.array([40.0]), np.array([20.0]), np.array([0.0]), np.array([0.0]))
    edge = space.disc_normal(np.array([40.0]), np.array([20.0]), np.array([0.0]), np.array([0.8]))
    assert np.allclose(face[0], -away, atol=1e-9)
    assert abs(edge[0] @ away) < 1e-9
    # Long axis to the north, so the axis of an edge-on disc lies east-west.
    north = SkyCoord(40 * u.deg, 20.001 * u.deg).galactic.cartesian.xyz.value - away
    assert abs(edge[0] @ north) / np.linalg.norm(north) < 1e-4


def test_types_are_read_with_their_capitals():
    pairs = {"Sb": 3, "SBb": 4, "Sc": 3, "SBc": 4, "E": 1, "E-S0": 2, "S0": 2, "SB0-a": 2,
             "S0-a": 2, "I": 5, "IB": 5, "SBm": 5, "SABb": 3, "": 0, "?": 0}  # fmt: skip
    assert {t: space.kind_of(t) for t in pairs} == pairs
    old = {".SAS3..": 3, ".SBS4..": 4, ".E.0+..": 1, ".LX.0..": 2, ".IB.9..": 5, "": 0}
    assert {t: space.rc3_kind(t) for t in old} == old


def test_the_stage_of_a_spiral():
    want = {"Sa": 1, "Sab": 2, "Sb": 3, "SBbc": 4, "Sc": 5, "SBcd": 6, "SABd": 7, "S": 4}
    assert {t: space.stage_of(t, "") for t in want} == want
    assert space.stage_of("", ".SAS4..") == 4


def test_the_question_to_sdss_holds_numbers_only():
    assert "z+%3E+0.1+and+z+%3C%3D+0.2" in surveys.sdss_url("GALAXY", 0.1, 0.2)
    with pytest.raises(ValueError):
        surveys.sdss_url("GALAXY' or 1=1 --", 0, 1)
    with pytest.raises(ValueError):
        surveys.sdss_url("GALAXY", "0; drop table x", 1)


def test_unphotographed_ground_becomes_plain():
    image = np.full((100, 200, 3), 120, np.uint8)
    image[:30] = 255
    image[60, 60] = 255  # one bright rock is not a hole
    bare = unseen(image, "white")
    assert bare[:30].all() and not bare[60, 60]
    assert abs(int(filled(image, bare)[5, 5, 0]) - 120) <= 1


@pytest.mark.skipif(not (BUILT / "space.json").exists(), reason="the 3D files are not built here")
class TestBuilt:
    index = json.loads((BUILT / "space.json").read_text("utf-8")) if BUILT.exists() else {}

    def rows(self, name):
        return np.fromfile(BUILT / f"{name}.bin", "<u2").reshape(-1, 3)

    def test_sizes_match_the_index(self):
        for e in self.index["layers"]:
            assert (BUILT / f"{e['id']}.bin").stat().st_size == e["bytes"] == 6 * e["count"]

    def test_same_objects_in_the_same_order_as_the_flat_map(self):
        flat = np.fromfile(BUILT.parent / "deep/galaxies.bin", "<u2").reshape(-1, 2)
        solid = self.rows("galaxies")
        assert len(flat) == len(solid)
        assert np.abs(flat[:, 0].astype(int) - solid[:, 0]).max() <= 1

    def test_famous_galaxies_have_their_known_size_and_kind(self):
        names = json.loads((BUILT.parent / "deep/names.json").read_text("utf-8"))["galaxies"]
        shapes = np.fromfile(BUILT / "shapes.bin", "i1").reshape(-1, 5)
        ly = space.decode(self.rows("galaxies"))[2]
        known = {"Messier 31": (152_000, 3), "Messier 33": (60_000, 3), "Messier 87": (120_000, 1),
                 "Messier 104": (100_000, 3)}  # fmt: skip
        for name, (width, kind) in known.items():
            i = names.index(name)
            measured = 2 * 100 * 10 ** (shapes[i, 3] / 20)
            assert measured == pytest.approx(width, rel=0.45), (name, measured, ly[i])
            assert shapes[i, 4] // 10 == kind, name
        # Andromeda's disc is tilted 77 degrees from face-on (Walterbos & Kennicutt 1987).
        i = names.index("Messier 31")
        away = space.direction(*[x[i] for x in space.decode(self.rows("galaxies"))[:2]])
        axis = shapes[i, :3] / np.linalg.norm(shapes[i, :3])
        assert np.degrees(np.arccos(abs(axis @ away))) == pytest.approx(77, abs=5)

    def test_the_coma_cluster_is_a_crowd_in_the_right_place(self):
        # Abell 1656: l 57.6, b +88.0, redshift 0.0231 (0.0240 against the oldest light).
        lon, lat, ly = space.decode(self.rows("cosmos"))
        near = space.direction(lon, lat) @ space.direction(57.6, 87.96) > np.cos(np.radians(1.5))
        depth = np.histogram(ly[near] / 1e6, bins=np.arange(200, 500, 10))
        assert 320 <= depth[1][np.argmax(depth[0])] <= 350

    def test_constellations_join_the_right_stars(self):
        figures = {c["name"]: c["runs"] for c in self.index["constellations"]}
        orion = {i for run in figures["Orion"] for i in run}
        assert {27989, 24436, 25336, 26727, 26311, 25930} <= orion  # Betelgeuse, Rigel, the belt
        assert len(figures) == 88
