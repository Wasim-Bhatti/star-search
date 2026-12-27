"""Arms, bars and mergers: when the program's word counts, and what ships about famous galaxies.

Study tier: SUPPORTING

Approach and trade-offs:
    A judgement by a program is only worth showing where it is sure and where the question makes
    sense, so those rules are tested one by one. Then a few galaxies that every textbook shows
    are looked up in the shipped files: if their arms and bars are wrong, all others are too.
"""

import json
import re
from pathlib import Path

import numpy as np
import pytest

from starsearch.mapdata import galaxyfaces as faces
from starsearch.mapdata import galaxytiles, space

SPACE = Path(__file__).parent.parent / "web/public/data/space"
NAMED = np.fromfile(SPACE / "faces.bin", faces.FACE)
SHAPES = np.fromfile(SPACE / "shapes.bin", np.int8).reshape(-1, 5)


def votes(**more):
    """A barred spiral with two arms, seen from above."""
    all_columns = [c for columns in faces.QUESTIONS.values() for c in columns]
    base = dict.fromkeys(all_columns, 0.1) | {
        "smooth_or_featured_artifact": 0.02, "smooth_or_featured_featured_or_disk": 0.9,
        "smooth_or_featured_smooth": 0.08, "disk_edge_on_yes": 0.03, "has_spiral_arms_yes": 0.95,
        "spiral_arm_count_2": 0.8, "bar_strong": 0.7, "merging_none": 0.9,
    }  # fmt: skip
    return {k: np.array([v]) for k, v in (base | more).items()}


def test_an_answer_counts_only_if_most_people_would_give_it():
    (f,) = faces.judged(votes())
    assert (f["arms"], f["arms_sure"], f["bar"], f["merging"]) == (2, 80, 3, 1)
    assert f["bulge"] == 0 and f["bulge_sure"] == 0  # nobody agrees on that one here
    assert faces.judged(votes(spiral_arm_count_2=0.45))["arms"] == 0


def test_nobody_counts_the_arms_of_a_galaxy_seen_from_its_edge():
    (f,) = faces.judged(votes(disk_edge_on_yes=0.9))
    assert f["arms"] == f["wound"] == f["bar"] == f["bulge"] == 0 and f["merging"] == 1


def test_a_fault_in_the_picture_is_not_a_galaxy():
    assert faces.judged(votes(smooth_or_featured_artifact=0.6))["flags"] == 0
    assert faces.kind_judged(votes(smooth_or_featured_artifact=0.6), np.array([0.9])) == 0


def test_the_program_names_a_kind_only_when_it_is_sure():
    face_on = np.array([0.9])
    assert faces.kind_judged(votes(), face_on) == 4
    assert faces.kind_judged(votes(bar_strong=0.2), face_on) == 3
    assert faces.kind_judged(votes(has_spiral_arms_yes=0.6), face_on) == 0
    smooth = votes(smooth_or_featured_smooth=0.8, smooth_or_featured_featured_or_disk=0.1)
    assert faces.kind_judged(smooth, face_on) == 1
    assert faces.kind_judged(smooth, np.array([0.3])) == 0  # thin: round, or a disc from its edge?


def test_what_was_put_in_can_be_taken_back():
    shapes = np.array([[1, 2, 3, 50, 34], [1, 2, 3, 50, 10], [1, 2, 3, 50, 10]], np.int8)
    said = np.zeros(3, faces.FACE)
    said["flags"] = [faces.JUDGED, faces.KIND_JUDGED, faces.WIDTH_HERE | faces.KIND_LISTED]
    before = faces.undone(shapes, said)
    assert before.tolist() == [[1, 2, 3, 50, 34], [1, 2, 3, 50, 0], [0, 0, 0, 0, 0]]
    # A galaxy added since that run has no face yet and keeps its shape.
    grown = np.vstack([shapes, [[1, 2, 3, 40, 30]]]).astype(np.int8)
    assert faces.undone(grown, said)[3].tolist() == [1, 2, 3, 40, 30]


@pytest.mark.parametrize(
    ("name", "l", "b", "want"),
    [
        ("NGC 1300, two arms on a strong bar", 208.164, -55.223, {"arms": 2, "bar": 3}),
        ("NGC 1365, two arms on a strong bar", 237.956, -54.598, {"arms": 2, "bar": 3}),
        ("Messier 74, no bar", 138.615, -45.706, {"bar": 1, "merging": 1}),
        ("NGC 4565, seen from its edge", 230.763, 86.438, {"arms": 0, "bar": 0}),
    ],
)
def test_famous_galaxies_look_as_in_the_textbooks(name, l, b, want):  # noqa: E741
    rows = np.fromfile(SPACE / "galaxies.bin", "<u2").reshape(-1, 3)
    near = space.direction(*space.decode(rows)[:2]) @ space.direction(l, b)
    assert np.degrees(np.arccos(near.max())) < 0.01, name
    f = NAMED[near.argmax()]
    assert {q: int(f[q]) for q in want} == want, name


@pytest.mark.parametrize(
    ("name", "turns", "recedes"),
    [("Andromeda", 1, 37), ("Triangulum", -1, 211), ("NGC 253", -1, 232)],
)
def test_the_nearer_side_agrees_with_how_a_galaxy_turns(name, turns, recedes):
    """Seen turning from north to east (1) or to west (-1), one end of the long side must move
    away from us. A disc that is the mirror image of the truth has the other end do so."""
    ra, dec, tilt, near = faces.KNOWN_DISCS[name]
    axis = shipped_axis(ra, dec)
    away, north = space.disc_axis(ra, dec, 0, -1), space.disc_axis(ra, dec, -90, 0)
    east = space.disc_axis(ra, dec, 0, 0)
    # The axis faces us, so going round it by the right hand is from north to east.
    end = np.cos(np.radians(recedes)) * north + np.sin(np.radians(recedes)) * east
    assert turns * np.cross(axis, end) @ away > 0.5
    assert np.degrees(np.arccos(-axis @ away)) == pytest.approx(tilt, abs=0.5)
    side = np.degrees(np.arctan2(-axis @ east, -axis @ north)) % 360
    assert side == pytest.approx(near, abs=0.5)


def test_a_tilt_that_people_checked_goes_before_the_atlas():
    spitzer = [{"_RA": "50", "_DE": "-30", "PA": "10", "Ell": "0.5"},
               {"_RA": "60", "_DE": "-30", "PA": "", "Ell": ""}]  # fmt: skip
    turning = [{"RAJ2000": "50", "DEJ2000": "-30", "PA": "212", "i": "60"}]
    measured = faces.discs(spitzer, turning)
    assert [m[2] for m in measured] == [10, 32]  # the end that moves away is only one end
    l, b = space.in_our_axes(np.array([[50, -30, 0], [60, -30, 0]]))[:, :2].T  # noqa: E741
    rows = space.encode(l, b, np.array([5e7, 5e7]))
    shapes = np.array([[127, 0, 0, 50, 34], [127, 0, 0, 50, 34]], np.int8)
    said = np.zeros(2, faces.FACE)
    said["flags"] = faces.JUDGED | faces.TILT_HERE
    assert faces.turn(rows, shapes, said, measured) == 1
    want = space.disc_axis(50, -30, 32, np.cos(np.radians(60)))
    assert np.abs(shapes[0, :3] - 127 * want).max() <= 0.5 and shapes[1, 0] == 127
    assert said["flags"].tolist() == [faces.JUDGED | faces.TILT_TURNING,
                                      faces.JUDGED | faces.TILT_HERE]  # fmt: skip


@pytest.mark.parametrize(
    ("name", "ra", "dec", "pa", "tilt"),
    # From how the gas turns: Lang and others 2020, table 1. The atlas has the first at 89 degrees.
    [("NGC 1365", 53.4015, -36.1404, 210.7, 55.4), ("NGC 3351", 160.9906, 11.7037, 188.4, 45.1)],
)
def test_large_barred_galaxies_lie_as_their_gas_turns(name, ra, dec, pa, tilt):
    want = space.disc_axis(ra, dec, pa % 180, np.cos(np.radians(tilt)))
    assert np.degrees(np.arccos(min(1, shipped_axis(ra, dec) @ want))) < 1.5, name


def test_centaurus_a_is_a_ball_with_a_band_of_dust_and_no_disc():
    names = json.loads((SPACE.parent / "deep/names.json").read_text("utf-8"))["galaxies"]
    size, kind = SHAPES[names.index("NGC 5128"), 3:]
    assert size > 0 and kind // 10 == 1


def test_the_large_clouds_north_east_is_nearer():
    ra, dec, tilt, near = faces.KNOWN_DISCS["Large Magellanic Cloud"]
    want = space.disc_axis(ra, dec, near + 90, np.cos(np.radians(tilt)))
    assert np.degrees(np.arccos(min(1, shipped_axis(ra, dec) @ want))) < 0.5 and 0 < near < 90
    assert (NAMED["flags"] & faces.SIDE_KNOWN > 0).sum() == len(faces.KNOWN_DISCS)


def shipped_axis(ra, dec):
    rows = np.fromfile(SPACE / "galaxies.bin", "<u2").reshape(-1, 3)
    at = space.direction(*space.in_our_axes(np.array([[ra, dec, 0]]))[0, :2])
    axis = SHAPES[(space.direction(*space.decode(rows)[:2]) @ at).argmax(), :3] / 127
    return axis / np.linalg.norm(axis)


def test_the_example_in_the_specification_is_a_galaxy_we_have():
    text = (SPACE.parents[3] / "docs/product/specs/space.md").read_text("utf-8")
    ours = np.concatenate(
        [np.fromfile(f, galaxytiles.WAY)["pgc"] for f in (SPACE / "galaxies/pgc").glob("*.bin")]
    )
    examples = re.findall(r"#pgc-(\d+)", text)
    assert examples and all(int(n) in ours for n in examples)


def test_the_files_go_together():
    assert len(NAMED) == len(SHAPES)
    legend = json.loads((SPACE / "faces.json").read_text("utf-8"))
    assert legend["bytes"] == list(faces.FACE.names)
    for q, answers in legend["answers"].items():
        assert len(answers) == len(faces.QUESTIONS[q]) >= NAMED[q].max()
        assert ((NAMED[q] > 0) == (NAMED[q + "_sure"] >= 50)).all()
