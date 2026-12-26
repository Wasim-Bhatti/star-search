"""The small galaxies near us that the big distance list leaves out, and names for the rest.

Study tier: SUPPORTING

Approach and trade-offs:
    Cosmicflows-4 (``deep.py``) lists 55,877 galaxies, but of the dozens of dwarfs that circle
    our own it has four. Two lists of near galaxies fill the gap: Drlica-Wagner et al. 2020 for
    those round the Milky Way, McConnachie 2012 for the rest of our group and its surroundings.
    Where both know a galaxy the newer one gives the place and the size.

    A link to a galaxy is its row in the file, so nothing here may move a row. New galaxies go
    on the end, in the order of the two lists, and the rows before them keep place and distance.
    This runs on the files that ``deep.py`` and ``space.py`` have written, after both of them:
    asking the big surveys again for fifty dwarfs would take an hour. Run twice, it cuts off
    what it added the first time and gives the same files.

    What is one galaxy is decided by place, never by name: the same direction and about the
    same distance. The same direction at another distance is a contradiction, and we add nothing.

    Left out: satellites that may be star clusters (the motions of their stars confirm 39 of
    the list's 61 as galaxies), distances that may be off by more than 30%, and Canis Major,
    which may be no galaxy at all.

    A dwarf is too faint for the usual measure of width (where the glow falls to a set level),
    so we take twice the radius that holds half of its light. For an ordinary disc the two
    come to about the same. The few newcomers without a clear shape are bright enough for the
    usual measure, and take it from HyperLEDA like every other galaxy on the map.

    Most galaxies had only a number ("PGC 3844"). HyperLEDA knows their other names, and we
    take the best known one, in the order of ``CATALOGUES``.

Command line::

    python -m starsearch.mapdata.neighbours --data web/public/data --cache DIR
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

import numpy as np
from astropy import units as u
from astropy.coordinates import SkyCoord

from starsearch.data import vizier
from starsearch.mapdata import deep, space
from starsearch.mapdata.build import keeper

#: The largest error of a distance, as a share of it, that still gets a place on the map.
MOST_OFF = 0.3
#: One galaxy in two lists: at most this many arc minutes apart, or its own half-light radius,
#: and at most this far apart in distance modulus (0.75 is a factor of 1.4).
SAME_PLACE_ARCMIN = 2.0
SAME_DISTANCE_MAG = 0.75
#: Best known first.
CATALOGUES = ("NGC", "IC", "UGC", "ESO", "UGCA", "DDO")
SOURCE = "Drlica-Wagner and others 2020; McConnachie 2012"
CREDITS = [
    "Small galaxies round the Milky Way: Drlica-Wagner et al. 2020, ApJ 893, 47.",
    "Small galaxies of our group and near it: McConnachie 2012, AJ 144, 4.",
    "Other names of galaxies: Paturel et al. 2003, HyperLEDA (VizieR VII/237).",
]
#: Named after the constellation they lie in. Alone, that name would mean the constellation.
LIKE_A_CONSTELLATION = {
    "Antlia", "Aquarius", "Carina", "Cetus", "Coma Berenices", "Draco", "Fornax", "Hercules",
    "Phoenix", "Sagittarius", "Sculptor", "Sextans", "Tucana", "Ursa Minor",
}  # fmt: skip
OWN_NAMES = {
    "LMC": "Large Magellanic Cloud",
    "SMC": "Small Magellanic Cloud",
    "Pegasus dIrr": "Pegasus Dwarf",
    "Sagittarius dIrr": "Sagittarius Dwarf Irregular",
    "Sagittarius dSph": "Sagittarius Dwarf",
    "Segue (I)": "Segue 1",
    "Segue II": "Segue 2",
    "Sextans (I)": "Sextans Dwarf",
}


def everyday_name(name: str) -> str:
    """'Bootes (I)' -> 'Bootes I', 'Draco' -> 'Draco Dwarf', 'WLM (Wolf-...)' -> 'WLM'."""
    if name in OWN_NAMES:
        return OWN_NAMES[name]
    name = re.sub(r"\((I|A)\)", r"\1", name)
    name = re.sub(r"\s*\(.*\)", "", name)
    name = re.sub(r"^ESO (\d+)- G 0*(\d+)$", r"ESO \1-\2", name)
    return f"{name} Dwarf" if name in LIKE_A_CONSTELLATION else name


def in_catalogues(names: str) -> list[str]:
    """'UGC 5373,DDO 70' -> ['UGC5373', 'DDO70'], as HyperLEDA writes them."""
    return [re.sub(r"\s", "", n) for n in names.split(",") if n]


def listed_name(others: str) -> str:
    """The best known of HyperLEDA's names: 'IC1613  UGC668  DDO8' -> 'IC 1613'; '' for none."""
    found = {}
    for word in others.split():
        if hit := re.fullmatch(r"([A-Z]+)0*(\d+(?:-\d+)?[A-Z]?)", word):
            found.setdefault(hit[1], f"{hit[1]} {hit[2]}")
    return next((found[c] for c in CATALOGUES if c in found), "")


def kind_of(mtype: str) -> int:
    """The list's type as the last byte of a shape: 11 a faint round dwarf, 10 another round
    galaxy, 50 one without a clear shape. ``space.py`` never writes 11."""
    return 50 if "Irr" in mtype else 11 if mtype.startswith("dSph") else 10


def satellites(rows: list[dict[str, str]]) -> list[dict]:
    """Drlica-Wagner's table 2: only those confirmed to be galaxies (class 4). Its errors are
    not listed; the authors of each measurement give 0.1 to 0.3 magnitudes, far below 30%."""
    return [
        {"name": r["Name"], "ra": float(r["RAJ2000"]), "dec": float(r["DEJ2000"]),
         "dm": float(r["m-M"]), "half": float(r["ah"]), "squash": deep._f(r["ell"]) or 0.0,
         "angle": 0.0, "kind": 11, "sure": True, "also": []}
        for r in rows
        if r["Class"] == "4"
    ]  # fmt: skip


def group(rows: list[dict[str, str]]) -> list[dict]:
    """McConnachie's catalogue. ``sure``: the distance is good enough to stand somewhere. The
    others can still give their name to a galaxy that we have from elsewhere."""
    out = []
    for r in rows:
        if not r["(m-M)"] or r["Name"] == "Canis Major":
            continue
        errors = [deep._f(r["E_(m-M)"]), deep._f(r["e_(m-M)"])]
        # why: a distance without an error is a guess or borrowed from a neighbour.
        sure = None not in errors and 0.4605 * max(errors) <= MOST_OFF
        at = SkyCoord(r["RAJ2000"], r["DEJ2000"], unit=(u.hourangle, u.deg))
        out.append(
            {"name": r["Name"], "ra": at.ra.deg, "dec": at.dec.deg, "dm": float(r["(m-M)"]),
             "half": deep._f(r["R1"]), "squash": deep._f(r["Ell"]) or 0.0,
             "angle": deep._f(r["PA"]) or 0.0, "kind": kind_of(r["MType"]), "sure": sure,
             "also": in_catalogues(f"{r['Name']},{r['OName']}")}
        )  # fmt: skip
    return out


def _sky(rows: list[dict]) -> SkyCoord:
    return SkyCoord([r["ra"] for r in rows] * u.deg, [r["dec"] for r in rows] * u.deg)


def joined(near: list[dict], further: list[dict]) -> list[dict]:
    """Both lists, each galaxy once. The first list wins, and takes over the direction of the
    long axis, which only the second one has."""
    idx, gap, _ = _sky(near).match_to_catalog_sky(_sky(further))
    out, seen = [], set()
    for r, i, apart in zip(near, idx, gap.arcmin, strict=True):
        twin = further[i]
        if apart < max(SAME_PLACE_ARCMIN, r["half"]) and abs(r["dm"] - twin["dm"]) < 1:
            seen.add(int(i))
            r = {**r, "name": twin["name"], "angle": twin["angle"], "kind": twin["kind"]}
        out.append(r)
    return out + [r for i, r in enumerate(further) if i not in seen]


def sort_out(found: list[dict], ours: list[dict]) -> tuple[dict[int, dict], list[dict], list[str]]:
    """Which galaxies are rows of ``ours`` already ({row: galaxy}), which are new, and the names
    of those that lie on one of ours but at quite another distance."""
    idx, gap, _ = _sky(found).match_to_catalog_sky(_sky(ours))
    known: dict[int, dict] = {}
    new, odd = [], []
    for r, i, apart in zip(found, idx, gap.arcmin, strict=True):
        if apart > SAME_PLACE_ARCMIN:
            new += [r] if r["sure"] else []
        elif abs(r["dm"] - ours[i]["dm"]) < SAME_DISTANCE_MAG:
            known[int(i)] = r
        else:
            odd.append(r["name"])
    return known, new, odd


def usual_size(r: dict, leda: list[dict[str, str]]) -> dict:
    """HyperLEDA's width, tilt and direction for a galaxy without a clear shape that it lists."""
    if r["kind"] != 50:
        return r
    for e in leda:
        if e["logD25"] and set(r["also"]) & set(e["ANames"].split()):
            half = 10 ** float(e["logD25"]) * 0.1 / 4.0  # a quarter of the width: see ``shape``
            squash = 1.0 - 10.0 ** -(deep._f(e["logR25"]) or 0.0)
            return {**r, "half": half, "squash": squash, "angle": deep._f(e["PA"]) or 0.0}
    return r


def shape(r: dict, ly: float) -> np.ndarray:
    """The five bytes of ``space.shapes`` for one of these."""
    out = np.zeros(5, dtype=np.int8)
    if r["half"]:
        ratio = -np.log10(1.0 - min(r["squash"], 0.95))
        axis = space.disc_normal(r["ra"], r["dec"], r["angle"], ratio)
        radius = ly * np.radians(2.0 * r["half"] / 60.0)
        out[:3] = np.round(axis * 127)
        out[3] = int(np.clip(round(20 * np.log10(max(radius, 100.0) / 100.0)), 1, 127))
    out[4] = r["kind"]
    return out


def names(ours: list[dict], known: dict[int, dict], new: list[dict], others: dict[int, str]):
    """One name for every row. Nobody loses a name; no new name is given out twice."""
    used = {r["name"] for r in ours if r["name"]}

    def fresh(name: str) -> str:
        if not name or name in used:
            return ""
        used.add(name)
        return name

    added = [everyday_name(r["name"]) for r in new]
    used.update(added)
    out = [r["name"] for r in ours]
    for i, r in known.items():
        if not out[i]:
            out[i] = fresh(everyday_name(r["name"]))
    for i, r in enumerate(ours):
        out[i] = out[i] or fresh(listed_name(others.get(r["pgc"], ""))) or f"PGC {r['pgc']}"
    return out + added


def _patched(folder: Path, index_file: str, count: int, step: int, spaces: dict) -> None:
    """The new number of galaxies, where they come from, and whom to thank."""
    path = folder / index_file
    index = json.loads(path.read_text(encoding="utf-8"))
    for e in index["layers"]:
        if e["id"] == "galaxies":
            old = e.get("added", {}).get("from", e["count"])
            e.update(count=count, bytes=step * count, added={"from": old, "source": SOURCE})
    index["credits"] += [c for c in CREDITS if c not in index["credits"]]
    path.write_text(json.dumps(index, ensure_ascii=False, **spaces) + "\n", encoding="utf-8")


def write(data: Path, ours: list[dict], found: list[dict], leda: list[dict[str, str]]) -> dict:
    flat = np.fromfile(data / "deep/galaxies.bin", "<u2").reshape(-1, 2)[: len(ours)]
    solid = np.fromfile(data / "space/galaxies.bin", "<u2").reshape(-1, 3)[: len(ours)]
    shapes = np.fromfile(data / "space/shapes.bin", "i1").reshape(-1, 5)[: len(ours)].copy()
    layers = json.loads((data / "deep/deep.json").read_text(encoding="utf-8"))["layers"]
    here = next(e for e in layers if e["id"] == "galaxies")
    built = here.get("added", {}).get("from", here["count"])
    # why: were the built files made from another edition of the list, every name would be on
    # the wrong galaxy and nothing else would show it.
    if len(ours) != built or not np.array_equal(
        flat, deep.encode([r["l"] for r in ours], [r["ly"] for r in ours])
    ):
        raise ValueError("the built files do not hold these galaxies; build deep and space first")
    known, new, odd = sort_out(found, ours)
    for i, r in known.items():
        if shapes[i, 3] == 0:
            shapes[i] = shape(r, ours[i]["ly"])
        elif r["kind"] == 11 and shapes[i, 4] in (0, 10):
            shapes[i, 4] = 11
    new = [usual_size(r, leda) for r in new]
    ly = [deep.modulus_to_ly(r["dm"], 0.0) for r in new]
    at = _sky(new).galactic
    flat = np.vstack([flat, deep.encode(at.l.deg, ly)])
    solid = np.vstack([solid, space.encode(at.l.deg, at.b.deg, ly)])
    shapes = np.vstack([shapes, [shape(r, d) for r, d in zip(new, ly, strict=True)]])
    called = names(ours, known, new, {int(r["PGC"]): r["ANames"] for r in leda})

    flat.astype("<u2").tofile(data / "deep/galaxies.bin")
    solid.astype("<u2").tofile(data / "space/galaxies.bin")
    shapes.astype(np.int8).tofile(data / "space/shapes.bin")
    listed = json.loads((data / "deep/names.json").read_text(encoding="utf-8"))
    listed["galaxies"] = called
    (data / "deep/names.json").write_text(
        json.dumps(listed, separators=(",", ":"), ensure_ascii=False), encoding="utf-8"
    )
    _patched(data / "deep", "deep.json", len(flat), 4, {"indent": 1})
    _patched(data / "space", "space.json", len(flat), 6, {"separators": (",", ":")})
    return {"known": known, "new": new, "odd": odd, "names": called}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--data", type=Path, required=True, help="the folder with deep and space")
    parser.add_argument("--cache", type=Path, help="keep and reuse downloads in this folder")
    args = parser.parse_args(argv)
    keep = keeper(args.cache)

    def table(name: str, source: str, columns: str, **where: str) -> list[dict[str, str]]:
        ask = {"-source": source, "-out": columns, "-out.max": "unlimited", **where}

        def rows() -> list[dict[str, str]]:
            # why: VizieR can answer an error page with status 200, which reads as no rows.
            got = vizier.query(ask)[0]
            if not got:
                raise ValueError(f"VizieR sent an empty table for {source}; ask again")
            return got

        return keep(f"near_{name}", rows)

    cf4 = [
        r
        for r in table("cf4", "J/ApJ/944/94/table2", deep.CF4_COLUMNS)
        if deep._f(r.get("DM")) and deep._f(r.get("GLON")) is not None
    ]
    survey = table("survey", "J/ApJS/199/26/table3", "RAJ2000,DEJ2000,Kcmag,CAT")
    ours = [
        {**row, "ra": float(r["RAJ2000"]), "dec": float(r["DEJ2000"]), "dm": float(r["DM"])}
        for row, r in zip(deep.galaxies(cf4, survey), cf4, strict=True)
    ]
    dwarfs = table("satellites", "J/ApJ/893/47/table2", "Name,Class,RAJ2000,DEJ2000,m-M,ah,ell")
    local = table(
        "group", "J/AJ/144/4/catalog",
        "Name,OName,MType,RAJ2000,DEJ2000,(m-M),E_(m-M),e_(m-M),R1,PA,Ell",
    )  # fmt: skip
    leda = table("names", "VII/237/pgc", "PGC,ANames,logD25,logR25,PA", PGC="1..74000")
    done = write(args.data, ours, joined(satellites(dwarfs), group(local)), leda)
    before = sum(not r["name"] for r in ours)
    after = sum(n.startswith("PGC ") for n in done["names"])
    print(f"{len(done['new'])} added, {len(done['known'])} were here, left out: {done['odd']}")
    print(f"without a name: {before} before, {after} now")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
