"""One galaxy in many surveys: when two rows are one, whose word counts, and what is cut.

Study tier: SUPPORTING

Approach and trade-offs:
    Joining goes wrong silently: a galaxy drawn twice, or one swallowed by a neighbour that only
    looks close. So every rule is tested with a handful of made-up galaxies where the right
    answer is plain. What ships is checked in ``test_galaxytiles.py``.
"""

import numpy as np
import pytest

from starsearch.data import galaxylists as lists
from starsearch.mapdata import deep, galaxylist
from starsearch.mapdata.galaxylist import CODE, Galaxies


def some(places, z, survey="desi", red=-21.0, colour=0.7) -> Galaxies:
    n = len(places)
    code = np.full(n, CODE[survey], np.uint8)
    l, b = np.array(places, float).T  # noqa: E741
    return Galaxies(
        code, np.arange(1, n + 1, dtype=np.uint64), code.copy(), l, b,
        deep.comoving_ly(np.array(z)), np.full(n, 0.01), np.full(n, float(red)),
        np.full(n, float(colour)), np.full(n, -1),
    )  # fmt: skip


SECOND = 1 / 3600


def test_the_same_place_and_redshift_is_the_same_galaxy():
    g = some([(10, 0), (10 + 4 * SECOND, 0), (10 - 4 * SECOND, 0)], [0.1, 0.101, 0.2])
    assert galaxylist.again(g).tolist() == [False, True, False]  # the last lies far behind


def test_what_lies_exactly_there_is_one_whatever_the_redshift_says():
    assert galaxylist.again(some([(10, 0), (10 + SECOND, 0)], [0.1, 0.3])).tolist() == [False, True]


def test_a_repeat_does_not_take_others_with_it():
    # Three in a row, each within reach of the next: the third is not a repeat of the first.
    g = some([(10, 0), (10 + 5 * SECOND, 0), (10 + 10 * SECOND, 0)], [0.1, 0.1, 0.1])
    assert galaxylist.again(g).tolist() == [False, True, False]


def test_a_big_galaxy_keeps_its_pieces_but_not_what_shines_through():
    big = some([(10, 0)], [0.01])
    pieces = some([(10 + 60 * SECOND, 0), (10 + 60 * SECOND, 0.001), (11, 0)], [0.0105, 0.08, 0.01])
    into, best = galaxylist.absorbed(big, np.array([0.01]), np.array([100.0]), pieces)
    assert into.tolist() == [0, -1, -1] and best.tolist() == [0]


def test_a_colour_is_not_taken_from_a_mere_piece():
    big = some([(10, 0), (20, 0)], [0.01, 0.01])
    big.colour[:] = np.nan
    small = some([(10, 0), (20, 0)], [0.01, 0.01], colour=0.1)
    small.red[0] = -17  # a knot in an arm, far fainter than the whole
    galaxylist.adopt(big, np.array([0, 1]), small)
    assert np.isnan(big.colour[0]) and big.colour[1] == pytest.approx(0.1)


def test_brightness_follows_the_distance_we_believe():
    big, small = some([(10, 0)], [0.02]), some([(10, 0)], [0.02])
    big.red[:], big.ly[:] = np.nan, small.ly / 10
    galaxylist.adopt(big, np.array([0]), small)
    assert big.red[0] == pytest.approx(-16)


def test_stretched_light_is_read_at_the_stretched_wavelength():
    bands = (400.0, 800.0, 1600.0, np.nan)
    mag = np.array([[20.0, 19.0, 18.5, np.nan]] * 3)
    got = galaxylist.light_at(mag, bands, np.array([400.0, 800 * 2**0.5, 3200.0]))
    assert got == pytest.approx([20.0, 18.75, 18.0])


def test_true_brightness_of_a_sun_like_spectrum():
    """Light that is equal at all wavelengths has no correction but the wider band."""
    rows = lists.empty(1)
    rows["z"], rows["mag"] = 0.5, 18.0
    red, colour = galaxylist.true_light(rows, "desi", np.array([1e6 * 3.261563777]))
    assert red[0] == pytest.approx(18 - 25 - 2.5 * np.log10(1.5)) and colour[0] == 0


def test_the_limit_has_no_step():
    ly = np.linspace(1e7, 1.6e10, 20_000)  # a million light years apart
    assert np.abs(np.diff(galaxylist.faintest(ly))).max() < 0.05
    assert (np.diff(galaxylist.faintest(ly)) <= 0).all()


def test_quasars_take_the_exact_distance_where_there_is_one():
    rows = lists.empty(3)
    rows["id"], rows["ra"], rows["z"], rows["dz"] = [7, 8, 9], [10, 50, 90], 1.5, 0.1
    rows["mag"][:, 1] = [18, 18, 25]
    exact = lists.empty(1)
    exact["ra"], exact["z"], exact["dz"] = 10, 1.6, 0.001
    q = galaxylist.quasars(rows, {"desi": galaxylist.placed(exact, "desi", quasars=True)})
    assert q.id.tolist() == [7, 8]  # the third is too faint
    assert q.by.tolist() == [CODE["desi"], CODE["quaia"]] and q.list.tolist() == [CODE["quaia"]] * 2
    assert q.error[0] < 0.002 < 0.02 < q.error[1] and q.ly[0] > q.ly[1]


def quasar(z, red):
    return some([(0, 0)], [z], "quaia", red=red)


def test_a_quasar_takes_the_place_of_its_galaxy_and_keeps_its_number():
    g = some([(0, 0), (50, 0)], [0.158, 0.2], "pgc")
    g.id[:] = [41121, 7]
    q = quasar(0.158, -26.5)
    out, stay = galaxylist.settled(g, q, np.array([False]))
    assert out.tolist() == [True, False] and stay.all()
    assert q.id[0] == 41121 and q.list[0] == CODE["pgc"]


@pytest.mark.parametrize(("red", "blazar", "row"), [(-22, False, -1), (-26, True, -1), (-26, 0, 5)])
def test_a_galaxy_stays_where_it_is_the_brighter_or_has_a_name(red, blazar, row):
    g = some([(0, 0)], [0.158], "pgc")
    g.row[:] = row
    out, stay = galaxylist.settled(g, quasar(0.158, red), np.array([bool(blazar)]))
    assert not out.any() and not stay.any()


def test_a_quasar_far_behind_a_galaxy_is_no_part_of_it():
    g = some([(4 * SECOND, 0)], [0.03], "pgc")
    out, stay = galaxylist.settled(g, quasar(1.5, -27), np.array([False]))
    assert not out.any() and stay.all()


def test_the_list_of_all_quasars_is_read_without_guesses():
    text = (
        "ra |dec |broad_type |redshift |rmag \n 187.27791 |2.05239 |QRX |0.158 |12.8 \n"
        " 1.0 |2.0 |BR |0.2 |16 \n 1.0 |2.0 |B |null |16 \n 329.7|-30.2 |BR2X |0.116 |13 \n"
        " 262.08 |-14.27 |ARX |0.184 |14.04 \n Number of rows: 5"
    )
    rows, kind = lists.milliquas_rows(text)
    assert rows["z"] == pytest.approx([0.158, 0.116, 0.184]) and kind.tolist() == ["Q", "B", "A"]
    with pytest.raises(OSError, match="did not answer"):
        lists.milliquas_rows("<VOTABLE>Unsupported format</VOTABLE>")


def test_a_galaxy_with_a_bright_core_is_a_quasar_only_where_it_shines_like_one():
    rows = lists.empty(3)
    rows["z"], rows["mag"][:, 1] = [0.184, 0.02, 0.02], [14.04, 14, 14]  # the first is PDS 456
    assert galaxylist.outshining(rows, np.array(["A", "A", "Q"])).tolist() == [True, False, True]


def test_the_false_galaxy_on_a_quasar_is_left_out(monkeypatch):
    row = {"RAJ2000": "15 12 50.5", "DEJ2000": "-09 06 00", "bJmag": "16", "rFmag": "15",
           "cz": "2100", "e_cz": "45", "q_cz": "3", "AV": "0.3"}  # fmt: skip
    rows = [row | {"Target": "171337"}, row | {"Target": "171338"}]
    monkeypatch.setattr(lists, "table", lambda *_, **__: rows)
    assert lists.six_df(None)["id"].tolist() == [171338]


def test_of_several_lights_behind_a_lens_the_brightest_counts():
    rows = lists.empty(2)
    rows["ra"], rows["dec"] = [10, 20], [60, 0]
    star = {"ra": "10.0002", "dec": "60.0001"}
    found = [
        star | {"source_id": "4295806720", "phot_g_mean_mag": "17.5"},
        star | {"source_id": "6616660280724162688", "phot_g_mean_mag": "16.0"},
        star | {"source_id": "5", "phot_g_mean_mag": ""},
        {"ra": "20.0005", "dec": "0", "source_id": "6", "phot_g_mean_mag": "15"},  # 1.8" away
    ]
    out = lists.in_gaia(rows, lambda name, ask, about: found)
    assert out["id"].tolist() == [6616660280724162688, 0]
    assert out["mag"][0, 1] == pytest.approx(16.11, abs=0.001) and not rows["id"].any()


def test_numbers_made_from_names():
    assert lists.two_mass_number("00424433+4116074") == 4244334116074
    assert lists.two_mass_number("00473313-2517196") == 10**16 + 4733132517196
    assert lists.hizoa_number("J0647-00A") == 12_064_700
    assert lists.hizoa_number("J0631+01") == 1_063_101
    with pytest.raises(ValueError, match="not a 2MASS name"):
        lists.two_mass_number("Andromeda")


def test_sdss_numbers_keep_all_their_digits():
    head = "#Table1\nspecObjID,ra,dec,redshift,zErr,g,r,i,z\n"
    (r,) = lists.sdss_rows(head + "13835058055282163712,1,2,0.1,0.0001,18,17,-9999,16\n")
    assert int(r["id"]) == 13835058055282163712 and np.isnan(r["mag"][2]) and r["mag"][1] == 17
    with pytest.raises(OSError, match="did not answer"):
        lists.sdss_rows("<html>busy</html>")


def test_an_empty_answer_is_not_kept(monkeypatch):
    monkeypatch.setattr(lists.vizier, "query", lambda ask, get: ([], "url"))
    monkeypatch.setattr(lists.time, "sleep", lambda s: None)
    with pytest.raises(OSError, match="gave no rows"):
        lists.table(lambda name, ask, about: ask(), "x", "J/none", "A")
