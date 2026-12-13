"""Tests for reading a TESS light curve, using a small saved sample (no network).

Study tier: PLUMBING

The sample, tests/data/tic25155310_s0001_sample_lc.fits, is rows 10190 to 10489 of the
real SPOC 2-minute light curve of TIC 25155310 (WASP-126) in sector 1, cut from
s3://stpubdata/tess/public/tid/s0001/0000/0000/2515/5310/
tess2018206045859-s0001-0000000025155310-0120-s_lc.fits on 2026-12-13. It keeps every
column and both headers. Of its 300 rows, 150 are good, 150 carry a non-zero quality
flag and 149 of those also have no time.
"""

import io
from pathlib import Path

import numpy as np
import pytest

from starsearch.data.tess import (
    LightCurve,
    find_light_curve_key,
    load_light_curve,
    read_light_curve,
    select_good_points,
)

SAMPLE = Path(__file__).parent / "data" / "tic25155310_s0001_sample_lc.fits"
KEY = (
    "tess/public/tid/s0001/0000/0000/2515/5310/"
    "tess2018206045859-s0001-0000000025155310-0120-s_lc.fits"
)


class FakeS3:
    """Stands in for a boto3 S3 client: one listing, one object.

    Argument names match boto3's (Bucket, Prefix, Key).
    """

    def __init__(self, keys, body=b""):
        self.keys = keys
        self.body = body
        self.calls = []

    def list_objects_v2(self, Bucket, Prefix):
        self.calls.append(("list", Bucket, Prefix))
        return {"Contents": [{"Key": k} for k in self.keys if k.startswith(Prefix)]}

    def get_object(self, Bucket, Key):
        self.calls.append(("get", Bucket, Key))
        return {"ContentLength": len(self.body), "Body": io.BytesIO(self.body)}


def test_sample_is_small():
    assert SAMPLE.stat().st_size < 1_000_000


def test_select_good_points_drops_flags_and_missing_values():
    time = np.array([1.0, 2.0, np.nan, 4.0, 5.0, 6.0])
    flux = np.array([10.0, 20.0, 30.0, np.nan, 50.0, np.inf])
    quality = np.array([0, 4, 0, 0, 0, 0])
    t, f = select_good_points(time, flux, quality)
    assert t.tolist() == [1.0, 5.0]
    assert f.tolist() == [10.0, 50.0]


def test_select_good_points_rejects_mismatched_lengths():
    with pytest.raises(ValueError):
        select_good_points(np.zeros(3), np.zeros(2), np.zeros(3))


def test_read_sample_keeps_only_good_points():
    lc = read_light_curve(SAMPLE.read_bytes(), sector=1, tic_id=25155310)
    assert isinstance(lc, LightCurve)
    assert len(lc.time) == len(lc.flux) == 150
    assert lc.time.dtype == np.float64 and lc.flux.dtype == np.float64
    assert np.all(np.isfinite(lc.time)) and np.all(np.isfinite(lc.flux))
    assert np.all(np.diff(lc.time) > 0)
    assert 1339.6 < lc.time[0] < lc.time[-1] < 1339.9


def test_read_refuses_a_file_for_another_star():
    with pytest.raises(ValueError, match="TIC 25155310"):
        read_light_curve(SAMPLE.read_bytes(), sector=1, tic_id=12345)


def test_read_refuses_a_file_for_another_sector():
    with pytest.raises(ValueError):
        read_light_curve(SAMPLE.read_bytes(), sector=2, tic_id=25155310)


def test_read_refuses_bytes_that_are_not_fits():
    with pytest.raises(ValueError):
        read_light_curve(b"not a fits file", sector=1, tic_id=25155310)


def test_find_key_picks_the_light_curve_file():
    others = [KEY.replace("_lc.fits", "_tp.fits"), KEY.replace("-s_lc.fits", "_dvt.fits")]
    client = FakeS3(others + [KEY])
    assert find_light_curve_key(client, 1, 25155310) == KEY
    assert client.calls == [("list", "stpubdata", "tess/public/tid/s0001/0000/0000/2515/5310/")]


def test_find_key_raises_lookup_error_when_missing():
    with pytest.raises(LookupError):
        find_light_curve_key(FakeS3([KEY.replace("_lc.fits", "_tp.fits")]), 1, 25155310)


def test_load_light_curve_end_to_end_with_a_fake_client():
    client = FakeS3([KEY], body=SAMPLE.read_bytes())
    lc = load_light_curve(1, 25155310, client=client)
    assert len(lc.time) == 150
    assert client.calls[-1] == ("get", "stpubdata", KEY)


@pytest.mark.parametrize("sector,tic_id", [(0, 1), (1, 0), (10_000, 1), (1, 10**16)])
def test_load_rejects_bad_ids_before_any_request(sector, tic_id):
    client = FakeS3([KEY])
    with pytest.raises(ValueError):
        load_light_curve(sector, tic_id, client=client)
    assert client.calls == []


def test_load_rejects_non_integer_ids():
    with pytest.raises(TypeError):
        load_light_curve("1", 25155310, client=FakeS3([KEY]))


@pytest.mark.network
def test_load_real_light_curve_from_the_public_bucket():
    lc = load_light_curve(1, 25155310)
    assert len(lc.time) == 18278
