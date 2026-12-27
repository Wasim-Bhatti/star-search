"""Where stars blew up in the galaxies of our list, and when.

Study tier: SUPPORTING

Approach and trade-offs:
    Most galaxies have no place in them that anybody has named, but in many somebody has seen a
    star blow up. Such a place has a date and a position, so it is worth a visit. The list is the
    Asiago Supernova Catalogue, which gives the galaxy of each by name.

    We match by that name and then check the place: it has to lie on the galaxy as wide as our map
    has it, with some room, since stars blow up in the outskirts too. A match by place alone would
    be wrong where a far galaxy shines through a near one. Names are compared by number (NGC, IC,
    UGC), so a galaxy that the catalogue calls by another list is missed. That leaves some out and
    puts none in the wrong galaxy.

    For one star in twelve the catalogue has only the galaxy's place, and says so with a "G". Most
    of those have a distance from the galaxy's middle, east or west and north or south, measured
    on a photograph. We add the two up. Where a star has both, the sum is within 5 seconds of arc
    of its noted place for half of 3,972 and within 12 for nine in ten. A star with neither is
    left out: the page calls each of these places real, and nobody wrote that one down.

    The catalogue ends in 2015. Later ones are on the page only where a person wrote them down
    (``galaxy-places.json``).
"""

from __future__ import annotations

import argparse
import json
import re
import urllib.parse
from pathlib import Path

import numpy as np

from starsearch.data.galaxylists import HEASARC
from starsearch.data.http import fetch
from starsearch.mapdata import space
from starsearch.mapdata.base_catalogue import galactic
from starsearch.mapdata.build import keeper
from starsearch.mapdata.spoken import number

HEAD = [
    "name", "unconfirmed_flag", "galaxy_name", "lii", "bii", "sn_type", "position_flag",
    "ra_offset", "ra_offset_dir", "dec_offset", "dec_offset_dir",
    "galaxy_ra_j2000", "galaxy_dec_j2000",
]  # fmt: skip
ASK = f"SELECT {', '.join(HEAD)} FROM asiagosn WHERE lii IS NOT NULL AND galaxy_name IS NOT NULL"
#: How far out a star may have blown up, in radii of the galaxy as our map has it.
ROOM = 1.3
#: Messier's galaxies by the number that the catalogue uses.
MESSIER = {
    31: 224, 32: 221, 33: 598, 49: 4472, 51: 5194, 58: 4579, 59: 4621, 60: 4649, 61: 4303,
    63: 5055, 64: 4826, 65: 3623, 66: 3627, 74: 628, 77: 1068, 81: 3031, 82: 3034, 83: 5236,
    84: 4374, 85: 4382, 86: 4406, 87: 4486, 88: 4501, 89: 4552, 90: 4569, 91: 4548, 94: 4736,
    95: 3351, 96: 3368, 98: 4192, 99: 4254, 100: 4321, 101: 5457, 102: 5866, 104: 4594,
    105: 3379, 106: 4258, 108: 3556, 109: 3992, 110: 205,
}  # fmt: skip
CLOUDS = {"LMC": "Large Magellanic Cloud", "SMC": "Small Magellanic Cloud"}


def plain(name: str) -> str:
    """One spelling for a galaxy's name: "NGC4526", "NGC 4526" and "Messier 49" by number."""
    name = CLOUDS.get(name.strip(), number("galaxies", name.strip()))
    if m := re.fullmatch(r"Messier (\d+)a?", name):
        name = f"NGC {MESSIER.get(int(m[1]), 0)}"
    m = re.fullmatch(r"(NGC|IC|UGC) *0*(\d+)([A-Z]?)", name)
    return f"{m[1]} {m[2]}{m[3]}" if m else name


def rows_of(text: str) -> list[list[str]]:
    lines = [[x.strip() for x in line.split("|")] for line in text.splitlines() if "|" in line]
    if not lines or lines[0] != HEAD:
        raise OSError(f"HEASARC did not answer the question: {text[:200]}")
    return lines[1:]


def degrees(text: str) -> float:
    """ "-69 45 22" as degrees. Hours come out as hours."""
    size = sum(float(x) / 60**i for i, x in enumerate(text.lstrip("+-").split()))
    return -size if text.startswith("-") else size


def placed(rows: list[list[str]]) -> list[list[str]]:
    """The first six fields of each star whose own place is known, that place among them."""
    out = []
    for *star, flag, east, east_way, north, north_way, ra, dec in rows:
        if flag == "G":
            sides = {"E": 1, "W": -1}.get(east_way), {"N": 1, "S": -1}.get(north_way)
            if None in sides or "null" in (east, north, ra, dec):
                continue
            lat = degrees(dec) + sides[1] * float(north) / 3600
            lon = 15 * degrees(ra) + sides[0] * float(east) / 3600 / np.cos(np.radians(lat))
            (star[3],), (star[4],) = (map(str, x) for x in galactic([lon], [lat]))
        out.append(star)
    return out


def way(l_deg, b_deg) -> np.ndarray:
    lon, lat = np.radians(np.asarray(l_deg, float)), np.radians(np.asarray(b_deg, float))
    return np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)], -1)


def sort(kind: str) -> int:
    """1 for a small, dead star that blew up (Ia), 2 for a heavy one that fell in on itself, and
    0 where the catalogue does not say, or only with a question mark."""
    if ":" in kind or "?" in kind:
        return 0
    return 1 if kind.startswith("Ia") else 2 if re.match(r"I(I|b|c)", kind) else 0


def by_galaxy(
    seen: list[list[str]], names: list[str], at: np.ndarray, half: np.ndarray
) -> dict[str, list[list]]:
    """For each of our galaxies its ``[year, name, l, b, sort]``, the latest first.

    ``at`` is the way to each galaxy, ``half`` half its width on the sky in radians."""
    known = {plain(n): i for i, n in reversed(list(enumerate(names)))}
    out: dict[str, list[list]] = {}
    for name, doubt, galaxy, lon, lat, kind in seen:
        i = known.get(plain(galaxy))
        year = re.fullmatch(r"SN (\d{4})[A-Za-z]+", name)
        if i is None or year is None or doubt not in ("", "null"):
            continue
        # why: the sine keeps its digits for small angles, where the cosine is 1 but for rounding.
        apart = np.linalg.norm(np.cross(at[i], way(float(lon), float(lat))))
        if apart < ROOM * half[i]:
            entry = [int(year[1]), name, round(float(lon), 5), round(float(lat), 5), sort(kind)]
            out.setdefault(names[i], []).append(entry)
    return {k: sorted(v, key=lambda e: (-e[0], e[1])) for k, v in sorted(out.items())}


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--data", type=Path, default=Path("web/public/data"))
    p.add_argument("--cache", type=Path, required=True)
    a = p.parse_args(argv)
    form = {"REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "text/plain", "MAXREC": 20_000}
    url = HEASARC + urllib.parse.urlencode(form | {"QUERY": ASK})
    text = keeper(a.cache)(
        "supernovae", lambda: fetch(url, timeout=120, retries=2)[1].decode("utf-8"), ASK
    )
    names = json.loads((a.data / "deep/names.json").read_text("utf-8"))["galaxies"]
    rows = np.fromfile(a.data / "space/galaxies.bin", "<u2").reshape(-1, 3)
    shapes = np.fromfile(a.data / "space/shapes.bin", np.int8).reshape(-1, 5)
    lon, lat, ly = space.decode(rows)
    at = way(lon, lat)
    half = np.arctan(100 * 10 ** (shapes[:, 3] / 20) / ly)
    found = by_galaxy(placed(rows_of(text)), names, at[: len(names)], half[: len(names)])
    out = {
        "format": "star-search-supernovae",
        "version": 1,
        "credit": "Asiago Supernova Catalogue (Barbon and others 1999, A&AS 139, 531), "
        "through NASA's HEASARC.",
        "galaxies": found,
    }
    text = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    (a.data / "space/supernovae.json").write_text(text + "\n", "utf-8")
    print(f"{sum(map(len, found.values()))} stars blew up in {len(found)} galaxies")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
