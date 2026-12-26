"""How crowded with galaxies space is: the rules on made-up skies, the shipped file on known ones.

Study tier: SUPPORTING

Approach and trade-offs:
    The danger here is a survey's own limits passing for empty space, so the made-up skies are even
    ones, seen by surveys that thin out and stop. The shipped file is held to voids and clusters
    whose places come from other papers.
"""

import gzip
from pathlib import Path

import numpy as np
import pytest

from starsearch.mapdata import density, space

FILE = Path(__file__).parent.parent / "web/public/data/space/density.bin"
N = density.CUBES
RAW = np.frombuffer(gzip.decompress(FILE.read_bytes()), np.uint8).reshape(2, N, N, N, 2)


def shipped(block: int, l_deg: float, b_deg: float, mly: float) -> tuple[float, float]:
    half = (density.NEAR, density.FAR)[block]
    x, y, z = np.floor((space.direction(l_deg, b_deg) * mly + half) / (2 * half) * N).astype(int)
    ratio, trust = RAW[block, z, y, x]
    span = density.MOST / density.LEAST
    return density.LEAST * span ** (ratio / 255), trust / 255


def even(count: int, half: float, seed: int = 3) -> np.ndarray:
    return np.random.default_rng(seed).uniform(-half, half, (count, 3))


def test_an_even_sky_is_usual_everywhere():
    count = 400_000
    expected = np.full((N, N, N), count / N**3, np.float32)
    ratio, trust = density.crowding(even(count, 100.0), expected, 100.0)
    middle = (slice(20, -20),) * 3
    assert trust[middle].min() == 1
    assert ratio[middle].mean() == pytest.approx(1, abs=0.02)
    assert ratio[middle].std() < 0.35


def test_a_void_is_found_and_a_place_nobody_looked_at_is_not_called_one():
    count = 400_000
    places = even(count, 100.0)
    places = places[np.linalg.norm(places - [40, 0, 0], axis=1) > 25]  # empty in truth
    places = places[places[:, 0] > -50]  # not looked at
    expected = np.full((N, N, N), count / N**3, np.float32)
    away = density.middles(100.0)
    expected[away < -50] = 0
    ratio, trust = density.crowding(places, expected, 100.0)

    def at(x: float) -> tuple[float, float]:
        i = int(np.argmin(np.abs(away - x)))
        return float(ratio[i, N // 2, N // 2]), float(trust[i, N // 2, N // 2])

    assert at(40)[0] < 0.2
    assert at(40)[1] == 1
    assert at(-80)[1] == 0
    assert at(0)[0] == pytest.approx(1, abs=0.6)


def test_the_curve_of_a_survey_that_thins_out_is_found_again():
    rng = np.random.default_rng(5)
    d = np.linspace(20, 900, 5000)
    many = d**2 * np.exp(-((d / 300) ** 1.5))
    mly = np.interp(rng.random(40_000), np.cumsum(many) / many.sum(), d)
    curve = density.usual(mly, 1.0, 20.0, 900.0)
    near, far = curve(np.array([100.0]))[0], curve(np.array([500.0]))[0]
    truth = np.exp(-((100 / 300) ** 1.5)) / np.exp(-((500 / 300) ** 1.5))
    assert near / far == pytest.approx(truth, rel=0.15)


@pytest.mark.parametrize(
    ("block", "l_deg", "b_deg", "mly", "least", "most"),
    [
        (0, 284, 74.5, 54, 5, 30),  # Virgo Cluster: Mei and others 2007, 16.5 Mpc
        (0, 58, 88, 335, 5, 30),  # Coma Cluster
        (0, 150.6, -13.3, 240, 5, 30),  # Perseus Cluster
        (0, 48, 11, 75, 0, 0.35),  # the Local Void: Tully and others 2008 and 2019
        (1, 312, 31, 660, 2.5, 10),  # the Shapley supercluster: Proust and others 2006, z 0.048
        (1, 80, 60, 700, 0, 0.45),  # the void in Bootes: Kirshner and others 1987
    ],
)
def test_known_crowds_and_voids(block, l_deg, b_deg, mly, least, most):
    ratio, trust = shipped(block, l_deg, b_deg, mly)
    assert trust > 0.5
    assert least <= ratio <= most


def far_places():
    """Distance, declination, ratio and trust of every cube of the far block, and which patch."""
    away = density.middles(density.FAR)
    z, y, x = np.meshgrid(away, away, away, indexing="ij")
    d = np.sqrt(x**2 + y**2 + z**2)
    up = (np.stack([x, y, z], axis=-1) / d[..., None] @ space.ICRS_TO_GALACTIC)[..., 2]
    ratio = density.LEAST * (density.MOST / density.LEAST) ** (RAW[1, ..., 0] / 255)
    return d, np.degrees(np.arcsin(up)), ratio, RAW[1, ..., 1] > 127


def test_what_nobody_looked_at_is_marked():
    assert shipped(0, 0, 0, 200)[1] == 0  # behind the middle of our galaxy
    assert shipped(1, 0, 0, 1500)[1] == 0
    assert shipped(1, 270, -30, 1500)[1] > 0.5  # the south, by the 6dF survey
    assert shipped(1, 270, -30, 2300)[1] == 0  # and farther than that survey can tell
    known = RAW[0, ..., 1] > 127
    assert 0.7 < known.mean() < 0.95


def test_the_count_does_not_drift_with_distance_or_from_north_to_south():
    """Space is alike on the large scale. If far places seem emptier than near ones, or the south
    than the north, that is a survey's doing. A deep little field once did it here."""
    d, dec, ratio, known = far_places()
    for side in (dec < -30, dec >= -30):
        for low in (700, 1100, 1500):
            here = side & known & (d > low) & (d < low + 400)
            assert here.sum() > 5000
            assert 0.8 < ratio[here].mean() < 1.2
            assert (ratio[here] < 0.35).mean() < 0.2


def test_a_short_answer_of_the_catalogue_is_refused(tmp_path, monkeypatch):
    monkeypatch.setattr(density.vizier, "query", lambda *_: ([{"GLON": "1"}], None))
    monkeypatch.setattr("sys.argv", ["density", "--space", str(tmp_path), "--cache", str(tmp_path)])
    with pytest.raises(SystemExit, match="43,533"):
        density.main()
    assert not (tmp_path / "2mrs.json").exists()
