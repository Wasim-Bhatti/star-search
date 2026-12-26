"""The guide: numbers find the right article, and words are kept as they stand.

Study tier: SUPPORTING

Approach and trade-offs:
    The rules are tried on a few rows written here, so no test asks anybody. The shipped files are
    then held to a handful of things that anyone can look up, because a match by number fails
    quietly: every entry looks right, and stands on the wrong star.
"""

import json
import re
from pathlib import Path

import pytest

from starsearch.mapdata import guide

GUIDE = Path(__file__).parent.parent / "web/public/data/guide"
ENTRIES: dict[str, dict] = {}
for i in range(guide.SHARDS):
    ENTRIES |= json.loads((GUIDE / f"articles/{i}.json").read_text("utf-8"))["entries"]
NAMES = json.loads((GUIDE / "names.json").read_text("utf-8"))["names"]


@pytest.mark.parametrize(
    ("text", "kept"),
    [
        ("One thing. Two things.\nA new part.", "One thing. Two things."),
        # The mark for a sound clip leaves empty brackets or a lone semicolon behind.
        ("Vega () is a star.", "Vega is a star."),
        ("Vega (; Latin: x) is a star.", "Vega (Latin: x) is a star."),
        # A full stop after one letter or a short form ends nothing.
        ("Found by E. E. Barnard. It is fast.", "Found by E. E. Barnard. It is fast."),
        ("It has rings.[1] It is big.", "It has rings. It is big."),
        # Breaks off in the middle.
        ("It is a star. It has these names:", "It is a star."),
        ("", ""),
    ],
)
def test_keeps_whole_sentences_as_they_stand(text, kept):
    assert guide.first_sentences(text) == kept


def test_a_quotation_ends_where_a_sentence_ends_or_says_that_it_was_cut():
    assert guide.first_sentences("Short one. Then " + "word " * 40, 60) == "Short one."
    late = "Found by E. E. Barnard, " + "a word " * 9
    assert guide.first_sentences(late, 30) == "Found by E. E. Barnard, a…"
    cut = guide.first_sentences("word " * 40 + "end.", 60)
    assert len(cut) <= 60
    assert cut.endswith("word…")


OPENNGC = """Name;Type;B-Mag;V-Mag;M;Identifiers;Common names
NGC0224;G;4.29;3.44;031;PGC 002557,UGC 00454;Andromeda Galaxy
NGC5194;G;9.26;;051;PGC 047404;Whirlpool Galaxy
IC0011;Dup;;;;;
NGC1300;G;11.11;10.42;;PGC 012412;
NGC6205;GCl;;5.8;013;;Hercules Globular Cluster
NGC6611;Neb;;6.0;016;;Eagle Nebula
NGC6720;PN;9.7;8.8;057;;Ring Nebula
"""


def test_reads_the_new_general_catalogue():
    ngc = guide.openngc(OPENNGC)
    assert ngc["Messier 31"] is ngc["NGC 224"] is ngc["PGC 2557"]
    assert ngc["NGC 224"]["mag"] == 3.4
    assert ngc["NGC 5194"]["mag"] == 9.3  # only blue light was measured
    assert ngc["NGC 6205"]["pgc"] is None
    assert "IC 11" not in ngc  # a second number for something that has one


def row(code: str, title: str, known: int = 5, **more: str) -> dict:
    return {"s": f"http://x/Q{known}", "t": title, "n": str(known), "code": code, **more}


OURS = {
    "stars": [(1, 91262, "Vega"), (2, 32349, "Sirius"), (3, 0, "Gliese 1")],
    "galaxies": ["NGC 1300", "PGC 2557", "PGC 9", "WLM", "Carina II"],
    "clusters": [],
    "globulars": ["Messier 13"],
    "nebulae": [
        ("Ring Nebula", "M 57, NGC 6720", "planetary"),
        ("Eagle Nebula", "M 16, NGC 6611", "hii"),
        ("NGC 2359", "", "hii"),
        ("Soul Nebula", "IC 1848", "hii"),
        ("SB 35", "", "planetary"),
    ],
    "planets": ["Kepler-10 b", "nobody b"],
    "pages": {"Sirius": "Sirius", "Io": "Io (moon)"},
}


def test_matches_by_number_and_planets_by_spelling():
    answers = {
        "hip": [row("HIP 91262", "Vega", 90), row("32349", "Sirius A", 9), row("0", "Nothing")],
        "ngc": [
            row("1300", "NGC 1300", 30, by="John Herschel", y="1835"),
            row("1300", "Some list", 2),
            row("6205", "Messier 13", 60),
            row("2359", "NGC 2359", 20, by="William Herschel", y="1785"),
            row("6720", "Ring Nebula", 50, y="1779"),
        ],
        "pgc": [row("2557", "Andromeda Galaxy", 120, by="A|B|C|D", y="964")],
        "planet": [row("Kepler-10 b--42", "Kepler-10b", 25, y="2011")],
    }
    found = guide.match(answers, guide.openngc(OPENNGC), OURS)
    assert found["star:1"]["title"] == "Vega"
    assert found["star:2"]["title"] == "Sirius"  # our own page for it, not its brighter half's
    assert found["galaxies:NGC 1300"]["by"] == "John Herschel"
    assert found["galaxies:NGC 1300"]["year"] == 1835
    assert found["galaxies:PGC 2557"]["title"] == "Andromeda Galaxy"
    assert "by" not in found["galaxies:PGC 2557"]  # four names are a team, not who found it
    assert "year" not in found["galaxies:PGC 2557"]
    assert found["globulars:Messier 13"]["also"] == ["Hercules Globular Cluster"]
    assert found["planet:Kepler-10 b"]["title"] == "Kepler-10b"
    assert found["name:Io"]["title"] == "Io (moon)"
    assert found["galaxies:WLM"]["title"] == "Wolf–Lundmark–Melotte"
    ring = {"title": "Ring Nebula", "item": "Q50", "known": 50, "year": 1779, "mag": 8.8}
    assert found["nebulae:Ring Nebula"] == {**ring, "name": "Ring Nebula"}
    # The number for M 16 is the light of its stars, and says nothing about seeing the gas.
    assert found["nebulae:Eagle Nebula"] == {
        "title": "Eagle Nebula", "known": 0, "name": "Eagle Nebula",
    }  # fmt: skip
    assert found["nebulae:NGC 2359"]["by"] == "William Herschel"
    assert found["nebulae:Soul Nebula"]["title"] == "Westerhout 5"
    assert "nebulae:SB 35" not in found
    assert not {"galaxies:Carina II", "galaxies:PGC 9", "planet:nobody b", "name:Sirius"} & set(
        found
    )


def test_follows_wikipedias_own_redirects_and_leaves_lists_out(tmp_path):
    answer = {
        "query": {
            "normalized": [{"from": "vega", "to": "Vega"}],
            "redirects": [{"from": "Alpha Lyrae", "to": "Vega"}],
            "pages": [
                {"title": "Vega", "extract": "Vega is the brightest star in Lyra.",
                 "revisions": [{"revid": 7}], "pageprops": {"wikibase_item": "Q3427"}},
                {"title": "Mercury", "extract": "Mercury most commonly refers to many things.",
                 "revisions": [{"revid": 8}], "pageprops": {"disambiguation": ""}},
                {"title": "Gone", "missing": True},
            ],
        }
    }  # fmt: skip
    asked = []

    def read(url):
        asked.append(url)
        return json.dumps(answer)

    titles = ["Alpha Lyrae", "vega", "Mercury", "Gone"]
    kept = tmp_path / "pages.json"
    got = guide.read_articles(titles, read, kept, lambda _: None)
    assert set(got) == {"Alpha Lyrae", "vega"}
    assert got["vega"] == {
        "title": "Vega", "revision": 7, "item": "Q3427",
        "says": "Vega is the brightest star in Lyra.",
    }  # fmt: skip
    # A second run asks only for what is new.
    guide.read_articles(titles, read, kept, lambda _: None)
    assert len(asked) == 1


def test_time_zones_have_the_place_of_their_city():
    tab = "# a comment\nGB\t+513030-0000731\tEurope/London\nPK\t+2452+06703\tAsia/Karachi\n"
    links = "L Europe/London Europe/Belfast\nL Europe/London GB\nL Nowhere/Known Else/Where\n"
    z = guide.zones(tab, links)
    assert z["Asia/Karachi"] == [24.9, 67.0]  # 67 degrees and 3 minutes
    assert z["Europe/Belfast"] == z["Europe/London"] == [51.5, -0.1]  # 7.5 minutes west
    assert set(z) == {"Asia/Karachi", "Europe/London", "Europe/Belfast"}


def test_an_entry_is_written_where_the_site_looks_for_it(tmp_path):
    found = {
        "star:1": {"title": "Vega", "known": 90, "name": "Vega"},
        "galaxies:NGC 5194": {"title": "Unread", "known": 60, "name": "NGC 5194", "mag": 9.3,
                              "also": ["Whirlpool Galaxy"]},
        "galaxies:NGC 529": {"title": "NGC 529", "item": "Q2", "known": 5, "name": "NGC 529"},
        "star:9": {"title": "Unread", "known": 3, "name": "HD 9"},
    }  # fmt: skip
    read = {"Vega": {"title": "Vega", "revision": 7, "item": "Q1", "says": "Vega is a star."}}
    # The article about this galaxy only leads on to a list, which is another subject.
    read["NGC 529"] = {"title": "List of NGC objects", "revision": 8, "item": "Q3", "says": "x"}
    assert guide.write(found, read, "2026-12-25", tmp_path) == (2, 1)
    at = tmp_path / "articles" / f"{guide.shard_of('star:1')}.json"
    assert json.loads(at.read_text("utf-8"))["entries"]["star:1"]["revision"] == 7
    names = json.loads((tmp_path / "names.json").read_text("utf-8"))["names"]
    assert names == [["star:1", 90], ["galaxies:NGC 5194", 60, "Whirlpool Galaxy"]]


# What ships.


@pytest.mark.parametrize(
    ("key", "title", "must_say"),
    [
        ("star:91262", "Vega", "Lyra"),
        ("star:32349", "Sirius", "Canis Major"),
        ("name:Whirlpool Galaxy", "Whirlpool Galaxy", "spiral"),
        ("globulars:NGC 6205", "Messier 13", "globular"),
        ("galaxies:Draco Dwarf", "Draco Dwarf", "Local Group"),
        ("galaxies:WLM", "Wolf–Lundmark–Melotte", "galaxy"),
        ("name:Jupiter", "Jupiter", "largest"),
        ("planet:TRAPPIST-1 e", "TRAPPIST-1e", "TRAPPIST-1"),
    ],
)
def test_famous_ones_have_their_own_article(key, title, must_say):
    assert ENTRIES[key]["title"] == title
    assert must_say in ENTRIES[key]["says"]


def test_every_quotation_can_be_checked_and_fits_a_card():
    quoted = [e for e in ENTRIES.values() if "says" in e]
    assert len(quoted) > 1500
    for e in quoted:
        assert e["revision"] > 0
        assert re.fullmatch(r"Q\d+", e["item"]) or e["item"] == ""
        assert not e["title"].startswith("List of")
        assert 30 <= len(e["says"]) <= guide.LONGEST
        assert not re.search(r"<[a-z/]|\[\d+\]|\(\s*[;,)]|\\displaystyle", e["says"]), e["says"]


def test_a_year_that_cannot_be_is_left_out():
    """Wikidata had 1964 for Andromeda, and nothing in the old lists was found after 1908."""
    answers = {
        "hip": [], "planet": [],
        "ngc": [row("1300", "NGC 1300", 40, by="John Herschel", y="1935")],
        "pgc": [row("2557", "Andromeda Galaxy", 120, y="1964")],
    }  # fmt: skip
    found = guide.match(answers, guide.openngc(OPENNGC), OURS)
    assert "year" not in found["galaxies:NGC 1300"]
    assert found["galaxies:NGC 1300"]["by"] == "John Herschel"
    late = {**OURS, "galaxies": ["Messier 31"]}
    andromeda = guide.match(answers, guide.openngc(OPENNGC), late)["galaxies:Messier 31"]
    assert (andromeda["by"], andromeda["year"]) == ("Abd al-Rahman al-Sufi", 964)
    assert andromeda["found_source"].startswith("https://")
    assert ENTRIES["galaxies:Messier 31"]["year"] == 964


def test_dates_and_brightness_are_possible():
    assert all(1600 <= e["year"] <= 2026 for e in ENTRIES.values() if e.get("year", 964) != 964)
    assert [k for k, e in ENTRIES.items() if e.get("year") == 964] == ["galaxies:Messier 31"]
    for key, e in ENTRIES.items():
        if guide.LISTED.match(key.split(":")[1]) or guide.LISTED.match(e.get("title", "")):
            assert e.get("year", 0) <= guide.LISTS_END, key
    assert all(-2 < e["mag"] < 25 for e in ENTRIES.values() if "mag" in e)


def test_nicknames_lead_to_the_thing_they_name():
    by_name = {n: key for key, _, *also in NAMES for n in also}
    assert by_name["Sombrero Galaxy"] == "galaxies:Messier 104"
    assert by_name["Messier 3"] == "globulars:NGC 5272"
