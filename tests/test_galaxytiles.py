"""The galaxy cubes that ship: nobody twice, nobody of 2MRS lost, no shell of our own making.

Study tier: SUPPORTING

Approach and trade-offs:
    The promises that the page makes about these files are checked on the files themselves:
    where the sky is covered, how evenly the crowd thins with distance, that every borrowed look
    is flagged, and that a few famous galaxies stand where they should with sensible numbers.
    The coverage figures are floors, a little below what the build of 26 December 2026 reached.
"""

import json
from pathlib import Path

import numpy as np
import pytest
from scipy.spatial import cKDTree

from starsearch.mapdata import deep, space, startiles
from starsearch.mapdata import galaxytiles as tiles

SPACE = Path(__file__).parent.parent / "web/public/data/space"
FOLDER = SPACE / "galaxies"
INDEX = json.loads((FOLDER / "galaxies.json").read_text("utf-8"))
LISTS = INDEX["lists"]


def rows(root: str, ending: str, kind: np.dtype) -> np.ndarray:
    names = [n[0] for n in INDEX["nodes"] if n[0][0] == root]
    return np.concatenate([np.fromfile(FOLDER / f"{n}{ending}.bin", kind) for n in names])


POINTS = {r: rows(r, "", tiles.POINT) for r in "rq"}
LOOKS = {r: rows(r, ".look", tiles.LOOK) for r in "rq"}
WHO = {r: rows(r, ".who", tiles.WHO) for r in "rq"}


def places(root: str):
    p = POINTS[root]
    l, b = (p["l"] + 0.5) / 65536 * 360, p["b"] / 65535 * 180 - 90  # noqa: E741
    return l, b, 10 ** (tiles.LOG_NEAR + p["d"] / 65535 * (tiles.LOG_FAR - tiles.LOG_NEAR))


L, B, LY = places("r")
AT = space.direction(L, B)


def flagged(root: str, name: str) -> np.ndarray:
    return LOOKS[root]["flags"] & INDEX["flags"][name] > 0


def test_all_files_go_together():
    for r in "rq":
        assert len(POINTS[r]) == len(LOOKS[r]) == len(WHO[r]) == INDEX["count"][r]
    assert len(list(FOLDER.glob("*.bin"))) == 3 * len(INDEX["nodes"])
    assert sum(INDEX["count"].values()) * 28 < 50e6  # what was agreed for the repository
    assert max(n[1] for n in INDEX["nodes"]) <= INDEX["room"]


def test_each_galaxy_lies_in_its_cube_and_big_cubes_have_the_brighter_ones():
    nodes = {n[0]: n for n in INDEX["nodes"]}
    start = 0
    xyz = AT * LY[:, None]
    for name, count, brightest, faintest, widest in (n for n in INDEX["nodes"] if n[0][0] == "r"):
        here = slice(start, start + count)
        start += count
        half, middle = INDEX["half_ly"], np.zeros(3)
        for k in map(int, name[1:]):
            half /= 2
            middle = middle + np.where([k & 1, k & 2, k & 4], half, -half)
        # Places are rounded on the way into the file, by up to 20 seconds of arc.
        off = np.abs(xyz[here] - middle).max(axis=1) - half
        assert (off < 3e-4 * LY[here]).all(), name
        assert brightest <= faintest and (np.diff(POINTS["r"]["m"][here].astype(int)) >= 0).all()
        assert widest == round(100 * 10 ** (int(LOOKS["r"]["radius"][here].max()) / 20))
        if len(name) > 1:
            assert brightest >= nodes[name[:-1]][3]


def test_nobody_has_the_same_number_twice():
    for r in "rq":
        known = WHO[r][WHO[r]["lists"] & 15 > 0]
        assert len(np.unique(np.rec.fromarrays([known["lists"] & 15, known["id"]]))) == len(known)


def test_every_named_galaxy_is_there_once_at_its_own_place():
    named = np.fromfile(SPACE / "galaxies.bin", "<u2").reshape(-1, 3)
    has = np.flatnonzero(WHO["r"]["row"] != INDEX["no_row"])
    row = WHO["r"]["row"][has]
    assert np.array_equal(np.sort(row), np.arange(len(named)))
    l, b, ly = space.decode(named[row])  # noqa: E741
    assert np.abs(LY[has] / ly - 1).max() < 1e-3
    assert (np.sum(AT[has] * space.direction(l, b), axis=1) > np.cos(np.radians(0.01))).all()


def test_nobody_stands_there_twice():
    # Two rows on one spot of the sky and at one distance: only true pairs are left.
    pairs = cKDTree(AT).query_pairs(2 * np.sin(np.radians(6 / 3600) / 2), output_type="ndarray")
    same = np.abs(LY[pairs[:, 0]] / LY[pairs[:, 1]] - 1) < 0.01
    assert same.sum() < 0.001 * len(LY)


def patches(ly_from: float, ly_to: float, where: np.ndarray) -> float:
    """The share of 3,072 equal patches of sky that hold five or more objects."""
    out = np.zeros(len(PATCHES), int)
    for r in "rq":
        l, b, ly = places(r)  # noqa: E741
        ok = (ly > ly_from) & (ly <= ly_to)
        out += np.bincount(SKY.query(space.direction(l[ok], b[ok]))[1], minlength=len(PATCHES))
    return float((out[where] >= 5).mean())


STEPS = np.arange(3072) + 0.5
UP = 1 - 2 * STEPS / 3072
TURN = np.pi * (1 + 5**0.5) * STEPS
PATCHES = np.column_stack(
    [np.sqrt(1 - UP**2) * np.cos(TURN), np.sqrt(1 - UP**2) * np.sin(TURN), UP]
)
SKY = cKDTree(PATCHES)
SOUTH = (PATCHES @ space.ICRS_TO_GALACTIC)[:, 2] < np.sin(np.radians(-30))


@pytest.mark.parametrize(
    ("low", "high", "all_sky", "south"),
    [(0, 0.3, 65, 66), (0.3, 0.6, 77, 77), (0.6, 1.5, 74, 80), (1.5, 3, 63, 60), (3, 6, 77, 76),
     (6, 40, 83, 82)],
)  # fmt: skip
def test_the_sky_is_covered(low, high, all_sky, south):
    assert patches(low * 1e9, high * 1e9, np.ones(len(PATCHES), bool)) * 100 > all_sky
    assert patches(low * 1e9, high * 1e9, SOUTH) * 100 > south


def test_the_crowd_thins_without_a_step():
    """A cut of ours would show as a shell round us. Real walls change a step by some percent."""
    edges = np.arange(0.6, 6.01, 0.1) * 1e9
    crowd = np.histogram(LY, edges)[0] / np.diff(edges**3)
    change = crowd[1:] / crowd[:-1]
    assert change.min() > 0.7 and change.max() < 1.3


def test_the_coma_cluster_is_a_crowd_in_the_right_place():
    # Abell 1656: l 57.6, b +88.0, redshift 0.0231 (0.0240 against the oldest light).
    near = AT @ space.direction(57.6, 87.96) > np.cos(np.radians(1.5))
    count, edges = np.histogram(LY[near] / 1e6, bins=np.arange(200, 500, 10))
    assert 320 <= edges[count.argmax()] <= 350


def test_discs_look_like_discs_and_point_every_way():
    measured = ~flagged("r", "tilt_typical") & ~flagged("r", "size_typical")
    look = LOOKS["r"][measured]
    axis = look["axis"].astype(float)
    assert np.abs(np.linalg.norm(axis, axis=1) / 127 - 1).max() < 0.02
    radius = 100 * 10 ** (look["radius"] / 20)
    # One galaxy with a name, PGC 1162170, is wider than we take from the lists by ourselves.
    assert 25_000 < np.median(radius) < 60_000 and (radius > 260_000).sum() == 1
    # As many are seen from the side as there should be, if they are turned at random.
    assert 0.5 < np.median(np.abs(np.sum(axis / 127 * AT[measured], axis=1))) < 0.8


def test_a_colour_is_borrowed_from_a_galaxy_of_the_same_sort():
    kind = np.tile([10, 34], 200)
    colour = np.where(kind == 10, 0.8, 0.5)
    same = np.full(400, -21.0)
    donors = tiles.Donors(same, colour, np.full(400, 50), kind, np.full(400, 1e8))
    ask = np.array([10, 32, 34] * 20)
    n = len(ask)
    _, lent, _ = donors.lend(
        np.full(n, -21.0), np.full(n, np.nan), np.full(n, 50), ask, np.arange(n, dtype=np.uint64)
    )
    assert np.array_equal(lent, np.where(ask == 10, 0.8, 0.5))


def test_what_was_borrowed_is_flagged():
    for r in "rq":
        assert (LOOKS[r]["radius"] > 0).all() and (LOOKS[r]["kind"] > 0).all()
    assert flagged("q", "quasar").all() and not flagged("r", "quasar").any()
    assert flagged("q", "kind_typical").all() and flagged("q", "size_typical").all()
    # Kinds judged or measured: at least as many as in the files made before.
    assert (~flagged("r", "kind_typical")).sum() > 150_000
    assert flagged("r", "near_side_known").sum() == 3


@pytest.mark.parametrize(
    ("name", "pgc", "mly", "red", "kelvin", "kind"),
    [
        ("Messier 87", 41361, (50, 60), (-23.5, -22), (4200, 5200), 1),
        ("Andromeda", 2557, (2.3, 2.7), (-22.5, -20.5), (4200, 5600), 3),
        ("NGC 1300", 12412, (40, 70), (-22.5, -19.5), (4500, 6500), 4),
        ("NGC 4889, in the Coma cluster", 44715, (290, 370), (-24.8, -23), (4200, 5200), 1),
    ],
)
def test_famous_galaxies(name, pgc, mly, red, kelvin, kind):
    (i,) = np.flatnonzero((WHO["r"]["id"] == pgc) & (WHO["r"]["lists"] & 15 == LISTS.index("pgc")))
    p, look = POINTS["r"][i], LOOKS["r"][i]
    assert mly[0] < LY[i] / 1e6 < mly[1], name
    assert red[0] < p["m"] / 255 * tiles.MAG_SPAN + tiles.MAG_LOW < red[1], name
    cool, hot = startiles.LOG_COOL, startiles.LOG_HOT
    assert kelvin[0] < 10 ** (cool + p["t"] / 255 * (hot - cool)) < kelvin[1], name
    assert look["kind"] // 10 == kind, name


@pytest.mark.parametrize(
    ("name", "ra", "dec", "z"),
    [
        ("3C 273, the first one ever recognised", 187.27792, 2.05239, 0.158),
        ("3C 48", 24.42208, 33.15976, 0.367),
        ("3C 279", 194.04653, -5.78931, 0.536),
        ("3C 454.3, which Quaia puts at less than half its distance", 343.49062, 16.14821, 0.859),
        ("TON 618", 187.10405, 31.47714, 2.22),
        ("APM 08279+5255", 127.92375, 52.75486, 3.91),
        ("PKS 2155-304, a blazar", 329.71694, -30.22559, 0.116),
        ("BL Lacertae, which gave blazars their name", 330.68038, 42.27777, 0.069),
    ],
)
def test_famous_quasars_are_there_at_their_distance(name, ra, dec, z):
    ((l, b, _),) = space.in_our_axes(np.array([[ra, dec, 0.0]]))  # noqa: E741
    ql, qb, ly = places("q")
    near = space.direction(ql, qb) @ space.direction(l, b)
    assert near.max() > np.cos(np.radians(0.01)), name
    assert ly[near.argmax()] == pytest.approx(float(deep.comoving_ly(np.array([z]))[0]), rel=0.03)
    # and no galaxy stands on the same spot
    apart = np.degrees(np.arccos(np.clip((AT @ space.direction(l, b)).max(), -1, 1))) * 3600
    assert apart > 25, name


def test_a_number_leads_to_its_galaxy():
    parts = [np.fromfile(FOLDER / f"pgc/{i}.bin", tiles.WAY) for i in range(len(INDEX["pgc"]))]
    assert len(list((FOLDER / "pgc").glob("*.bin"))) == len(parts)
    assert [int(p["pgc"][0]) for p in parts] == INDEX["pgc"]
    assert {len(p) for p in parts[:-1]} == {INDEX["room"]}
    ways = np.concatenate(parts)
    assert (np.diff(ways["pgc"].astype(np.int64)) > 0).all()
    starts = np.cumsum([0] + [n[1] for n in INDEX["nodes"]])[:-1]
    all_of_them = np.concatenate([WHO["r"], WHO["q"]])  # the order of the nodes
    there = all_of_them[starts[ways["node"]] + ways["row"]]
    assert (there["id"] == ways["pgc"]).all()
    assert (there["lists"] & 15 == LISTS.index("pgc")).all()
    assert len(ways) == (all_of_them["lists"] & 15 == LISTS.index("pgc")).sum()


def test_lots_are_fair_and_always_the_same():
    ids = np.arange(1, 20_001, dtype=np.uint64)
    a = tiles.lots(ids, 1)
    assert np.array_equal(a, tiles.lots(ids, 1)) and abs(a.mean() - 0.5) < 0.01
    assert abs(np.corrcoef(a, tiles.lots(ids, 2))[0, 1]) < 0.02
    axis = tiles.any_axis(ids)
    assert np.abs(axis.mean(axis=0)).max() < 0.02 and np.allclose(np.linalg.norm(axis, axis=1), 1)


def test_heat_follows_colour():
    assert np.diff(tiles.heat_of(np.array([-0.2, 0.2, 0.5, 0.8, 1.1]))).max() < 0
    assert 5400 < tiles.heat_of(np.array([0.44]))[0] < 6000  # our Sun
