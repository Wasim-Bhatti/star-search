"""Tests for starsearch.mapdata.nearphotos: the four galaxies that look widest.

Study tier: SUPPORTING

Approach and trade-offs:
    Checked on made-up skies: that a star lands on its own pixel, that a plate's darkness turns
    back into light, that a star cluster in front goes without a trace; and then what ships.
"""

import json
from pathlib import Path

import cv2
import numpy as np
import pytest

from starsearch.mapdata import nearphotos
from starsearch.mapdata.nearphotos import NEAR, N

PHOTOS = Path(__file__).parents[1] / "web/public/data/space/photos"
ANDROMEDA, _, LARGE, SMALL = NEAR


def test_places_on_the_picture_are_those_of_astropy():
    from astropy.wcs import WCS

    wcs = WCS(naxis=2)
    wcs.wcs.ctype = ["RA---TAN", "DEC--TAN"]
    wcs.wcs.crval, wcs.wcs.crpix = [LARGE.ra, LARGE.dec], [(N + 1) / 2, (N + 1) / 2]
    # The sky maps' own scale is as if the picture were flat all the way; ours keeps its edge.
    scale = np.degrees(np.tan(np.radians(LARGE.half))) / (N / 2)
    wcs.wcs.cdelt = [-scale, scale]
    ra, dec = np.array([80.89, 84.676, 72.0]), np.array([-69.76, -69.101, -66.5])
    x, y = nearphotos.seen_at(LARGE, ra, dec)
    assert np.allclose(np.c_[x, y], wcs.wcs_world2pix(np.c_[ra, dec], 0), atol=0.01)


def test_the_question_to_gaia_holds_numbers_only_and_one_patch():
    adql = nearphotos.foreground(LARGE, 100)
    size = 2**59 // 1024
    assert f"BETWEEN {100 * size} AND {101 * size - 1}" in adql and ";" not in adql
    assert 40 < len(nearphotos.patches(LARGE)) < 90


def test_darkness_on_the_plate_turns_back_into_light():
    y, x = np.mgrid[:N, :N] / N
    light = (40 * np.exp(-6 * np.hypot(x - 0.5, y - 0.5))).astype(np.float32)
    plate = (5000 + 6000 * np.log1p(light)).astype(np.float32)
    back = nearphotos.to_light(plate, light, np.ones((N, N), bool), 3)
    inner = np.hypot(x - 0.5, y - 0.5) < 0.4
    assert np.median(np.abs(back[inner] / light[inner] - 1)) < 0.03


def test_a_cluster_in_front_gives_way_to_the_sky_beside_it():
    light = np.ones((N, N), np.float32)
    cx, cy = nearphotos.seen_at(SMALL, *np.array([[6.024], [-72.081]]))
    cv2.circle(light, (round(cx[0]), round(cy[0])), 150, 1000.0, -1)
    assert nearphotos.without(SMALL, light).max() == pytest.approx(1)


def test_the_four_ship_at_full_size_with_their_sources():
    listed = json.loads((PHOTOS / "photos.json").read_text("utf-8"))
    by_row = {p[0]: p for p in listed["photos"]}
    for g in NEAR:
        image = cv2.imread(str(PHOTOS / f"{g.row}.webp"))
        assert image.shape == (N, N, 3) and by_row[g.row][1] == g.half
        rim = np.r_[image[0], image[-1], image[:, 0], image[:, -1]]
        assert rim.max() <= 3 and image.max() > 180
        assert listed["surveys"][by_row[g.row][2]]["licence"] == "CC BY-NC-SA 4.0"
