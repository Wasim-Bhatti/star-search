"""How we ask other people's servers: politely, under the name we chose, and not for ever.

Study tier: PLUMBING
"""

import io
import urllib.error
from email.message import Message

import pytest

from starsearch.data import http


class Answer(io.BytesIO):
    status = 200


def busy(url: str, code: int, wait: str | None) -> urllib.error.HTTPError:
    headers = Message()
    if wait is not None:
        headers["Retry-After"] = wait
    return urllib.error.HTTPError(url, code, "busy", headers, None)


@pytest.fixture
def server(monkeypatch):
    """Answers with what the test lists, and writes down what it was asked and how long we slept."""
    log = {"answers": [], "agents": [], "slept": []}

    def urlopen(request, timeout):
        log["agents"].append(request.get_header("User-agent"))
        answer = log["answers"].pop(0)
        if isinstance(answer, Exception):
            raise answer
        return Answer(answer)

    monkeypatch.setattr(http.urllib.request, "urlopen", urlopen)
    monkeypatch.setattr(http.time, "sleep", log["slept"].append)
    return log


URL = "https://example.org/x"


def test_waits_as_long_as_the_server_asks_but_at_most_two_minutes(server):
    server["answers"] = [busy(URL, 429, "7"), busy(URL, 503, "9000"), b"here"]
    assert http.fetch(URL, retries=5) == (200, b"here")
    assert server["slept"] == [7, 120]


def test_falls_back_to_its_own_waits_when_the_server_names_none(server):
    server["answers"] = [busy(URL, 503, None), busy(URL, 503, "tomorrow"), b"here"]
    assert http.fetch(URL, retries=5, backoff_s=2) == (200, b"here")
    assert server["slept"] == [2, 4]


def test_gives_up_in_the_end_and_at_once_on_a_refusal(server):
    server["answers"] = [busy(URL, 429, "1")] * 3
    with pytest.raises(urllib.error.HTTPError):
        http.fetch(URL, retries=2)
    server["answers"] = [busy(URL, 403, "1")]
    with pytest.raises(urllib.error.HTTPError):
        http.fetch(URL)
    assert server["slept"] == [1, 1]


def test_calls_itself_what_it_is_told_to(server):
    server["answers"] = [b"", b""]
    http.fetch(URL)
    http.fetch(URL, agent="astronomy-data-build/1.0")
    assert server["agents"] == [http.USER_AGENT, "astronomy-data-build/1.0"]
