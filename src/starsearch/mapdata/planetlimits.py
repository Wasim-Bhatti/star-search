"""Take out the weights of planets that nobody measured: "not heavier than" is not a weight.

Study tier: SUPPORTING

Approach and trade-offs:
    NASA's table of planets has one weight for each planet, and a flag beside it, `pl_bmasselim`,
    that is easy to miss: 1 says that the number is only an upper limit. For some 230 planets it is.
    Our cards gave it as the weight, so HD 7924 b, about 8 times as heavy as the Earth, "weighed"
    2,058 Earths: the most that Gaia would not have noticed.

    For each such planet this asks the archive's longer table, which has a row for every paper. The
    newest paper that measured the weight to better than half of itself is used, if it does not
    break the limit. If there is none, the planet has no weight, and the card says nothing about
    it. We could have written "at most", but 2,058 Earths tells nobody anything.

    The flag -1 is the other way round, "not lighter than", and is marked as such, like the
    weights from a star's wobble. A width that is only a limit is taken out as well, but for
    three worlds that we draw with their paper in hand (`MOST`): two that crumble to dust, whose
    width NASA's table gives as three to eight times too much, and one so near a pulsar that a
    wider one would be pulled apart. Their cards say "at most".

    Some weights break no limit and are still no measurement. Two planets that tug at each other
    say little when the tug is hardly seen: 2.4 Earths wide and 750 Earths heavy, as the table has
    Kepler-203 c, nothing can be. What would be 2.5 times as heavy as a ball of pure iron of its
    width loses its weight. The margin is ours and wide, since both numbers have errors.

    It mends the two files in place, after the two programs that make them, and a second run
    changes nothing. That is simpler than teaching both the same thing, and it can be run alone.

Command line, after ``build`` and ``nasaplanets``::

    python -m starsearch.mapdata.planetlimits --map web/public/data --cache DIR
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import urllib.parse
from collections.abc import Iterable, Mapping
from pathlib import Path

from starsearch.data.http import fetch
from starsearch.data.planets import TAP
from starsearch.mapdata.build import keeper
from starsearch.mapdata.nasaplanets import paper
from starsearch.mapdata.systems import number, rounded

LIMITS = "select pl_name,pl_bmasse,pl_bmasselim,pl_radelim from pscomppars where pl_bmasselim<>0 or pl_radelim<>0"  # noqa: E501
PAPERS = (
    "select pl_name,pl_bmasse,pl_bmasseerr1,pl_bmasseerr2,pl_bmasselim,pl_bmassprov,pl_refname,"
    "pl_pubdate from ps where pl_bmasse is not null and pl_name in "
    "(select pl_name from pscomppars where pl_bmasselim=1)"
)
#: A weight that may be off by more than this share of itself is no measurement to us.
WORST = 0.5
#: Three worlds whose width is known to be at most this, in Earths. The pulsar's planet: the
#: least that its pull reaches at the least weight, 28,000 km, "just 40% of that of Jupiter".
MOST = {
    "Kepler-1520 b": (0.72, "van Werkhoven et al. 2014, arXiv 1311.5688"),
    "K2-22 b": (0.71, "Schlawin et al. 2021, arXiv 2106.07648"),
    "PSR J1719-1438 b": (4.4, "Bailes et al. 2011, 2011Sci...333.1717B"),
}


def measured(limits: Iterable[Mapping], papers: Iterable[Mapping]) -> dict[str, dict]:
    """{planet whose weight is an upper limit: that limit, and its best measured weight or None}."""
    most = {r["pl_name"]: float(r["pl_bmasse"]) for r in limits if r["pl_bmasselim"] == "1"}
    out = {name: {"limit": limit, "weight": None} for name, limit in most.items()}
    newest: dict[str, str] = {}
    for r in papers:
        name, weight = r["pl_name"], number(r["pl_bmasse"])
        off = max(abs(number(r[k]) or 0) for k in ("pl_bmasseerr1", "pl_bmasseerr2"))
        if name not in most or r["pl_bmasselim"] != "0" or not weight or not off:
            continue
        if off > WORST * weight or weight > most[name] or r["pl_pubdate"] < newest.get(name, ""):
            continue
        newest[name] = r["pl_pubdate"]
        out[name] = {
            "limit": most[name],
            "weight": rounded(weight, 3),
            "least": r["pl_bmassprov"] == "Msini",
            "paper": paper(r["pl_refname"]),
        }
    return out


def is_limit(weight: float | None, got: dict | None) -> bool:
    """Whether our file holds the limit itself. A weight from another list stays."""
    return None not in (weight, got) and abs(weight - got["limit"]) <= 0.006 * got["limit"]


def too_heavy(wide: float | None, weight: float | None) -> bool:
    """Whether a planet would be far heavier than a ball of iron of its width.

    A ball of iron as heavy as the Earth is 0.79 Earths wide (Fortney and others 2007, ApJ 659,
    1661, equation 8). Heavier ones we let grow as worlds of rock do, by the power 1/3.7 (Zeng
    and others 2019, PNAS 116, 9723).
    """
    return None not in (wide, weight) and weight > 2.5 * (wide / 0.79) ** 3.7


def cite(file: dict, planet: dict, source: str) -> None:
    if source not in file["sources"]:
        file["sources"].append(source)
    n = file["sources"].index(source)
    planet["from"] = list(dict.fromkeys([*planet["from"], n]))


def mend_far(file: dict, found: Mapping[str, dict], least: set[str], narrow: set[str]):
    """Mend ``space/systems.json``. Returns how many weights went, came and were marked."""
    gone = new = 0
    for host in file["hosts"]:
        for p in host["planets"]:
            if p["name"] in narrow:
                p["radiusEarth"] = None
            if p["name"] in MOST:
                p["radiusEarth"], source = MOST[p["name"]]
                p["atMost"] = True
                cite(file, p, source)
            if p["name"] in least and p["massEarth"] is not None:
                p["atLeast"] = True
            got = found.get(p["name"])
            if is_limit(p["massEarth"], got):
                p.pop("atLeast", None)
                p["massEarth"] = got["weight"]
                gone, new = gone + (got["weight"] is None), new + (got["weight"] is not None)
                if got.get("least"):
                    p["atLeast"] = True
                if got.get("paper"):
                    cite(file, p, got["paper"])
            if "atMost" not in p and too_heavy(p["radiusEarth"], p["massEarth"]):
                p["massEarth"] = None
                p.pop("atLeast", None)
                gone += 1
    return gone, new


def mend_near(file: dict, found: Mapping[str, dict], least: set[str], narrow: set[str]):
    """Mend ``map/planets.json``, whose fields have other names."""
    gone = new = 0
    for p in (p for planets in file["stars"].values() for p in planets):
        if p["name"] in narrow:
            p["radius_earth"] = None
        if p["name"] in least and p["mass_earth"] is not None:
            p["mass_at_least"] = True
        got = found.get(p["name"])
        if p.get("mass_by_rule"):
            continue
        if is_limit(p["mass_earth"], got):
            p.pop("mass_at_least", None)
            p["mass_earth"] = got["weight"]
            gone, new = gone + (got["weight"] is None), new + (got["weight"] is not None)
            if got.get("least"):
                p["mass_at_least"] = True
        if not p.get("radius_by_rule") and too_heavy(p["radius_earth"], p["mass_earth"]):
            p["mass_earth"] = None
            p.pop("mass_at_least", None)
            gone += 1
    return gone, new


def ask(query: str) -> list[dict[str, str]]:
    url = TAP + "?" + urllib.parse.urlencode({"query": query, "format": "csv"})
    rows = list(csv.DictReader(io.StringIO(fetch(url, timeout=300, retries=2)[1].decode("utf-8"))))
    # why: a busy archive answers status 200 with an error page, which would mend nothing at all.
    if not rows or "pl_name" not in rows[0]:
        raise ValueError("the archive sent no table")
    return rows


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--map", type=Path, required=True, help="the site's data folder")
    parser.add_argument("--cache", type=Path, required=True, help="where downloads are kept")
    args = parser.parse_args(argv)
    keep = keeper(args.cache)
    limits = keep("planet_limits", lambda: ask(LIMITS), LIMITS)
    found = measured(limits, keep("planet_weights", lambda: ask(PAPERS), PAPERS))
    least = {r["pl_name"] for r in limits if r["pl_bmasselim"] == "-1"}
    narrow = {r["pl_name"] for r in limits if r["pl_radelim"] not in ("", "0")}
    for name, mend in (("space/systems.json", mend_far), ("map/planets.json", mend_near)):
        path = args.map / name
        old = path.read_text(encoding="utf-8")
        file = json.loads(old)
        gone, new = mend(file, found, least, narrow)
        text = json.dumps(file, separators=(",", ":"), ensure_ascii=False)
        path.write_text(text + ("\n" if old.endswith("\n") else ""), encoding="utf-8")
        print(f"{name}: {new} weights measured, {gone} taken out")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
