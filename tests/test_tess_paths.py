"""Checks the S3 key prefix built for a TESS light curve.

Study tier: PLUMBING
"""

import pytest

from starsearch.data.tess import light_curve_prefix


def test_prefix_matches_the_archive_example():
    assert light_curve_prefix(1, 25155310) == "tess/public/tid/s0001/0000/0000/2515/5310/"


def test_sector_is_padded_to_four_digits():
    assert light_curve_prefix(27, 1).startswith("tess/public/tid/s0027/")


def test_small_tic_id_is_padded_to_sixteen_digits():
    assert light_curve_prefix(1, 7) == "tess/public/tid/s0001/0000/0000/0000/0007/"


def test_largest_tic_id_fits():
    assert light_curve_prefix(1, 9999_9999_9999_9999).endswith("/9999/9999/9999/9999/")


@pytest.mark.parametrize("sector", [0, -3])
def test_sector_must_be_positive(sector):
    with pytest.raises(ValueError):
        light_curve_prefix(sector, 25155310)


@pytest.mark.parametrize("tic_id", [0, -1, 10**16])
def test_tic_id_must_be_in_range(tic_id):
    with pytest.raises(ValueError):
        light_curve_prefix(1, tic_id)
