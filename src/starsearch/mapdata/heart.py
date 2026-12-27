"""The stars that go round the black hole in the middle of the Milky Way.

Study tier: SUPPORTING

Approach and trade-offs:
    Two teams have watched these stars since the 1990s, and their orbits weighed the black hole.
    This writes the orbits that Gillessen and others (2017) found to one small file for the 3D view.

    The paper gives the length of an orbit as an angle on the sky. It becomes a length with the
    distance of the black hole, for which our map has one number (`HOLE_LY`), so that the stars
    stand round the place where the map has the hole. The angles of an orbit become two directions
    in space, by the same sum as for the stars beside Gaia's black holes (`measured.orbit_axes`).

    One of the 40 stars, S111, only passes by and never comes back. It has no period and is left
    out. The orbits of the slow stars are known badly, since they were seen for a small part of one
    turn: `off` is the error of the period as a share of it, and the view draws those fainter.

Command line::

    python -m starsearch.mapdata.heart --out web/public/data/space/heart.json --cache DIR
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from starsearch.data import vizier
from starsearch.mapdata.build import keeper
from starsearch.mapdata.deep import LY_PER_PC
from starsearch.mapdata.measured import orbit_axes

#: How far the middle of the Milky Way is on our map (`sunToCentre` in the page's gl/backdrop.ts).
HOLE_LY = 26_996
#: Sagittarius A*, as in Reid & Brunthaler 2004, ApJ 616, 872: right ascension and declination.
HOLE_AT = (266.41684, -29.00781)
SOURCE = "J/ApJ/837/30/table3"
CREDIT = (
    "Orbits of the stars round the black hole in the Milky Way: Gillessen and others 2017, "
    "ApJ 837, 30 (VizieR J/ApJ/837/30)."
)


def days_since_2000(year: float) -> float:
    """From a year with a fraction, as astronomers count them (Julian years from noon on
    1 January 2000)."""
    return (year - 2000.0) * 365.25


def round_the_hole(rows) -> list[dict]:
    """The stars with a closed orbit, the quickest first."""
    out = []
    for r in rows:
        if not r["Per"].strip() or float(r["e"]) >= 1:
            continue
        years = float(r["Per"])
        axes = orbit_axes(*HOLE_AT, float(r["i"]), float(r["w"]), float(r["Omega"]))
        out.append(
            {
                "name": r["Star"].strip(),
                # An angle in seconds of arc times a distance in parsecs is a length in au.
                "au": round(float(r["a"]) * HOLE_LY / LY_PER_PC, 1),
                "squash": round(float(r["e"]), 4),
                "days": round(years * 365.25, 1),
                "nearest": round(days_since_2000(float(r["Tp"])), 1),
                "axes": [[round(float(x), 5) for x in a] for a in axes],
                "off": round(float(r["e_Per"]) / years, 4),
                "mag": float(r["Kmag"]),
                "young": {"e": True, "l": False}.get(r["SpT"].strip()),
            }
        )
    return sorted(out, key=lambda s: s["days"])


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--cache", type=Path, required=True, help="where downloads are kept")
    args = parser.parse_args(argv)
    ask = {"-source": SOURCE, "-out": "**", "-out.max": "unlimited"}
    rows = keeper(args.cache)("heart_orbits", lambda: vizier.query(ask), ask)[0]
    stars = round_the_hole(rows)
    print("stars", len(stars), "of", len(rows))
    out = {"format": "star-search-heart", "version": 1, "credit": CREDIT, "stars": stars}
    args.out.write_text(json.dumps(out, separators=(",", ":")) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
