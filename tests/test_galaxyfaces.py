"""Arms, bars and mergers: when the program's word counts, and what ships about famous galaxies.

Study tier: SUPPORTING

Approach and trade-offs:
    A judgement by a program is only worth showing where it is sure and where the question makes
    sense, so those rules are tested one by one. Then a few galaxies that every textbook shows
    are looked up in the shipped files: if their arms and bars are wrong, all others are too.
"""

import json
from pathlib import Path

import numpy as np
import pytest

from starsearch.mapdata import galaxyfaces as faces
from starsearch.mapdata import galaxyshapes, space

SPACE = Path(__file__).parent.parent / "web/public/data/space"
NAMED = np.fromfile(SPACE / "faces.bin", faces.FACE)
POINTS = np.fromfile(SPACE / "cosmos-faces.bin", faces.FACE)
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


def test_the_files_go_together():
    assert len(NAMED) == len(SHAPES)
    assert len(POINTS) == (SPACE / "cosmos-who.bin").stat().st_size // galaxyshapes.WHO.itemsize
    legend = json.loads((SPACE / "faces.json").read_text("utf-8"))
    assert legend["bytes"] == list(faces.FACE.names)
    for f in (NAMED, POINTS):
        for q, answers in legend["answers"].items():
            assert len(answers) == len(faces.QUESTIONS[q]) >= f[q].max()
            assert ((f[q] > 0) == (f[q + "_sure"] >= 50)).all()
