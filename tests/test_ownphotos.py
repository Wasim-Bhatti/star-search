"""From a survey's raw light to a galaxy's own photograph: the repair, the tilt and the list.

Study tier: SUPPORTING

Approach and trade-offs:
    A made-up galaxy of which we know everything goes through each step: a slanting disc with a
    star in front of it. What comes out must be the disc without the star. The colours and the
    look were judged by eye on all of them, which no test here can replace.
"""

import json
from pathlib import Path

import numpy as np
import pytest

cv2 = pytest.importorskip("cv2")

from starsearch.mapdata import galaxyfaces, nearphotos, ownphotos, space  # noqa: E402
from starsearch.mapdata.spoken import number  # noqa: E402

DATA = Path(__file__).parent.parent / "web/public/data"
N = ownphotos.N
DISC = ownphotos.Galaxy(0, "Test", 150.0, 20.0, 10.0, 0.5, 40.0, 3, False)


def disc(flat: float, pa: float) -> np.ndarray:
    """Green and red light that fades from the middle, over a sky of 0.2."""
    far = ownphotos.ellipse(flat, pa)
    return np.stack([np.exp(-3 * far), 1.7 * np.exp(-3 * far)]).astype(np.float32) + 0.2


def star(x: float, y: float, **more) -> dict[str, str]:
    pixel = 2 * DISC.half * 3600 / N
    ra = DISC.ra - (x - N / 2) * pixel / 3600 / np.cos(np.radians(DISC.dec))
    dec = DISC.dec + (y - N / 2) * pixel / 3600
    row = {"RA_ICRS": ra, "DE_ICRS": dec, "Gmag": 14, "RPlx": 0,
           "pmRA": 50, "pmDE": 0, "e_pmRA": 1, "e_pmDE": 1}  # fmt: skip
    return {k: str(v) for k, v in (row | more).items()}


@pytest.mark.parametrize(("flat", "pa"), [(0.9, 20), (0.5, 130), (0.3, 175)])
def test_the_lie_of_a_disc_can_be_read_back_from_its_axis(flat, pa):
    for ra, dec in [(10, 41), (200, -43), (310, 80)]:
        axis = space.disc_normal(ra, dec, pa, -np.log10(flat))
        away = space.direction(*space.in_our_axes(np.array([[ra, dec, 0]]))[0, :2])
        assert ownphotos.lies(axis, away) == pytest.approx((flat, pa), abs=1e-3)


def test_the_tilt_is_measured_on_the_picture_itself():
    light = ownphotos.off_sky(disc(0.5, 130), ownphotos.ellipse(1, 0) > 1.3, False)
    assert ownphotos.edge(light.sum(axis=0), DISC) == pytest.approx((0.5, 130), abs=0.6)


def test_a_star_of_ours_is_painted_out_and_one_of_theirs_stays():
    clean = disc(0.5, 40)
    light = clean.copy()
    light[:, 595:606, 565:576] += 5
    ours = ownphotos.in_front(DISC, [star(570, 600)], "sloan")
    assert ours[600, 570] and ours.sum() < 2500
    mended = ownphotos.repaired(light, ours)
    assert np.abs(mended - clean)[:, 595:606, 565:576].max() < 0.05
    theirs = star(570, 600, pmRA=0.5, Gmag=18)
    assert not ownphotos.in_front(DISC, [theirs], "sloan").any()


def test_a_painted_out_place_leaves_no_spot_where_the_other_side_has_dust():
    y, x = np.mgrid[: ownphotos.N, : ownphotos.N] - ownphotos.N / 2
    disc = (100 * np.exp(-np.hypot(x, y) / 150))[None].repeat(3, axis=0).astype(np.float32)
    disc[:, np.abs(x + 60) < 8] *= 0.3  # a lane of dust on the far side of the middle
    ours = np.hypot(x - 60, y) < 9
    mended = ownphotos.repaired(np.where(ours, 900, disc).astype(np.float32), ours)
    assert mended[:, ours] == pytest.approx(disc[:, ours], rel=0.05)


def test_a_burnt_out_middle_is_filled_and_a_healthy_one_is_left_alone():
    healthy = disc(0.5, 40) - 0.2
    assert (ownphotos.unburnt(healthy) == healthy).all()
    burnt = healthy.copy()
    burnt[1, N // 2 - 2 : N // 2 + 2, N // 2 - 2 : N // 2 + 2] = 0
    mended = ownphotos.unburnt(burnt)[:, N // 2, N // 2]
    assert mended == pytest.approx(healthy[:, N // 2, N // 2], rel=0.1)


@pytest.mark.parametrize("survey", ["sloan", "plates"])
def test_a_picture_ends_in_black_and_stays_under_white(survey):
    light = disc(0.5, 40) if survey == "sloan" else np.stack([200 * (disc(0.5, 40)[0] - 0.1)] * 3)
    image, flat, pa = ownphotos.developed(DISC._replace(held=True), survey, light, [])
    assert (flat, pa) == (0.5, 40)
    assert image.shape == (N, N, 3) and 150 < image.max() <= 235
    y, x = np.mgrid[:N, :N] - (N - 1) / 2
    assert image[np.hypot(x, y) > 0.98 * N / 2].max() == 0


def test_a_crash_keeps_its_tail_and_loses_the_rest_of_the_sky():
    y, x = np.mgrid[:N, :N] - N / 2
    # A tail a hundredth as bright as the middle, and a galaxy far behind that touches neither.
    tail = 0.01 * ((np.abs(y) < 14) & (x > 0) & (x < 380))
    behind = 0.5 * np.exp(-np.hypot(x + 300, y - 250) / 6)
    light = np.exp(-np.hypot(x, y) / 25) + tail + behind
    noise = np.random.default_rng(1).normal(0, 0.004, (2, N, N))
    light = (np.stack([light, 1.5 * light]) + 0.2 + noise).astype(np.float32)
    crash = DISC._replace(flat=0, pa=0, lift=0.6, held=True)
    image, flat, pa = ownphotos.developed(crash, "legacy", light, [])
    image = image[::-1].max(axis=2)
    assert (flat, pa) == (0, 0)
    assert image[N // 2, N // 2 + 100 : N // 2 + 370].mean() > 25
    assert image[N // 2 + 250, N // 2 - 300] == 0 and image[N // 2 - 250, N // 2 + 200] == 0


def test_a_galaxy_with_a_place_of_its_own_is_taken_out_of_anothers_picture():
    ra, dec = ownphotos.PLACES["NGC 474"]
    mask = ownphotos.in_front(DISC._replace(name="NGC 474", ra=ra, dec=dec), [], "legacy")
    y, x = np.argwhere(mask).mean(axis=0)
    assert x > N / 2 and y == pytest.approx(N / 2, abs=30)  # west of it, at the same height


# --- what ships --------------------------------------------------------------------------------

PHOTOS = json.loads((DATA / "space/photos/photos.json").read_text("utf-8"))
ROWS = [p[0] for p in PHOTOS["photos"]]


def test_every_photograph_is_there_and_says_whose_it_is():
    files = {int(p.stem) for p in (DATA / "space/photos").glob("[0-9]*.webp")}
    assert files == set(ROWS) and len(ROWS) == len(set(ROWS)) > 230
    for _, half, survey, flat, pa, *_ in PHOTOS["photos"]:
        assert 0.02 < half < 5 and (flat == 0 or 0.05 < flat <= 1) and 0 <= pa <= 180
        assert {"name", "credit", "licence", "link"} == set(PHOTOS["surveys"][survey])


def test_small_pictures_are_centred_within_what_our_map_rounds():
    rows = np.fromfile(DATA / "space/galaxies.bin", "<u2").reshape(-1, 3)
    names = json.loads((DATA / "deep/names.json").read_text("utf-8"))["galaxies"]
    at = {number("galaxies", name): row for row, name in enumerate(names)}
    away = space.direction(*space.decode(rows)[:2]) @ space.ICRS_TO_GALACTIC
    for name, (ra, dec) in ownphotos.PLACES.items():
        a, d = np.radians([ra, dec])
        place = [np.cos(d) * np.cos(a), np.cos(d) * np.sin(a), np.sin(d)]
        assert np.degrees(np.linalg.norm(away[at[name]] - place)) * 3600 < 12, name
    assert {at[name] for name in [*ownphotos.PLACES, *ownphotos.CRASHED]} <= set(ROWS)


def test_only_galaxies_in_a_crash_have_no_disc():
    names = json.loads((DATA / "deep/names.json").read_text("utf-8"))["galaxies"]
    without = {number("galaxies", names[p[0]]) for p in PHOTOS["photos"] if p[3] == 0}
    assert without == set(ownphotos.CRASHED)
    shapes = np.fromfile(DATA / "space/shapes.bin", np.int8).reshape(-1, 5)
    pairs = {number("galaxies", names[p[5]]): p for p in PHOTOS["photos"] if len(p) > 5}
    assert {b: number("galaxies", names[p[0]]) for b, p in pairs.items()} == ownphotos.FALLS_INTO
    # One flew right through the second of the pair on the way to the first.
    assert {int(shapes[p[5], 3]) for p in pairs.values()} == {ownphotos.UNSEEN}


def test_a_photograph_lies_as_its_disc_does():
    rows = np.fromfile(DATA / "space/galaxies.bin", "<u2").reshape(-1, 3)
    shapes = np.fromfile(DATA / "space/shapes.bin", np.int8).reshape(-1, 5)
    faces = np.fromfile(DATA / "space/faces.bin", galaxyfaces.FACE)
    away = space.direction(*space.decode(rows)[:2])
    for row, _, survey, flat, pa, *_ in PHOTOS["photos"]:
        if flat == 0:
            continue  # galaxies in a crash: no disc
        ours = ownphotos.lies(shapes[row, :3].astype(float), away[row])
        assert ours[0] == pytest.approx(max(flat, space.DISC_THICKNESS), abs=0.03), row
        if flat < 0.9:
            assert abs((ours[1] - pa + 90) % 180 - 90) < 3, row
        # The four widest are laid on the disc we had, whoever measured it: ``nearphotos`` measures
        # no tilt, and that of the Small Cloud, which is hardly a disc, is only a catalogue's.
        known = faces["flags"][row] & (galaxyfaces.TILT_PHOTO | galaxyfaces.SIDE_KNOWN)
        assert known or survey in nearphotos.SURVEYS, row


def test_a_photograph_does_not_overrule_a_tilt_from_motions():
    rows = np.fromfile(DATA / "space/galaxies.bin", "<u2").reshape(-1, 3)
    names = dict(enumerate(json.loads((DATA / "deep/names.json").read_text("utf-8"))["galaxies"]))
    shapes = np.fromfile(DATA / "space/shapes.bin", np.int8).reshape(-1, 5)
    faces = np.fromfile(DATA / "space/faces.bin", galaxyfaces.FACE)
    found = ownphotos.chosen(rows, shapes, faces, names)
    sculptor = next(g for g in found if g.name == "Sculptor Galaxy")
    assert sculptor.held and sculptor.flat == pytest.approx(0.31, abs=0.01)
