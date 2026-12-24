"""The margins in the code are the ones the comparison found, and the comparison itself works.

Study tier: PLUMBING
"""

import json
from pathlib import Path

import numpy as np
import pytest

from starsearch.mapdata import calibrate, distance, widths

FOUND = json.loads(
    (Path(__file__).parent.parent / "benchmarks" / "calibration.json").read_text(encoding="utf-8")
)


def test_the_extra_hipparcos_error_is_the_one_we_found():
    hip = FOUND["hipparcos"]
    assert pytest.approx(hip["extra_mas"], abs=0.03) == distance.HIP_EXTRA_MAS
    for kind in ("ordinary", "disturbed"):
        assert 0.65 <= hip[kind]["within_1"] <= 0.75, kind
        assert hip[kind]["within_2"] >= 0.92, kind
    assert hip["ordinary"]["within_1_published"] < 0.60  # the reason we do this at all


def test_no_stated_margin_is_smaller_than_the_one_we_found():
    for source, bands in FOUND["radius"].items():
        for found, stated in zip(bands, widths.RADIUS_FACTOR[source], strict=True):
            if found and found["stars"] >= 15:
                assert stated >= found["p68"] - 0.02, (source, found)
    for source, found in FOUND["luminosity"].items():
        if found and found["stars"] >= 15:
            assert widths.LUM_FACTOR[source] >= found["p68"] - 0.02, (source, found)
    for source, found in FOUND["luminosity_cool"].items():
        if found and source != widths.FLAME:
            assert widths.LUM_FACTOR_COOL >= found["p68"] - 0.02, (source, found)


def test_the_method_finds_an_error_we_hid_ourselves():
    rng = np.random.default_rng(3)
    printed = rng.uniform(0.3, 1.5, 40_000)
    diff = rng.normal(0.0, np.hypot(printed, 0.8))
    assert calibrate.extra_error(diff, printed) == pytest.approx(0.8, abs=0.02)
    assert calibrate.extra_error(rng.normal(0.0, printed), printed) == pytest.approx(0, abs=0.1)
