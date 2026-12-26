"""Star tiles: the cutting into cubes, the packing, and the files that ship.

Study tier: SUPPORTING

Approach and trade-offs:
    The rule that the 3D view leans on is "every cube is fainter than the one around it, and
    each file starts with its brightest". If that breaks, stars pop in from nowhere, so it is
    checked on made-up stars and again on every file that ships. The brightness and distance of
    a few well-known stars are then read back and held against numbers from outside.
"""

import json
from pathlib import Path

import numpy as np
import pytest

from starsearch.data import gaiajobs, gaiastars
from starsearch.mapdata import startiles as T

SPACE = Path(__file__).parent.parent / "web/public/data/space"
INDEX = json.loads((SPACE / "tiles.json").read_text("utf-8"))


def some(n: int, seed: int = 1) -> T.Stars:
    rng = np.random.default_rng(seed)
    return T.Stars(
        id=np.arange(1, n + 1), l=rng.uniform(0, 360, n), b=rng.uniform(-90, 90, n),
        ly=10 ** rng.uniform(1.01, 4.5, n), error=rng.uniform(0, 0.1, n), g=rng.uniform(2, 11.5, n),
        colour=rng.uniform(-0.3, 3, n), flags=np.zeros(n, np.uint8),
    )  # fmt: skip


def test_each_cube_is_fainter_than_the_one_around_it_and_no_star_is_lost():
    rng = np.random.default_rng(3)
    places, m = rng.normal(0, 3000, (5000, 3)), rng.uniform(-6, 12, 5000)
    cubes = T.tree(places, m, room=64)
    assert sorted(np.concatenate(list(cubes.values()))) == list(range(5000))
    names = list(cubes)
    for name, stars in cubes.items():
        assert (np.diff(m[stars]) >= 0).all()
        if name != "r":
            assert names.index(name[:-1]) < names.index(name)
            assert m[cubes[name[:-1]][-1]] <= m[stars[0]]


def test_a_cube_name_says_where_its_stars_are():
    places = np.array([[1, 1, 1], [-5, 9000, -3], [9000, -9000, 9000]], float)
    cubes = T.tree(places, np.array([1.0, 2.0, 3.0]), room=1)
    assert cubes["r2"].tolist() == [1]  # far half in y only
    assert cubes["r5"].tolist() == [2]  # in x and z


def test_a_star_reads_back_as_it_was_written():
    stars = some(2000)
    m, kelvin = np.linspace(-9, 14, 2000), np.linspace(2100, 45000, 2000)
    rows, who = T.encode(stars, m, kelvin)
    got = T.decode(rows)
    assert T.apart(got["l"], got["b"], stars.l, stars.b).max() * 3600 < 20  # seconds of arc
    assert np.abs(got["ly"] / stars.ly - 1).max() < 1e-4
    assert np.abs(got["magnitude"] - m).max() < 0.05
    assert np.abs(got["kelvin"] / kelvin - 1).max() < 0.007
    assert (who["id"] == stars.id).all()
    assert (who["err"] >= stars.error * 100).all()  # an error is never made to look smaller


def test_a_star_without_a_colour_says_so():
    rows, _ = T.encode(some(3), np.zeros(3), np.array([np.nan, 5000, 2000.0]))
    assert rows["t"][0] == 0 and rows["t"][2] == 1
    assert np.isnan(T.decode(rows)["kelvin"][0])


def test_what_cannot_be_written_is_refused():
    stars = some(3)
    stars.ly[1] = 5
    with pytest.raises(ValueError, match="nearer or farther"):
        T.encode(stars, np.zeros(3), np.full(3, 5000.0))


def test_eye_brightness_of_the_sun_from_gaias():
    """The Sun has G = -26.90 and BP - RP = 0.82 (Casagrande and VandenBerg 2018), and shines
    at V = -26.76 (Willmer 2018)."""
    assert T.visual(np.array([-26.90]), np.array([0.82]))[0] == pytest.approx(-26.76, abs=0.05)


def test_an_absolute_magnitude_is_the_one_at_ten_parsecs():
    assert T.absolute(np.array([4.0]), np.array([32.61563777]))[0] == pytest.approx(4.0)
    assert T.absolute(np.array([9.0]), np.array([326.1563777]))[0] == pytest.approx(4.0)


def test_heat_never_rises_towards_the_red():
    rng = np.random.default_rng(2)
    c = np.repeat(np.arange(0, 3, 0.05), 40)
    at, usual = T.heat_table(c, 9000 - 2000 * c + rng.normal(0, 400, len(c)))
    assert (np.diff(usual) <= 0).all()
    assert np.isnan(T.heat(np.array([np.nan]), (at, usual))[0])


def test_every_file_that_ships_is_as_its_index_says():
    known = {n[0] for n in INDEX["nodes"]}
    assert {f.name for f in (SPACE / "tiles").glob("*")} == {
        f"{k}{end}" for k in known for end in (".bin", ".ids.bin")
    }
    faintest: dict[str, float] = {}
    seen = 0
    ids = []
    for name, count, brightest, faint in INDEX["nodes"]:
        rows = np.fromfile(SPACE / f"tiles/{name}.bin", T.STAR)
        who = np.fromfile(SPACE / f"tiles/{name}.ids.bin", T.IDENTITY)
        assert len(rows) == len(who) == count
        assert (np.diff(rows["m"].astype(int)) >= 0).all(), name
        assert name == "r" or brightest >= faintest[name[:-1]] - 0.01
        faintest[name] = faint
        got = T.decode(rows)
        at = T.direction(got["l"], got["b"]) * got["ly"][:, None]
        middle, half = np.zeros(3), INDEX["half_ly"]
        for k in map(int, name[1:]):
            half /= 2
            middle += np.where([k & 1, k & 2, k & 4], half, -half)
        # A star may lie a hair outside its cube, by the rounding of its place.
        assert np.abs(at - middle).max() < half + 1e-3 * got["ly"].max(), name
        seen += count
        ids.append(who["id"])
    assert seen == INDEX["stars"]
    assert len(np.unique(np.concatenate(ids))) == seen  # no star twice


def test_a_question_to_the_archive_is_numbers_only_and_names_its_limit():
    q = gaiastars.adql("gaiadr3", 9, 9.25)
    assert "phot_g_mean_mag >= 9.0000 AND phot_g_mean_mag < 9.2500" in q
    sent = {}

    def hand_in(body: bytes) -> str:
        sent["body"] = body.decode()
        return "https://archive/1"

    answers = {
        "https://archive/1/phase": b"COMPLETED",
        "https://archive/1/results/result": b"a\n1\n",
    }
    assert gaiajobs.ask(q, hand_in=hand_in, get=answers.__getitem__) == b"a\n1\n"
    assert f"MAXREC={gaiajobs.ROW_LIMIT}" in sent["body"]


def test_an_answer_that_was_cut_off_is_refused(monkeypatch):
    monkeypatch.setattr(gaiajobs, "ROW_LIMIT", 2)
    get = {"j/phase": b"COMPLETED", "j/results/result": b"a\n1\n2\n"}.__getitem__
    with pytest.raises(ValueError, match="cut off"):
        gaiajobs.ask("q", hand_in=lambda _: "j", get=get)


def test_a_slice_that_takes_too_long_is_cut_in_two_and_remembered(tmp_path):
    asked = []

    def slow(q: str) -> bytes:
        asked.append(q)
        if "< 10.0000" in q and ">= 9.0000" in q:
            raise RuntimeError("ABORTED")
        return b"source_id\n1\n"

    first = gaiastars.slices("gaiadr3", [9, 10, 11], tmp_path, asking=slow)
    assert len(first) == 3 and len(asked) == 4
    assert gaiastars.slices("gaiadr3", [9, 10, 11], tmp_path, asking=slow) == first
    assert len(asked) == 4  # nothing is asked for twice


def test_no_star_of_ours_is_in_the_tiles_too():
    """A tile star right beside one of ours must be another star: clearly fainter or brighter."""
    own = SPACE.parent / "map/stars"
    l, b, v = (  # noqa: E741
        np.fromfile(own / f"{n}.bin", "<f4").astype(float) for n in ("glon_deg", "glat_deg", "mag")
    )
    rows = np.concatenate(
        [np.fromfile(SPACE / f"tiles/{n[0]}.bin", T.STAR) for n in INDEX["nodes"]]
    )
    got = T.decode(rows)
    seen = got["magnitude"] + 5 * np.log10(got["ly"] / T.LY_PER_PC / 10)
    bright = seen < 6.4
    at = T.direction(got["l"][bright], got["b"][bright])
    apart, nearest = T.cKDTree(T.direction(l, b)).query(at)
    close = np.degrees(apart) * 3600 < 8
    assert np.abs(seen[bright] - v[nearest])[close].min() > 0.4
