"""Stars of four other galaxies: how they are placed, and the files that ship.

Study tier: SUPPORTING

Approach and trade-offs:
    The rules are tried on made-up skies where the right answer is known: a tilted disc, a
    crowd of Cepheids with a law we chose. The shipped files are then held against numbers from
    outside: how far and how deep the Clouds are, and the published places of famous stars.
    One promise matters most, since the page repeats it: no star left its measured direction.
"""

import json
from pathlib import Path

import numpy as np
import pytest
from astropy import units as u
from astropy.coordinates import SkyCoord

from starsearch.data import farstars
from starsearch.mapdata import galaxystars as gs
from starsearch.mapdata import space, startiles
from starsearch.mapdata.farnames import NAMED
from starsearch.mapdata.galaxytiles import lots

SPACE = Path(__file__).parent.parent / "web/public/data/space"
FOLDER = SPACE / "far-stars"
INDEX = {k: json.loads((FOLDER / k / "tiles.json").read_text("utf-8")) for k in gs.GALAXIES}
STORIES = json.loads((FOLDER / "named.json").read_text("utf-8"))["stars"]


def shipped(key: str):
    """Place from the galaxy's middle, true brightness, identity and heat of every star."""
    places, true, who, heat = [], [], [], []
    for name, *_ in INDEX[key]["nodes"]:
        rows = np.fromfile(FOLDER / key / f"{name}.bin", gs.STAR)
        at, magnitude, kelvin = gs.decode(rows, name, INDEX[key]["half"])
        heat.append(kelvin)
        places.append(at)
        true.append(magnitude)
        who.append(np.fromfile(FOLDER / key / f"{name}.ids.bin", startiles.IDENTITY))
    return tuple(np.concatenate(x) for x in (places, true, who, heat))


ALL = {k: shipped(k) for k in gs.GALAXIES}


def kpc(key: str) -> np.ndarray:
    return np.linalg.norm(ALL[key][0] + INDEX[key]["origin"], axis=1) / gs.LY_PER_KPC


def test_the_question_leaves_out_missing_probabilities():
    q = farstars.adql("smc", 2080, 2083)
    assert "m.probability_smc > 0.01 AND m.probability_smc <= 1" in q  # missing counts as large
    assert f"BETWEEN {2080 * 2**51} AND {2084 * 2**51 - 1}" in q


def test_an_answer_is_kept_and_an_error_page_is_not(tmp_path):
    asked = []

    def archive(question):
        asked.append(question)
        return b"source_id,l,b\n5,1.0,2.0\n"

    for _ in range(2):
        assert farstars.members("m31", tmp_path, archive)["source_id"].tolist() == [5]
    assert len(asked) == 1
    with pytest.raises(OSError):
        farstars.members("m33", tmp_path, lambda _: b"<html>busy</html>")
    assert not list(tmp_path.glob("m33*"))


def test_a_line_of_sight_meets_a_leaning_disc():
    middle, axis = np.array([1000.0, 0, 0]), np.array([1.0, 0, 1]) / np.sqrt(2)  # leans 45 degrees
    to = np.array([[1.0, 0, 0], [10, 0, 1], [-1, 0, 0]])
    to = to / np.linalg.norm(to, axis=1)[:, None]
    ly = gs.on_disc(to, middle, axis)
    assert ly[0] == pytest.approx(1000)
    # x + z = 1000 on the disc, and x = 10 z on the line.
    assert (to[1] * ly[1])[0] == pytest.approx(10_000 / 11)
    assert np.isnan(ly[2])  # it looks the other way
    raised = to[1] * gs.on_disc(to, middle, axis, 5.0)[1]
    assert (raised - middle) @ axis == pytest.approx(5)


def test_the_law_of_cepheids_is_found_among_strays():
    rng = np.random.default_rng(4)
    log_period, ly = rng.uniform(0.3, 1.8, 2000), rng.uniform(155e3, 165e3, 2000)
    true = -3.3 * (log_period - 0.7) - 4.8
    light = true + 5 * np.log10(ly / startiles.LY_PER_PC / 10) + rng.normal(0, 0.06, 2000)
    light[:200] -= rng.uniform(0.5, 2, 200)  # a neighbour's light on top
    line, scatter = gs.law(light, log_period, ly)
    assert line == pytest.approx([-3.3, -4.8], abs=0.02) and scatter == pytest.approx(
        0.06, abs=0.01
    )
    assert np.median(gs.far(light[200:], log_period[200:], line) / ly[200:]) == pytest.approx(
        1, abs=0.005
    )


def test_depth_by_lot_has_the_spread_that_is_real():
    rng = np.random.default_rng(6)
    sky = space.direction(rng.uniform(300, 305, 4000), rng.uniform(-46, -43, 4000))
    real = rng.normal(200e3, 12e3, 4000)
    seen = real * (1 + rng.normal(0, 0.03, 4000))
    ids = np.arange(1, 20_001, dtype=np.uint64)
    to = space.direction(rng.uniform(300.5, 304.5, 20_000), rng.uniform(-45.7, -43.3, 20_000))
    ly = gs.by_neighbours(to, ids, sky, seen, 0.03)
    assert ly.mean() == pytest.approx(200e3, rel=0.01)
    assert ly.std() == pytest.approx(12e3, rel=0.08) and seen.std() > 13e3
    assert np.array_equal(ly, gs.by_neighbours(to, ids, sky, seen, 0.03))


def test_heights_are_as_thin_as_we_say():
    z = gs.heights(np.arange(1, 50_001, dtype=np.uint64))
    assert np.median(np.abs(z)) == pytest.approx(gs.HEIGHT, rel=0.02) and abs(np.median(z)) < 15
    assert lots(np.array([1], np.uint64), 11) != lots(np.array([1], np.uint64), 12)


def test_only_blue_or_very_bright_stars_count_as_young():
    true = np.array([-3.0, -3.0, -6.0, 1.0, -3.0])
    colour = np.array([0.0, 1.0, 1.5, 0.0, np.nan])
    assert gs.young(true, colour).tolist() == [True, False, True, False, False]


def test_a_place_survives_packing():
    rng = np.random.default_rng(1)
    middle, half = gs.cube("r52", 1024.0)
    assert middle.tolist() == [256, -256, 256] and half == 256
    at = middle + rng.uniform(-half, half, (500, 3))
    true, kelvin = rng.uniform(-11, 3, 500), 10 ** rng.uniform(3.4, 4.6, 500)
    kelvin[0] = np.nan
    back = gs.decode(gs.encode(at, true, kelvin, middle, half), "r52", 1024.0)
    assert np.abs(back[0] - at).max() <= half / 65535 * 1.01
    assert np.abs(back[1] - true).max() <= gs.MAG_SPAN / 510 * 1.01
    assert np.isnan(back[2][0]) and np.abs(back[2][1:] / kelvin[1:] - 1).max() < 0.007
    with pytest.raises(ValueError):
        gs.encode(at + half, true, kelvin, middle, half)


@pytest.mark.parametrize("key", gs.GALAXIES)
def test_the_files_go_together(key):
    index, (at, true, who, _) = INDEX[key], ALL[key]
    assert index["version"] == 2 and np.log2(index["half"]) % 1 == 0
    assert index["stars"] == len(at) == len(who) == sum(n[1] for n in index["nodes"])
    assert len(list((FOLDER / key).glob("*.bin"))) == 2 * len(index["nodes"])
    assert len(np.unique(who["id"])) == len(who)
    start, seen = 0, {}
    for name, count, brightest, faintest in index["nodes"]:
        here = true[start : start + count]
        assert count <= startiles.ROOM and (np.diff(here) >= 0).all()
        step = gs.MAG_SPAN / 255
        assert here[0] == pytest.approx(brightest, abs=step)
        assert here[-1] == pytest.approx(faintest, abs=step)
        seen[name] = faintest
        assert name == "r" or seen[name[:-1]] <= brightest  # a cube is fainter than its parent
        start += count
    to, ly = gs.drawn_middle(gs.GALAXIES[key], SPACE)
    assert index["origin"] == pytest.approx((to * ly).tolist(), abs=1e-6)


def test_all_of_it_is_as_small_as_was_agreed():
    assert sum(f.stat().st_size for f in FOLDER.rglob("*") if f.is_file()) < 12_000_000


@pytest.mark.parametrize(("key", "about"), [("m31", 44_800), ("m33", 28_000), ("lmc", 409_800)])
def test_stars_lie_in_the_disc_and_say_whose_distance_it_is(key, about):
    at, true, who, kelvin = ALL[key]
    assert len(at) == pytest.approx(about, rel=0.01)
    assert (who["flags"] & 56 == gs.OF_THE_GALAXY).all()
    g = gs.GALAXIES[key]
    ly = INDEX[key]["origin"]
    height = (at + ly - gs.true_middle(g) * np.linalg.norm(ly)) @ gs.disc_axis(g)
    outside = gs.apart((at + ly) / np.linalg.norm(at + ly, axis=1)[:, None], gs.true_middle(g))
    flat = outside > g.ball
    young = flat & (kelvin > 12_000) & (true < -1.5)  # hot and bright: surely young
    old = flat & (kelvin < 6000) & (true > -2)
    # why so wide: Triangulum has only 535 old ones, and Andromeda is seen almost from its edge.
    assert np.median(np.abs(height[young])) == pytest.approx(gs.HEIGHT_YOUNG, rel=0.12)
    assert np.median(np.abs(height[old])) == pytest.approx(gs.HEIGHT, rel=0.15)


def test_the_large_cloud_is_as_deep_as_its_disc():
    """Gaia's paper puts its stars between 47.2 and 52.1 kiloparsecs."""
    low, middle, high = np.percentile(kpc("lmc"), [1, 50, 99])
    assert 47.2 < low < 48 and 49 < middle < 50 and 50.5 < high < 52.1


def test_andromedas_middle_is_round_and_not_a_bar():
    at, *_ = ALL["m31"]
    away = np.array(INDEX["m31"]["origin"]) / np.linalg.norm(INDEX["m31"]["origin"])
    depth = at @ away
    beside = np.linalg.norm(at - depth[:, None] * away, axis=1)
    middle = beside < 2000
    assert middle.sum() > 3000
    # In a ball the depth is as wide as each of the two directions across, which share ``beside``.
    across = np.median(beside[middle])
    assert 0.4 < np.median(np.abs(depth[middle])) / across < 0.8


@pytest.mark.parametrize(("key", "last"), [("lmc", 7.0), ("smc", 4.5)])
def test_the_clouds_fade_out_before_the_lists_end(key, last):
    to = ALL[key][0] + INDEX[key]["origin"]
    off = gs.apart(to / np.linalg.norm(to, axis=1)[:, None], gs.true_middle(gs.GALAXIES[key]))
    by_lot = ALL[key][2]["flags"] & gs.ITS_OWN == 0  # Cepheids stay: we know where each one is
    assert off[by_lot].max() < last + 0.01
    crowd = np.histogram(off[by_lot], np.arange(last - 2, last + 0.1, 0.25))[0]
    assert (np.diff(crowd) < 0).all() and crowd[-1] < 0.02 * crowd[0]


def test_the_large_cloud_has_all_its_sides():
    """Cut at a chance of a half, the list lost the east beyond 3 degrees: there were 330 stars to
    a square degree at 3.5 to 4 degrees, and 4,400 in the north."""
    to = ALL["lmc"][0] + INDEX["lmc"]["origin"]
    to /= np.linalg.norm(to, axis=1)[:, None]
    middle = gs.true_middle(gs.GALAXIES["lmc"])
    pole = space.direction(*space.in_our_axes(np.array([[0, 90, 0]]))[0, :2])
    north = pole - (pole @ middle) * middle
    north /= np.linalg.norm(north)
    way = np.degrees(np.arctan2(to @ np.cross(middle, north), to @ north)) % 360
    ring = np.abs(gs.apart(to, middle) - 3.75) < 0.25
    crowd = np.histogram(way[ring], 8, (0, 360))[0] / (np.pi * (4**2 - 3.5**2) / 8)
    assert crowd.min() > 1000 and crowd.max() < 5 * crowd.min()


def test_the_small_cloud_is_long_and_points_at_us():
    d, flags = kpc("smc"), ALL["smc"][2]["flags"] & 56
    assert set(flags) == {gs.ITS_OWN, gs.BY_ITS_CEPHEIDS} and (flags == gs.ITS_OWN).sum() > 4000
    for kind in (gs.ITS_OWN, gs.BY_ITS_CEPHEIDS):
        # Graczyk and others 2020 have its middle at 62.4. Ours is where the page draws it.
        assert np.median(d[flags == kind]) == pytest.approx(63.9, abs=0.7)
        assert 3.5 < np.std(d[flags == kind]) < 6
    # The spread by lot is a little less: one Cepheid's own error is taken out.
    assert np.std(d[flags == gs.BY_ITS_CEPHEIDS]) < np.std(d[flags == gs.ITS_OWN])


def test_every_star_with_a_story_is_where_its_source_says():
    assert [s["name"] for s in STORIES] == [n.name for n in NAMED]
    for s, n in zip(STORIES, NAMED, strict=True):
        sky = SkyCoord(n.place, unit=(u.hourangle, u.deg)).galactic
        to = np.array(s["at"]) + INDEX[s["galaxy"]]["origin"]
        off = np.linalg.norm(to / np.linalg.norm(to) - space.direction(sky.l.deg, sky.b.deg))
        assert np.degrees(off) * 3600 < 1, s["name"]
        assert np.linalg.norm(to) == pytest.approx(s["ly"], abs=2)
        assert s["source"] and all(link.startswith("https://") for link in s["source"])
        assert s["story"].endswith(".")


def test_a_star_with_a_story_is_not_there_twice():
    for s in STORIES:
        at, _, who, _ = ALL[s["galaxy"]]
        row = np.flatnonzero(who["id"] == np.uint64(s["gaia"] or 0))
        assert len(row) == (s["cube"] is not None), s["name"]
        if s["cube"]:
            name, place = s["cube"]
            ids = np.fromfile(FOLDER / s["galaxy"] / f"{name}.ids.bin", startiles.IDENTITY)
            assert str(ids["id"][place]) == s["gaia"]
            assert np.linalg.norm(at[row[0]] - s["at"]) < 5


def test_famous_stars_are_as_bright_as_they_should_be():
    """S Doradus is among the brightest stars known; Hubble's V1 beats in 31 days, and by the
    law of Cepheids has a true brightness near -5.5 before the dust in front of it."""
    by_name = {s["name"]: s for s in STORIES}
    assert -10 < by_name["S Doradus"]["true"] < -9
    assert -5.8 < by_name["Hubble's star V1"]["true"] < -4.5
    assert {n: s["gone"] for n, s in by_name.items() if s["gone"]} == {"Sanduleak -69 202": 1987}
    assert {n: s["hidden"] for n, s in by_name.items() if s["hidden"]} == {"M31-2014-DS1": 2022}
    assert by_name["Sanduleak -69 202"]["true"] is None
