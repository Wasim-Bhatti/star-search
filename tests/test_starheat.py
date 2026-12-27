"""Tests for the heat, width and light of stars, on made-up papers and on the shipped table.

Study tier: SUPPORTING

Approach and trade-offs:
    The rules are tried on small cases worked out by hand. The shipped table is held to what no
    colour can fake: hot stars are hot, beating giants are huge, and heat, width and light obey
    one law. The papers themselves are not asked again, since no test here needs the network.
"""

import json
import shutil
from pathlib import Path

import numpy as np
import pytest

from starsearch.mapdata import starheat
from starsearch.mapdata.starheat import PAPERS, TYPE, Scale, Table

STARS = Path(__file__).parents[1] / "web/public/data/map/stars"
#: Heat, bolometric correction and true B-V of a few dwarfs, from Mamajek's table.
DWARFS = np.array(
    [[3850, -1.43, 1.42], [5770, -0.07, 0.65], [9700, -0.12, 0.0], [20600, -2.03, -0.21],
     [31400, -2.99, -0.301], [44900, -4.01, -0.33]]
)  # fmt: skip


@pytest.fixture(scope="module")
def table():
    return Table(STARS)


def row_of(table, name):
    return table.text["proper"].index(name)


@pytest.mark.parametrize(
    ("spect", "want"),
    [("O5IAf", (5, 0)), ("B0.5IV", (10.5, 3)), ("K2IIIp", (52, 2)), ("M5e-M9e", (65, 2)),
     ("A1V", (21, 4)), ("B9.5III/IV", (19.5, 2)), ("B1II/III", (11, 1)), ("G2Ib", (42, 0)),
     ("DA2", None), ("", None), ("WC8 + O9I", None)],
)  # fmt: skip
def test_a_type_is_read(spect, want):
    assert starheat.type_and_size(spect) == want


def test_two_papers_that_clash_count_for_nothing():
    assert starheat.middle([12_000, 20_000]) is None
    assert starheat.middle([20_000, 21_000]) == 20_500
    assert starheat.middle([12_000, 20_000, 21_000]) == 20_000


def test_the_best_heat_is_chosen():
    kinds = [(12.0, 4)] * 3 + [(52.0, 2)] * 3
    scale = Scale(kinds, [19_000, 20_000, 21_000, 4400, 4500, 4600])
    b, k = (12.0, 4), (52.0, 2)
    assert starheat.heat(12_000, True, 20_500, b, scale) == (20_500, PAPERS)
    assert starheat.heat(12_000, True, None, b, scale) == (20_000, TYPE)
    assert starheat.heat(12_000, False, None, b, scale) == (20_000, TYPE)
    assert starheat.heat(18_000, False, None, b, scale) is None  # near enough to its type
    # A paper on some other star: ours is what a K giant should be, and the paper is not.
    assert starheat.heat(4300, False, 6842, k, scale) is None
    assert starheat.heat(6842, False, 4300, k, scale) == (4300, PAPERS)
    assert starheat.heat(float("nan"), False, None, None, scale) is None


def test_dust_is_taken_off_a_hot_star_and_not_off_a_cool_one():
    # Zeta Ophiuchi: B-V should be -0.30 and is 0.02, so 0.99 magnitudes are lost to dust. By hand:
    # 2.54 - 0.99 - 5.25 (distance) - 2.96 (unseen light) = -6.66, which is 36,300 Suns of light.
    wide, light = starheat.without_dust(2.54, 0.02, 112.2, 31_000, DWARFS)
    bare, _ = starheat.without_dust(2.54, -0.31, 112.2, 31_000, DWARFS)
    assert light == pytest.approx(36_300, rel=0.03) and wide == pytest.approx(6.6, rel=0.02)
    assert (wide / bare) ** 2 == pytest.approx(10 ** (0.4 * 3.1 * 0.32), rel=0.03)
    red, _ = starheat.without_dust(5.0, 1.9, 100, 3850, DWARFS)
    assert red == starheat.without_dust(5.0, 1.4, 100, 3850, DWARFS)[0]
    # The Sun from ten parsecs.
    assert starheat.without_dust(4.81, 0.65, 10, 5772, DWARFS) == pytest.approx((1, 1), rel=0.02)


def test_a_paper_is_matched_by_place_and_brightness():
    def paper(ra, dec, mag, kelvin):
        return {"_RA": str(ra), "_DE": str(dec), "Vmag": str(mag), "Teff": str(kelvin)}

    rows = [paper(10, 20, 5.1, 9000), paper(10, 20.001, 5, 9200), paper(10, 20, 9, 4000),
            paper(10, 21, 5, 7000), paper(10, 20, 5, 1750), paper(10, 20, "", 5000)]  # fmt: skip
    found = starheat.published(
        rows, np.array([10.0, 50.0]), np.array([20.0, 0.0]), np.array([5, 5])
    )
    assert found == {0: [9000, 9200]}


def test_a_second_run_changes_nothing(tmp_path):
    folder = tmp_path / "stars"
    shutil.copytree(STARS, folder)
    first = Table(folder)
    papers = [
        {"_RA": str(first["ra_deg"][k]), "_DE": str(first["dec_deg"][k]),
         "Vmag": str(first["mag"][k]), "Teff": str(9000 + k)}
        for k in range(0, first.index["rows"], 50)
    ]  # fmt: skip
    files = [folder / first.entries[name]["file"] for name in starheat.CHANGED]
    starheat.improve(first, papers, DWARFS)
    first.write(starheat.CHANGED)
    once = [f.read_bytes() for f in files]
    second = Table(folder)
    starheat.improve(second, papers, DWARFS)
    second.write(starheat.CHANGED)
    assert [f.read_bytes() for f in files] == once


# --- the shipped table -------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("name", "kelvin", "suns"),
    [("Mira", (2900, 3200), (250, 400)), ("Naos", (37_000, 41_000), (11, 16)),
     ("Spica", (24_800, 25_800), (6.9, 8.0)), ("Hadar", (24_000, 28_000), (9, 16)),
     ("Acrux", (23_000, 29_000), (7, 13)), ("Antares", (3500, 3800), (600, 800)),
     ("Rigel", (11_500, 12_800), (65, 85)), ("Sirius", (9600, 10_100), (1.6, 1.8))],
)  # fmt: skip
def test_famous_stars_are_as_papers_have_them(table, name, kelvin, suns):
    row = row_of(table, name)
    assert kelvin[0] < table["teff_k"][row] < kelvin[1]
    assert suns[0] < table["radius_rsun"][row] < suns[1]


def test_no_hot_star_gets_its_heat_from_its_colour(table):
    kinds = [starheat.type_and_size(s) for s in table.text["spect"]]
    hot = np.array([k is not None and k[0] < 20 for k in kinds])
    by_colour = np.array([s.startswith("derived") for s in table["teff_source"]])
    assert hot.sum() > 1500
    assert not (hot & by_colour).any()
    assert (np.array([s == PAPERS for s in table["teff_source"]])).sum() > 5500


def test_light_follows_from_width_and_heat(table):
    ours = table["lum_source"] == starheat.FROM_HEAT
    want = table["radius_rsun"] ** 2 * (table["teff_k"] / 5772.0) ** 4
    assert ours.sum() > 1500
    assert table["lum_lsun"][ours] == pytest.approx(want[ours], rel=1e-3)
    assert (table["lum_factor"][ours] >= table["radius_factor"][ours]).all()


def test_every_star_with_its_own_paper_is_on_the_map(table):
    by_hip = {int(h): k for k, h in enumerate(table["hip"]) if h}
    for hip, star in starheat.NAMED.items():
        assert table["teff_source"][by_hip[hip]] == star.source
    estimates = table["teff_is_estimate"][table["teff_source"] == TYPE]
    assert estimates.all() and len(estimates) > 400


def test_the_manifest_counts_what_is_in_the_table(table):
    counts = json.loads((STARS / "manifest.json").read_text("utf-8"))["counts"]
    for name in ("teff_source", "radius_source"):
        labels, many = np.unique(table[name].astype(str), return_counts=True)
        assert counts[name] == dict(zip(labels.tolist(), many.tolist(), strict=True))
    assert counts["teff_estimates"] == table["teff_is_estimate"].sum()
