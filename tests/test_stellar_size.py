"""Radius and luminosity worked out from brightness and temperature, checked by hand.

Study tier: PLUMBING
"""

from pathlib import Path

import pytest

from starsearch.mapdata import stellar_size as s

TABLE = s.parse_dwarf_table((Path(__file__).parent / "data/mamajek_extract.txt").read_text())


def test_the_sun_comes_out_as_one_sun():
    radius, lum = s.derived(4.83, 5772.0, TABLE)
    assert lum == pytest.approx(1.0, abs=0.03)
    assert radius == pytest.approx(1.0, abs=0.02)


def test_arcturus_is_a_giant_of_about_25_suns():
    # Absolute V -0.31, 4,286 K (Ramirez & Allende Prieto 2011: 25.4 solar radii, 170 L).
    radius, lum = s.derived(-0.31, 4286.0, TABLE)
    assert 20 < radius < 32
    assert 120 < lum < 230


def test_outside_the_table_there_is_no_value():
    assert s.derived(4.8, 60_000.0, TABLE) is None
    assert s.interpolate(TABLE, "bp_rp", "teff", 9.0) is None


def test_colour_gives_a_red_dwarf_its_temperature():
    # Proxima Centauri: BP-RP 3.80 is between M5V (3.35, 3,060 K) and the next row of the extract.
    assert 2350 < s.interpolate(TABLE, "bp_rp", "teff", 3.80) < 3060


def test_white_dwarfs_are_told_apart():
    assert s.is_white_dwarf(11.2, -0.03)  # Sirius B
    assert not s.is_white_dwarf(4.67, 0.82)  # the Sun
    assert not s.is_white_dwarf(13.4, 3.80)  # Proxima Centauri
