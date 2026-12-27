"""Galaxies with a measured distance that the big distance list does not have.

Study tier: SUPPORTING

Approach and trade-offs:
    Cosmicflows-4, as VizieR serves it, has no row for some of the best known galaxies: Messier
    81, Messier 100, NGC 891. Of the galaxies wider than three minutes of arc a quarter was
    missing on our map. HECATE (Kovlakas et al. 2021) gathers every measured distance that
    NASA's extragalactic database knows, so it fills the gap.

    HECATE gives most of its 204,733 galaxies a distance guessed from their speed. Those stay
    out: the named layer promises a distance measured without it. That leaves about 5,300.
    Where both lists have a galaxy they differ by 7% as a rule and by over 30% for one in ten,
    so this is good for finding a place on the map and no better than that. Where a survey of
    near galaxies has picked the best distance by hand, that one is taken (``PICKED``).

    One galaxy, one row. It is ours already if its number in HyperLEDA is, or if it stands
    within half a minute of arc of one of ours: lists disagree on numbers for close pairs.

    A link to a galaxy is its row, so nothing here moves a row. New ones go to the end, after
    those of ``neighbours.py``, in the order of their numbers. Run again, this cuts off what it
    added and writes the same files. Afterwards ``galaxyfaces`` and ``galaxytiles``
    have to run.

    HECATE also knows which galaxies are Messier's, and a few other names in use. Ours that went
    by another number ("NGC 5457") get that name, because it is the one people look for.

Command line::

    python -m starsearch.mapdata.moregalaxies --data web/public/data --cache DIR
"""

from __future__ import annotations

import argparse
import json
import re
from collections.abc import Callable
from pathlib import Path

import numpy as np
from astropy import units as u
from astropy.coordinates import SkyCoord

from starsearch.data import galaxylists
from starsearch.mapdata import deep, galaxyshapes, space
from starsearch.mapdata.build import keeper
from starsearch.mapdata.galaxyfaces import FACE
from starsearch.mapdata.neighbours import MOST_OFF, listed_name
from starsearch.mapdata.spoken import number as catalogued
from starsearch.mapdata.spoken import spoken as say

SOURCE = "HECATE (Kovlakas and others 2021); 23 distances from Anand and others 2021"
CREDIT = (
    "Galaxies missing there: Kovlakas et al. 2021, HECATE, MNRAS 506, 1896; "
    "Anand et al. 2021, MNRAS 501, 3621."
)
COLUMNS = "PGC,HyperLEDA,NED,RAJ2000,DEJ2000,HRV,Ndist,D,e_D"
#: Nearer than this ``neighbours.py`` has every galaxy, at a better place: a dwarf round our own is
#: so wide and thin that lists disagree on where its middle is (million parsecs).
NEAREST = 1.0
#: Names that people use where the catalogues have a number.
SPOKEN = re.compile(r"(Circinus Galaxy|Dwingeloo|Holmberg|Maffei)( [0-9IVX]+)?")
#: Closer than this on the sky it is one galaxy, whatever the numbers say (minutes of arc).
SAME_PLACE_ARCMIN = 0.5


#: {PGC number: (million parsecs, error)} for galaxies whose best distance was picked by hand for
#: the PHANGS survey: Anand and others 2021, MNRAS 501, 3621, table A2. HECATE's mean of old
#: measurements has Messier 90 at 9.9 and NGC 5134 at 7.6. Theirs that rest on a model of how
#: galaxies stream (their method "NAM") are not here, since that model starts from the speed.
PICKED = {
    9031: (9.97, 0.45),  # NGC 891
    12709: (18.34, 1.83),  # NGC 1326
    13586: (18.63, 1.86),  # NGC 1433
    14897: (17.69, 2.0),  # NGC 1566
    23303: (23.44, 3.52),  # NGC 2566
    27978: (14.06, 2.81),  # NGC 2997
    28298: (20.23, 4.05),  # NGC 3059
    28630: (3.69, 0.21),  # NGC 3031
    33390: (23.55, 4.0),  # NGC 3507
    34298: (11.3, 1.1),  # NGC 3596
    34554: (7.06, 0.28),  # NGC 3621
    39578: (13.1, 2.8),  # NGC 4254
    39907: (15.76, 2.36),  # NGC 4293
    40001: (16.99, 3.04),  # NGC 4303
    40153: (15.21, 0.49),  # NGC 4321
    41101: (15.1, 2.3),  # NGC 4457
    41823: (16.25, 1.13),  # NGC 4536
    42089: (15.76, 2.36),  # NGC 4569
    42637: (7.34, 0.27),  # NGC 4631
    45165: (15.0, 5.0),  # NGC 4941
    45279: (3.47, 0.12),  # NGC 4945
    46938: (19.92, 2.67),  # NGC 5134
    50779: (4.2, 0.77),  # ESO 097-013
}


def hecate(keep: Callable) -> list[dict[str, str]]:
    """Its galaxies with at least one distance measured without their speed."""
    return galaxylists.table(
        keep, "hecate_measured", "J/MNRAS/506/1896/hecate", COLUMNS, Ndist=">0"
    )


def spoken(row: dict[str, str]) -> str:
    """The name that people use for it, or nothing."""
    name = row["NED"].strip()
    if hit := re.fullmatch(r"MESSIER 0*(\d+)", name):
        return f"Messier {hit[1]}"
    return name if SPOKEN.fullmatch(name) else ""


def called(row: dict[str, str]) -> str:
    """'Messier 81' or 'Maffei 1' where it has such a name, else its best known number, else its
    PGC number."""
    if name := spoken(row):
        return name
    return listed_name(re.sub(r"^ESO0*(\d+)-0*(\d+)$", r"ESO\1-\2", row["HyperLEDA"].strip())) or (
        f"PGC {row['PGC']}"
    )


def light_years(row: dict[str, str]) -> float:
    dm = 5 * np.log10(float(row["D"])) + 25
    return deep.modulus_to_ly(dm, deep._f(row["HRV"]) or 0.0)


def newcomers(rows: list[dict], numbers: set[int], lon, lat) -> list[dict]:
    """Those with a good measured distance that are none of ours, by number and by place.
    ``lon`` and ``lat``: where ours stand, in galactic degrees."""
    rows = [
        {**r, "D": str(at[0]), "e_D": str(at[1])} if (at := PICKED.get(int(r["PGC"]))) else r
        for r in rows
    ]
    good = [
        r for r in rows
        if int(r["Ndist"] or 0) > 0 and r["D"] and r["e_D"]
        and float(r["D"]) > NEAREST
        and float(r["e_D"]) <= MOST_OFF * float(r["D"]) and int(r["PGC"]) not in numbers
    ]  # fmt: skip
    if not good:
        return []
    at = SkyCoord([float(r["RAJ2000"]) for r in good] * u.deg,
                  [float(r["DEJ2000"]) for r in good] * u.deg).galactic  # fmt: skip
    ours = SkyCoord(lon * u.deg, lat * u.deg, frame="galactic")
    apart = at.match_to_catalog_sky(ours)[1].arcmin
    out = [
        {**r, "l": g, "b": b, "ly": light_years(r)}
        for r, g, b, gap in zip(good, at.l.deg, at.b.deg, apart, strict=True)
        if gap > SAME_PLACE_ARCMIN
    ]
    return sorted(out, key=lambda r: int(r["PGC"]))


def names(have: list[str], numbers: list[int], new: list[dict], rows: list[dict]) -> list[str]:
    """The names of all rows. Ours that went by a number get their spoken name; no name is given
    twice."""
    known = {int(r["PGC"]): n for r in rows if (n := spoken(r))}
    used = set(have)
    out = list(have)
    for i, pgc in enumerate(numbers):
        name = known.get(pgc)
        if name and name not in used and re.match(r"(NGC|IC|UGC|UGCA|ESO|PGC) ", out[i]):
            out[i] = name
            used.add(name)
    for r in new:
        name = called(r)
        out.append(f"PGC {r['PGC']}" if name in used else name)
        used.add(name)
    return out


def _counted(folder: Path, file: str, first: int, count: int, step: int, spaces: dict) -> None:
    path = folder / file
    index = json.loads(path.read_text("utf-8"))
    layer = next(e for e in index["layers"] if e["id"] == "galaxies")
    added = [layer["added"][0], {"from": first, "source": SOURCE}]
    layer.update(count=count, bytes=step * count, added=added)
    if CREDIT not in index["credits"]:
        index["credits"].append(CREDIT)
    path.write_text(json.dumps(index, ensure_ascii=False, **spaces) + "\n", "utf-8")


def before(data: Path) -> int:
    """How many galaxies there were before this step."""
    layers = json.loads((data / "deep/deep.json").read_text("utf-8"))["layers"]
    layer = next(e for e in layers if e["id"] == "galaxies")
    # The first list added is that of ``neighbours.py``, the second is ours.
    return layer["added"][1]["from"] if len(layer["added"]) > 1 else layer["count"]


def chosen(data: Path, rows: list[dict], numbers: list[int]) -> list[dict]:
    """What this step adds to the galaxies in ``data``, whether it has run already or not."""
    solid = np.fromfile(data / "space/galaxies.bin", "<u2").reshape(-1, 3)[: before(data)]
    lon, lat, _ = space.decode(solid)
    return newcomers(rows, set(numbers), lon, lat)


def write(data: Path, rows: list[dict], numbers: list[int], leda: list[dict]) -> list[dict]:
    """``numbers``: the PGC numbers of our first rows, as Cosmicflows-4 has them."""
    new = chosen(data, rows, numbers)
    first = before(data)

    def read(name: str, kind: str, wide: int) -> np.ndarray:
        return np.fromfile(data / name, kind).reshape(-1, wide)[:first]

    l, b, ly = (np.array([r[k] for r in new]) for k in ("l", "b", "ly"))  # noqa: E741
    flat = np.vstack([read("deep/galaxies.bin", "<u2", 2), deep.encode(l, ly)])
    solid = np.vstack([read("space/galaxies.bin", "<u2", 3), space.encode(l, b, ly)])
    shape = space.shapes(new, ly, leda, [])
    # HyperLEDA has NGC 196 at 16 minutes of arc, which is 1.3 and would be a giant here.
    shape[100 * 10 ** (shape[:, 3] / 20) > galaxyshapes.WIDEST_LY] = 0
    shapes = np.vstack([read("space/shapes.bin", "i1", 5), shape])
    path = data / "deep/names.json"
    listed = json.loads(path.read_text("utf-8"))
    had = [catalogued("galaxies", n) for n in listed["galaxies"][:first]]
    listed["galaxies"] = [say("galaxies", n) for n in names(had, numbers, new, rows)]

    flat.astype("<u2").tofile(data / "deep/galaxies.bin")
    solid.astype("<u2").tofile(data / "space/galaxies.bin")
    shapes.astype(np.int8).tofile(data / "space/shapes.bin")
    # why: a face belongs to a row. Those of our rows would be on other galaxies now.
    faces = data / "space/faces.bin"
    if faces.exists():
        np.fromfile(faces, FACE)[:first].tofile(faces)
    path.write_text(json.dumps(listed, separators=(",", ":"), ensure_ascii=False), "utf-8")
    _counted(data / "deep", "deep.json", first, len(solid), 4, {"indent": 1})
    _counted(data / "space", "space.json", first, len(solid), 6, {"separators": (",", ":")})
    return new


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--data", type=Path, default=Path("web/public/data"))
    p.add_argument("--cache", type=Path, required=True)
    a = p.parse_args(argv)
    keep = keeper(a.cache)
    cf4 = galaxylists.table(keep, "cf4", "J/ApJ/944/94/table2", deep.CF4_COLUMNS)
    numbers = [int(r["PGC"]) for r in deep.placed(cf4)]
    new = write(a.data, hecate(keep), numbers, galaxyshapes.hyperleda(keep))
    print(f"{len(new):,} galaxies added")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
