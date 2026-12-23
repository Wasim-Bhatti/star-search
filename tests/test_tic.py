"""Tests for the TIC lookup, using a saved MAST response (no network).

Study tier: PLUMBING

tests/data/mast_tic_sample.json is MAST's real answer on 2026-12-14 to a request for
TIC 25155310 (WASP-126), TIC 261136679 (pi Mensae) and 999999999999 (not in the TIC).
"""

import json
import urllib.parse
from pathlib import Path

import pytest

from starsearch.data import tic

SAMPLE = Path(__file__).parent / "data" / "mast_tic_sample.json"


def test_parse_saved_response():
    stars = tic.parse_response(SAMPLE.read_bytes())
    assert [s.tic_id for s in stars] == [25155310, 261136679]
    wasp = stars[0]
    assert wasp.version == "20190415"
    assert wasp.gaia_dr2 == 4666498154837086208
    assert wasp.hip is None
    assert wasp.teff == pytest.approx(5675.54)
    assert wasp.dist_pc == pytest.approx(216.526)
    assert wasp.dist_flag == "bj2018"
    assert stars[1].hip == 26394


def test_lookup_batches_and_sorts_without_network(monkeypatch):
    monkeypatch.setattr(tic, "BATCH", 2)
    monkeypatch.setattr(tic, "PAUSE_S", 0)
    sent = []

    def fake_post(url, body):
        request = json.loads(urllib.parse.parse_qs(body.decode())["request"][0])
        sent.append(request["params"]["filters"][0]["values"])
        return SAMPLE.read_bytes()

    stars = tic.lookup([261136679, 25155310, 999999999999, 25155310], post=fake_post)
    assert sent == [["25155310", "261136679"], ["999999999999"]]
    assert url_ok(tic.MAST_INVOKE)
    assert len(stars) == 4  # the fake returns the same two stars for each batch


def url_ok(url):
    return url.startswith("https://mast.stsci.edu/")


@pytest.mark.parametrize("bad", [0, -5, 10**16, "25155310", 2.5, True])
def test_lookup_rejects_bad_ids_before_any_request(bad):
    def fail(url, body):
        raise AssertionError("no request should be sent")

    with pytest.raises(ValueError):
        tic.lookup([bad], post=fail)


def test_error_status_is_raised():
    with pytest.raises(ValueError, match="ERROR"):
        tic.parse_response(b'{"status": "ERROR", "msg": "bad request", "data": []}')


@pytest.mark.network
def test_live_lookup():
    [star] = tic.lookup([25155310])
    assert star.gaia_dr2 == 4666498154837086208


def test_a_sector_that_cannot_exist_is_dropped():
    from starsearch.data import tess_coverage

    row = {"target_name": "7", "provenance_name": "SPOC", "t_exptime": 120}
    body = {"status": "COMPLETE", "data": [row | {"sequence_number": n} for n in (44, 1751)]}
    assert tess_coverage.parse_response(json.dumps(body).encode()) == {7: [44]}
