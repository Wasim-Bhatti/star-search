"""Tests for the connectivity check: offline parsing, plus the live run (skipped).

Study tier: PLUMBING
"""

import pytest

from starsearch.data import connectivity


def test_parse_s3_keys():
    xml = (
        "<ListBucketResult><Contents><Key>a/b.fits</Key></Contents>"
        "<Contents><Key>a/c</Key></Contents></ListBucketResult>"
    )
    assert connectivity.parse_s3_keys(xml) == ["a/b.fits", "a/c"]


def test_parse_hips_properties_ignores_comments():
    text = "# comment\nobs_title = DSS colored\n#obs_ack = x\nobs_copyright = STScI/NASA\n"
    props = connectivity.parse_hips_properties(text)
    assert props == {"obs_title": "DSS colored", "obs_copyright": "STScI/NASA"}


def test_get_refuses_plain_http():
    with pytest.raises(ValueError):
        connectivity._get("http://example.org/")


def test_a_failing_check_becomes_a_failed_line(monkeypatch):
    def boom():
        raise OSError("unreachable")

    monkeypatch.setattr(connectivity, "CHECKS", (boom,))
    monkeypatch.setattr(connectivity, "PAUSE_S", 0)
    [result] = connectivity.run_all()
    assert not result.ok and "unreachable" in result.detail


@pytest.mark.network
def test_every_first_set_source_answers():
    results = connectivity.run_all()
    failed = [f"{r.name}: {r.detail}" for r in results if not r.ok]
    assert not failed, failed
