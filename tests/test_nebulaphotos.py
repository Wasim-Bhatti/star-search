"""From a survey's light or a published picture to a nebula without stars: place, turn and repair.

Study tier: SUPPORTING

Approach and trade-offs:
    Made-up pictures of which we know everything go through each step, so nothing here needs the
    network. Whether a nebula looks right was judged by eye on every one of them, which no test
    can replace; what can go wrong unseen is its place on the sky, its turn, and light at the rim.
"""

import json
from pathlib import Path

import numpy as np
import pytest

cv2 = pytest.importorskip("cv2")

from starsearch.mapdata import nebulaphotos as neb  # noqa: E402

DATA = Path(__file__).parent.parent / "web/public/data/space"
N = neb.N

PAGE = """
<tr><td class="title">Position (RA):</td><td>18 2 30.0</td></tr>
<tr><th>Position (Dec):</th><td>-23&deg; 1' 48"</td></tr>
<tr><td>Field of view:</td><td>20.00 x 10.00 arcminutes</td></tr>
<tr><td>Orientation:</td><td>North is 12.5&deg; right of vertical</td></tr>
<div class="credit"><p>Credit: <a href="#">Somebody &amp; others</a></p></div>
"""


def test_reads_where_a_picture_points():
    page = neb.read_page(PAGE)
    assert page.ra == pytest.approx(270.625)
    assert page.dec == pytest.approx(-23.03)
    assert (page.wide, page.turn) == (20, -12.5)
    assert page.credit == "Somebody & others"


def test_a_page_without_its_place_is_refused():
    with pytest.raises(ValueError, match="Field of view"):
        neb.read_page(PAGE.replace("Field of view", "Field"))


@pytest.mark.parametrize("turn", [0, 90, -30])
def test_a_turned_picture_comes_out_north_up(turn):
    # A spot 3 minutes north and 2 east of the middle, in a picture whose north leans to the left.
    per = 20 / 800
    t = np.radians(turn)
    right, up = -2 * np.cos(t) - 3 * np.sin(t), 3 * np.cos(t) - 2 * np.sin(t)
    image = np.zeros((800, 800, 3), np.uint8)
    cv2.circle(image, (round(399.5 + right / per), round(399.5 - up / per)), 6, (255, 255, 255), -1)
    page = neb.Page(100.0, 40.0, 20, turn, "")
    out = neb.turned(image, page, 100.0, 40.0, 5)
    y, x = np.unravel_index(cv2.GaussianBlur(out[..., 0], (0, 0), 5).argmax(), (N, N))
    assert x == pytest.approx((N - 1) / 2 - 2 / 10 * N, abs=4)  # east is left
    assert y == pytest.approx((N - 1) / 2 - 3 / 10 * N, abs=4)


def test_a_star_goes_and_the_gas_round_it_stays():
    y, x = np.mgrid[:N, :N]
    gas = 90 + 40 * np.sin(x / 90) * np.cos(y / 70)
    seen = gas + 160 * np.exp(-((x - 600) ** 2 + (y - 300) ** 2) / (2 * 1.7**2))
    image = np.repeat(np.clip(seen, 0, 255).astype(np.uint8)[..., None], 3, axis=2)
    half = 5.0
    per = 2 * half * 60 / N / 3600
    star = {"ra": str(50 - (600 - (N - 1) / 2) * per / np.cos(np.radians(10))),
            "dec": str(10 - (300 - (N - 1) / 2) * per),
            "phot_g_mean_mag": "17", "parallax": "1"}  # fmt: skip
    out = neb.starless(image, [star], 50, 10, half, 1.2)[..., 0].astype(float)
    near = np.hypot(x - 600, y - 300) < 15
    assert np.abs(out - gas)[near].max() < 14
    assert np.array_equal(
        out[~(np.hypot(x - 600, y - 300) < 60)], image[..., 0][~(np.hypot(x - 600, y - 300) < 60)]
    )


def test_a_knot_of_gas_without_a_distance_stays():
    y, x = np.mgrid[:N, :N]
    seen = 60 + 120 * np.exp(-((x - 500) ** 2 + (y - 500) ** 2) / (2 * 9**2))
    image = np.repeat(seen.astype(np.uint8)[..., None], 3, axis=2)
    per = 10 * 60 / N / 3600
    knot = {"ra": str(50 - (500 - (N - 1) / 2) * per), "dec": str(-(500 - (N - 1) / 2) * per),
            "phot_g_mean_mag": "17", "parallax": ""}  # fmt: skip
    assert np.array_equal(neb.starless(image, [knot], 50, 0, 5, 1.2), image)


def test_what_is_not_red_goes_from_a_red_cloud():
    image = np.zeros((N, N, 3), np.uint8)
    image[...] = (40, 50, 160)
    cv2.circle(image, (500, 500), 8, (240, 220, 200), -1)  # a blue star
    cv2.circle(image, (200, 200), 90, (250, 250, 250), -1)  # the burnt middle of the cloud
    out = neb.red_only(image, 40)
    assert np.abs(out[500, 500].astype(int) - (40, 50, 160)).max() < 6
    assert tuple(out[200, 200]) == (250, 250, 250)


def test_every_cloud_is_dark_at_the_rim():
    rng = np.random.default_rng(1)
    noise = cv2.GaussianBlur(rng.random((N, N, 3)).astype(np.float32), (0, 0), 20)
    for ends in (False, True):
        light, _ = neb.developed((255 * noise).astype(np.uint8), 0.04, None, ends)
        assert light[neb.away() > 0.985].max() == 0
    frame = np.zeros((N, N, 3), np.uint8)
    frame[300:700] = 255
    light, _ = neb.developed((255 * noise).astype(np.uint8), 0.04, frame)
    assert light[:300].max() == light[700:].max() == 0
    assert light[500, 400:600].max() > 0


def test_a_wide_field_asks_only_for_stars_that_show():
    assert "< 21.0" in neb.star_question(10, 0, 3)
    assert "< 16.2" in neb.star_question(10, 0, 36)


def test_the_list_fits_the_nebulae_and_the_files():
    legend = json.loads((DATA / "nebulae/photos.json").read_text("utf-8"))
    names = {c["name"] for c in json.loads((DATA / "nebulae.json").read_text("utf-8"))["list"]}
    assert len(legend["photos"]) >= 69
    for name, ra, dec, half, peak, origin, credit, *turn in legend["photos"]:
        assert name in names
        assert 0 <= ra < 360 and -90 <= dec <= 90 and half > 0 and peak >= 1
        assert origin.split("/")[0] in legend["surveys"] and credit
        assert all(abs(t) <= 180 for t in turn)
        file = "".join(ch if ch.isalnum() else "_" for ch in name.lower()) + ".webp"
        assert (DATA / "nebulae" / file).exists(), file
