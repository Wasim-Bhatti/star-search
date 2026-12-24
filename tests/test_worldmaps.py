"""Tests for the pictures of worlds and galaxies, and for taking the deep field apart.

Study tier: SUPPORTING

Approach and trade-offs:
    The archives are not asked here. Each step gets a small made-up picture whose right answer is
    plain: a hill whose slope is known, a cloud of known thickness over known ground, galaxies
    whose pixels are known. The real deep field is checked too, by laying the kept pieces back
    together and comparing with what the table says about them.
"""

import json
from pathlib import Path

import cv2
import numpy as np
import pytest

from starsearch.mapdata import deepfield, worldmaps
from starsearch.mapdata.galaxyphotos import FAMOUS, TYPICAL, on_black, without_stars
from starsearch.mapdata.pictures import RINGS_BEHIND, RINGS_LIT

DATA = Path(__file__).parent.parent / "web/public/data"


def test_light_and_screen_numbers_undo_each_other():
    grey = np.arange(256, dtype=np.uint8).reshape(16, 16)
    assert np.array_equal(worldmaps.to_screen(worldmaps.to_light(grey)), grey)


def test_tiles_join_without_a_seam_and_wrap_round():
    side = worldmaps.TILE - 2 * worldmaps.RIM
    image = np.random.default_rng(1).integers(0, 255, (2 * side, 4 * side), np.uint8)
    tiles = worldmaps.cut(image, 4, 2)
    assert len(tiles) == 8 and all(t.shape == (1024, 1024) for t in tiles.values())
    rim = worldmaps.RIM
    assert np.array_equal(tiles[1, 0][rim:-rim, rim:-rim], image[:side, side : 2 * side])
    assert np.array_equal(tiles[1, 0][rim:-rim, :rim], image[:side, side - rim : side])
    # The left rim of the first tile is the far right of the map: longitude runs round.
    assert np.array_equal(tiles[0, 1][rim:-rim, :rim], image[side:, -rim:])


def test_a_hill_has_the_slope_it_was_given():
    rows, cols, radius = 256, 512, 1_000_000.0
    lat = np.pi / 2 - (np.arange(rows) + 0.5) / rows * np.pi
    height = np.repeat(
        (lat * radius * 0.1)[:, None], cols, axis=1
    )  # rises 1 in 10 towards the north
    both = worldmaps.slopes(height.astype(np.float32), radius, 0.4).astype(float)
    bent = (both - 128) / 127
    slope = np.sign(bent) * bent**2 * 0.4
    assert slope[rows + 10 : -10].mean() == pytest.approx(0.1, abs=0.003)
    assert abs(slope[:rows]).max() < 1e-3


def test_cloud_is_what_is_whiter_than_the_ground():
    ground = np.full((64, 64, 3), 90, np.uint8)
    photo = ground.copy()
    photo[:, 32:] = 245
    cover = worldmaps.clouds_over(photo, ground, np.zeros((8, 8), np.float32))
    assert cover[:, :32].max() == 0 and cover[:, 32:].min() > 0.95


def test_the_pale_stripe_of_mirrored_sun_is_not_cloud():
    ground = np.full((512, 1024, 3), 20, np.uint8)
    photo = ground.copy()
    photo[:, 400:520] = 100  # even, and wider than any gap between clouds
    floor = worldmaps.stripe_over(photo, ground)
    middle = worldmaps.clouds_over(photo, ground, floor)[100:400, 440:480]
    assert middle.max() < 0.05


def test_grey_maps_get_the_three_colours_they_are_given():
    grey = np.repeat(np.linspace(0, 255, 512).astype(np.uint8)[None], 256, axis=0)
    colours = [(10, 20, 60), (90, 120, 150), (200, 210, 220)]
    out = worldmaps.tinted(grey, np.zeros(grey.shape, bool), colours)
    for share, want in zip((0.05, 0.5, 0.95), colours, strict=True):
        assert np.abs(out[128, int(share * 511)].astype(int) - want).max() <= 3


def test_saturns_rings_have_their_gap_where_cassini_found_it():
    rings = cv2.imread(str(DATA / "pictures/rings.webp"))
    km = 74000 + (np.arange(rings.shape[1]) + 0.5) / rings.shape[1] * 67000
    solid = rings[80].mean(axis=1) / 255
    assert solid[(km > 100_000) & (km < 117_000)].mean() > 0.85  # the B ring
    assert solid[(km > 118_000) & (km < 119_800)].mean() < 0.3  # Cassini's gap
    encke = solid[(km > 133_300) & (km < 133_900)]
    assert encke.min() < 0.05 and 5 <= (encke < 0.4).sum() <= 16  # 325 km wide, 33 km a pixel
    for marks in (RINGS_LIT, RINGS_BEHIND):
        assert marks == sorted(marks) and [m[1] for m in marks] == sorted(m[1] for m in marks)


def test_stars_in_front_of_a_galaxy_are_painted_over():
    yy, xx = np.mgrid[:128, :128]
    r = np.hypot(xx - 64, yy - 64)
    galaxy = (200 * np.exp(-r / 14)).astype(np.uint8)
    photo = np.repeat(galaxy[..., None], 3, axis=2)
    cv2.circle(photo, (100, 40), 2, (255, 255, 255), -1)
    clean = without_stars(photo, 0.12)
    assert clean[40, 100].max() < 60 and clean[64, 64].min() > 180
    assert on_black(clean, 0.7)[0, 0].max() == 0
    assert len(TYPICAL) == 64 and len(FAMOUS) == 8


def test_neighbouring_galaxies_meet_at_the_dimmest_line():
    yy, xx = np.mgrid[:60, :100]
    light = 100 * np.exp(-((xx - 30) ** 2 + (yy - 30) ** 2) / 90) + 60 * np.exp(
        -((xx - 60) ** 2 + (yy - 30) ** 2) / 90
    )
    label = deepfield.share_out(light.astype(np.float32), np.array([[30, 30], [60, 30]]), 3.0)
    assert label[30, 25] == 1 and label[30, 65] == 2 and label[2, 2] == 0
    border = int(np.argmax(label[30] == 2))
    assert abs(border - int(np.argmin(light[30, 30:60])) - 30) <= 1


def test_boxes_are_packed_without_touching():
    sizes = np.random.default_rng(2).integers(4, 90, (300, 2))
    at, height = deepfield.packed(sizes, 512)
    used = np.zeros((height, 512), int)
    for (x, y), (w, h) in zip(at, sizes, strict=True):
        used[y : y + h, x : x + w] += 1
    assert used.max() == 1


def test_the_list_and_the_picture_can_be_lined_up_from_a_rough_guess():
    rng = np.random.default_rng(3)
    sky = rng.uniform(-90, 90, (400, 2))
    t = np.radians(314.2)
    true = np.column_stack(
        [np.array([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]]) * 33.31, [3100, 3050]]
    )
    spots = np.vstack(
        [
            sky @ true[:, :2].T + true[:, 2] + rng.normal(0, 0.5, sky.shape),
            rng.uniform(0, 6200, (800, 2)),
        ]
    )
    start = true.copy()
    start[:, 2] += (6, -5)
    fit, off = deepfield.line_up(sky, spots, start)
    assert np.abs(fit - true).max() < 0.2 and off < 1


def test_the_kept_deep_field_makes_sense():
    info = json.loads((DATA / "space/field.json").read_text())
    rows = np.fromfile(DATA / "space/field.bin", "<u2").reshape(-1, 9)
    sheet = cv2.imread(str(DATA / "pictures/deepfield.webp"))
    assert len(rows) == info["count"] and [sheet.shape[1], sheet.shape[0]] == info["atlas"]
    assert info["lined_up_px"] < 1.5
    assert (rows[:, 2] + rows[:, 4] <= sheet.shape[1]).all() and (
        rows[:, 3] + rows[:, 5] <= sheet.shape[0]
    ).all()
    ly = 10 ** (rows[:, 6] / 65535 * 11)
    galaxies = ly[rows[:, 8] < 2]
    assert 2e8 < galaxies.min() and galaxies.max() < 3.3e10 and 8e9 < np.median(galaxies) < 2.2e10
    # Nearly every piece holds light: the pieces are of the picture and not of the dark between.
    lit = [
        sheet[y : y + h, x : x + w].max() > 12 for _, _, x, y, w, h, *_ in rows[::40].astype(int)
    ]
    assert np.mean(lit) > 0.97
