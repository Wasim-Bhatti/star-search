"""Galaxies and quasars of all surveys, cut into cubes of space as the stars are.

Study tier: SUPPORTING

Approach and trade-offs:
    The same tree of cubes as for the stars (``startiles.tree``), with a much larger root. The
    biggest cube holds the 8,192 truly brightest galaxies, and each smaller one the brightest of
    what is left there. Quasars outshine every galaxy, and would fill the big cubes alone, so
    they have a tree of their own. Its cubes begin with ``q`` where the others begin with ``r``.

    Three files a cube, so that nothing is fetched before it is needed: 8 bytes a galaxy to
    draw a point, 8 more to draw a disc, and 12 for a card or an address. A fourth set of files
    leads from a galaxy's PGC number to its cube, so a link costs one fetch and no search.

    Most galaxies here were never photographed well enough to say what they look like. For them
    we borrow: size and kind come from one of the 32 galaxies with a known look that are most
    alike in brightness and colour. Which one is decided by the galaxy's number, so it looks the
    same at every visit. The way it leans is drawn by lot. Each borrowed thing has a flag, so
    that a card can say "typical" and never "measured". Borrowing whole galaxies keeps the mix
    true: a red bright one is mostly a smooth ball, and now and then a spiral.
"""

from __future__ import annotations

import argparse
import json
from collections.abc import Callable
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

from starsearch.data import datalab, galaxylists
from starsearch.mapdata import deep, galaxylist, galaxyshapes, moregalaxies, space, startiles
from starsearch.mapdata.build import keeper
from starsearch.mapdata.galaxyfaces import ELLIPSES, FACE, SIDE_KNOWN, Atlas, improved
from starsearch.mapdata.galaxylist import CODE, LISTS, Galaxies

#: Half the side of the root cube in light years: a little more than the farthest quasar.
HALF = 2.0**35
LOG_NEAR, LOG_FAR = 4.0, 11.0
#: True brightness runs over these, in magnitudes.
MAG_LOW, MAG_SPAN = -30.0, 25.0
POINT = startiles.STAR
LOOK = np.dtype(
    [("axis", "i1", (3,)), ("radius", "u1"), ("kind", "u1"), ("flags", "u1"), ("arms_bar", "u1"),
     ("bulge_merging", "u1")]
)  # fmt: skip
WHO = np.dtype([("id", "<u8"), ("lists", "u1"), ("err", "u1"), ("row", "<u2")])
WAY = np.dtype([("pgc", "<u4"), ("node", "<u2"), ("row", "<u2")])
NO_ROW = 65_535
FLAGS = {
    "size_typical": 1, "tilt_typical": 2, "kind_typical": 4, "quasar": 8, "near_side_known": 16,
    "colour_typical": 32, "brightness_typical": 64, "distance_rough": 128,
}  # fmt: skip
#: A distance less sure than this share of itself is called rough.
ROUGH = 0.03
#: How many of the most alike galaxies one is drawn from, and how far away they may be.
ALIKE, KNOWN_WITHIN = 32, 7e8
CREDITS = [
    "Galaxies: DESI Data Release 1, Bright Galaxy Survey (DESI Collaboration 2026), CC BY 4.0.",
    "Galaxies and quasars: Sloan Digital Sky Survey, Data Release 18 (Almeida et al. 2023, ApJS "
    "267, 44), www.sdss.org.",
    "Galaxies over the whole sky: Huchra et al. 2012, 2MASS Redshift Survey, ApJS 199, 26.",
    "Galaxies behind the Milky Way: Macri et al. 2019, ApJS 245, 6 (2MRS), and Staveley-Smith et "
    "al. 2016, AJ 151, 52 (HIZOA).",
    "Galaxies of the southern sky: 6dF Galaxy Survey (Jones et al. 2009, MNRAS 399, 683).",
    "Galaxies of the southern sky: 2dF Galaxy Redshift Survey (Colless et al. 2001, MNRAS 328, "
    "1039).",
    "Galaxies: GAMA, Data Releases 2 and 3 (Liske et al. 2015, MNRAS 452, 2087; Baldry et al. "
    "2018, MNRAS 474, 3875).",
    "Quasars: Quaia (Storey-Fisher et al. 2024, ApJ 964, 69), CC BY 4.0, made from Gaia and "
    "unWISE.",
    "Bright quasars and blazars: Million Quasars (Milliquas) v8 (Flesch 2023, OJAp 6, 49), from "
    "NASA's HEASARC.",
    "Sizes, tilts and types: Paturel et al. 2003, HyperLEDA (VizieR VII/237), and the Siena "
    "Galaxy Atlas 2020 (Moustakas et al. 2023, ApJS 269, 3).",
    "Redshift to distance: Planck 2018 cosmology, through Astropy.",
]


def lots(ids: np.ndarray, salt: int) -> np.ndarray:
    """A number from 0 to 1 for each galaxy, always the same for the same one."""
    x = ids.astype(np.uint64) * np.uint64(0x9E3779B97F4A7C15) + np.uint64(salt * 0x632BE5AB + 1)
    for shift, by in ((30, 0xBF58476D1CE4E5B9), (27, 0x94D049BB133111EB)):
        x = (x ^ (x >> np.uint64(shift))) * np.uint64(by)
    return ((x ^ (x >> np.uint64(31))) >> np.uint64(11)).astype(float) / 2**53


def any_axis(ids: np.ndarray) -> np.ndarray:
    """Directions strewn evenly over all of space, as those of real discs are."""
    up, turn = 2 * lots(ids, 1) - 1, 2 * np.pi * lots(ids, 2)
    flat = np.sqrt(1 - up**2)
    return np.column_stack([flat * np.cos(turn), flat * np.sin(turn), up])


def heat_of(colour: np.ndarray) -> np.ndarray:
    """The heat of a glowing body with this colour (green less red, AB): B-V by Jester and others
    2005 (AJ 130, 873), then heat by Ballesteros 2012 (EPL 97, 34008)."""
    b_v = np.clip((np.asarray(colour) + 0.22) / 1.02, -0.2, 1.8)
    return 4600 * (1 / (0.92 * b_v + 1.7) + 1 / (0.92 * b_v + 0.62))


class Donors:
    """Galaxies whose size and kind are known, by true brightness and colour."""

    def __init__(self, red, colour, radius, kind, ly):
        ok = np.isfinite(red + colour) & (radius > 0) & (kind > 0) & (kind != 11)
        ok &= ly < KNOWN_WITHIN
        if ok.sum() < ALIKE:
            raise ValueError("too few galaxies with a known look to borrow from")
        self.red, self.colour = red[ok], colour[ok]
        self.radius, self.kind = radius[ok], kind[ok]
        # Half a magnitude counts as much as a twentieth in colour.
        self.near = cKDTree(np.column_stack([self.red * 2, self.colour * 20]))
        self.by_size = cKDTree(self.radius[:, None] + lots(np.arange(ok.sum()), 5)[:, None])

    def lend(self, red, colour, radius, kind, ids):
        """Brightness and colour with their gaps filled, and for each galaxy its donor."""
        red, colour = red.copy(), colour.copy()
        pick = np.minimum((lots(ids, 3) * ALIKE).astype(int), ALIKE - 1)
        dark = ~np.isfinite(red)
        if dark.any():
            # Unknown brightness: from a galaxy of the same size, if at least that is known.
            sized = np.where(radius[dark] > 0, radius[dark], np.median(self.radius))
            _, near = self.by_size.query(sized[:, None].astype(float), k=ALIKE)
            red[dark] = self.red[near[np.arange(dark.sum()), pick[dark]]]
        grey = ~np.isfinite(colour)
        for sort in np.unique(kind[grey] // 10):
            # Unknown colour: from one as bright and, where that is known, of the same sort. Round
            # ones are red and spirals bluer. Without this, Andromeda's hung on a throw of dice.
            alike = np.flatnonzero(self.kind // 10 == sort)
            if len(alike) < ALIKE:
                alike = np.arange(len(self.red))
            order = alike[np.argsort(self.red[alike], kind="stable")]
            mine = grey & (kind // 10 == sort)
            at = np.searchsorted(self.red[order], red[mine]) + pick[mine] - ALIKE // 2
            colour[mine] = self.colour[order[np.clip(at, 0, len(order) - 1)]]
        _, near = self.near.query(np.column_stack([red * 2, colour * 20]), k=ALIKE)
        return red, colour, near[np.arange(len(red)), pick]


def filled(
    g: Galaxies, shapes: np.ndarray, faces: np.ndarray, donors: Donors, quasar: bool
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """(rows of ``LOOK``, true brightness, colour) with every gap filled and flagged."""
    radius, kind = shapes[:, 3].astype(int), shapes[:, 4].astype(int)
    no_tilt = (radius == 0) | (np.abs(shapes[:, :3].astype(int)).sum(axis=1) == 0)
    # A named galaxy without a survey's number is told apart by its row.
    ids = np.where(g.id > 0, g.id, np.maximum(g.row, 0).astype(np.uint64))
    red, colour, lent = donors.lend(g.red, g.colour, radius, kind, ids)
    said = {
        "size_typical": radius == 0, "tilt_typical": no_tilt, "kind_typical": kind == 0,
        "quasar": np.full(len(g), quasar), "distance_rough": g.error > ROUGH,
        "near_side_known": faces["flags"] & SIDE_KNOWN > 0,
        "colour_typical": ~np.isfinite(g.colour), "brightness_typical": ~np.isfinite(g.red),
    }  # fmt: skip
    out = np.zeros(len(g), LOOK)
    out["flags"] = sum(FLAGS[name] * yes for name, yes in said.items())
    out["axis"] = np.where(no_tilt[:, None], np.round(any_axis(ids) * 127), shapes[:, :3])
    out["radius"] = np.maximum(np.where(radius == 0, donors.radius[lent], radius), 1)
    out["kind"] = np.where(kind == 0, donors.kind[lent], kind)
    out["arms_bar"] = faces["arms"] | faces["bar"] << 4
    out["bulge_merging"] = faces["bulge"] | faces["merging"] << 4
    return out, red, colour


def points(g: Galaxies, red: np.ndarray, colour: np.ndarray) -> np.ndarray:
    log = np.log10(g.ly)
    if len(g) and not (LOG_NEAR <= log.min() and log.max() <= LOG_FAR):
        raise ValueError("a galaxy is outside the distances that the file can hold")
    rows = np.zeros(len(g), POINT)
    rows["l"] = np.floor((g.l % 360) / 360 * 65536).astype(np.int64) % 65536
    rows["b"] = np.round((g.b + 90) / 180 * 65535)
    rows["d"] = np.round((log - LOG_NEAR) / (LOG_FAR - LOG_NEAR) * 65535)
    rows["m"] = np.round(np.clip((red - MAG_LOW) / MAG_SPAN, 0, 1) * 255)
    cool, hot = startiles.LOG_COOL, startiles.LOG_HOT
    share = (np.log10(heat_of(colour)) - cool) / (hot - cool)
    rows["t"] = np.clip(np.round(share * 255), 1, 255)
    return rows


def who(g: Galaxies) -> np.ndarray:
    rows = np.zeros(len(g), WHO)
    rows["id"], rows["lists"] = g.id, g.list | g.by << 4
    rows["err"] = np.ceil(np.clip(g.error * 100, 1, 255))
    rows["row"] = np.where(g.row >= 0, g.row, NO_ROW)
    return rows


def by_number(nodes: list[tuple[Galaxies, np.ndarray]]) -> np.ndarray:
    """The way from a PGC number to a galaxy: which cube, which row in it. Sorted by number."""
    parts = []
    for place, (g, which) in enumerate(nodes):
        ours = np.flatnonzero(g.list[which] == CODE["pgc"])
        part = np.zeros(len(ours), WAY)
        part["pgc"], part["node"], part["row"] = g.id[which[ours]], place, ours
        parts.append(part)
    out = np.concatenate(parts)
    return out[np.argsort(out["pgc"])]


def write(sets: dict[str, tuple], out: Path) -> dict:
    """``sets``: for ``r`` and ``q`` the galaxies, their looks, true brightness and colour."""
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("[rq]*.bin"):
        old.unlink()
    nodes, held = [], []
    for root, (g, look, red, colour) in sets.items():
        drawn, known = points(g, red, colour), who(g)
        places = space.direction(g.l, g.b) * g.ly[:, None]
        for name, which in startiles.tree(places, red, half=HALF).items():
            key = root + name[1:]
            for rows, ending in ((drawn, ""), (look, ".look"), (known, ".who")):
                (out / f"{key}{ending}.bin").write_bytes(rows[which].tobytes())
            held.append((g, which))
            widest = 100 * 10 ** (int(look["radius"][which].max()) / 20)
            nodes.append(
                [key, len(which), round(float(red[which[0]]), 2), round(float(red[which[-1]]), 2),
                 round(widest)]
            )  # fmt: skip
    (out / "pgc").mkdir(exist_ok=True)
    for old in (out / "pgc").glob("*.bin"):
        old.unlink()
    ways = by_number(held)
    starts = range(0, len(ways), startiles.ROOM)
    for part, at in enumerate(starts):
        (out / "pgc" / f"{part}.bin").write_bytes(ways[at : at + startiles.ROOM].tobytes())
    index = {
        "format": "star-search-galaxies", "version": 1, "half_ly": HALF, "room": startiles.ROOM,
        "log10_ly": [LOG_NEAR, LOG_FAR], "magnitude": [MAG_LOW, MAG_SPAN],
        "log10_kelvin": [float(startiles.LOG_COOL), float(startiles.LOG_HOT)],
        "node": ["key", "count", "brightest", "faintest", "widest_ly"], "quasar_root": "q",
        "lists": list(LISTS), "flags": FLAGS, "no_row": NO_ROW,
        "cuts": {
            "faintest_by_gly": [list(p) for p in
                                zip(galaxylist.LIMIT_AT, galaxylist.LIMIT, strict=True)],
            "all_of": ["named", "2mrs", "hizoa"],
            "quasars_to_g_by_gly": [list(p) for p in
                                    zip(galaxylist.QUASARS_AT, galaxylist.QUASARS_TO, strict=True)],
        },
        "count": {root: len(s[0]) for root, s in sets.items()},
        "credits": CREDITS, "pgc": [int(ways["pgc"][at]) for at in starts], "nodes": nodes,
    }  # fmt: skip
    (out / "galaxies.json").write_text(json.dumps(index, separators=(",", ":")) + "\n")
    return index


def named(
    folder: Path, cf4: list[dict[str, str]], more: list[dict]
) -> tuple[Galaxies, np.ndarray, np.ndarray]:
    """Our galaxies with a name, each one's redshift, and how far round it to look for pieces.
    ``more``: the last of them, as ``moregalaxies.py`` has added them."""
    rows = np.fromfile(folder / "galaxies.bin", "<u2").reshape(-1, 3)
    size = np.fromfile(folder / "shapes.bin", np.int8).reshape(-1, 5)[:, 3].astype(float)
    listed = deep.placed(cf4)
    count, first = len(rows), len(listed)
    if not 50_000 < first <= count:
        raise ValueError(f"{first:,} galaxies in Cosmicflows-4, but {count:,} in our file")
    l, b, ly = space.decode(rows)  # noqa: E741
    if (
        np.abs((np.array([float(r["GLON"]) for r in listed]) - l[:first] + 180) % 360 - 180).max()
        > 0.01
    ):
        raise ValueError("our galaxies are not in the order of Cosmicflows-4")
    pgc, z, error = np.zeros(count, np.uint64), np.full(count, np.nan), np.full(count, 0.1)
    pgc[:first] = [int(r["PGC"]) for r in listed]
    speed = [deep._f(r["Vcmb"]) for r in listed]
    z[:first] = [np.nan if v is None else v / galaxylists.SPEED_OF_LIGHT for v in speed]
    error[:first] = [0.4605 * (deep._f(r["e_DM"]) or 0.4) for r in listed]
    if more:
        last = slice(count - len(more), count)
        if np.abs((np.array([r["l"] for r in more]) - l[last] + 180) % 360 - 180).max() > 0.01:
            raise ValueError("the galaxies of HECATE are not at the end of our file")
        pgc[last] = [int(r["PGC"]) for r in more]
        speed = np.array([float(r["HRV"] or "nan") for r in more])
        z[last] = space.without_our_motion(l[last], b[last], speed / galaxylists.SPEED_OF_LIGHT)
        error[last] = [float(r["e_D"]) / float(r["D"]) for r in more]
    radius = np.where(size > 0, 100 * 10 ** (size / 20), 0)
    reach = np.clip(np.degrees(radius / ly) * 3600, 2 * galaxylist.BIG_LEAST, galaxylist.BIG_MOST)
    nothing = np.full(count, np.nan)
    return (
        Galaxies(
            np.where(pgc > 0, CODE["pgc"], 0).astype(np.uint8), pgc,
            np.full(count, CODE["measured"], np.uint8), l, b, ly, error, nothing, nothing.copy(),
            np.arange(count),
        ), z, reach,
    )  # fmt: skip


def shaped(g: Galaxies, folder: Path, leda: list, atlas: Atlas) -> tuple[np.ndarray, np.ndarray]:
    """(shapes, faces) as in ``shapes.bin`` and ``faces.bin``. What has a number in HyperLEDA
    gets it as its own, since that is the one our addresses use."""
    ours = g.row >= 0
    shapes, faces = np.zeros((len(g), 5), np.int8), np.zeros(len(g), FACE)
    shapes[ours] = np.fromfile(folder / "shapes.bin", np.int8).reshape(-1, 5)
    faces[ours] = np.fromfile(folder / "faces.bin", FACE)
    others = np.flatnonzero(~ours)
    rows = space.encode(g.l[others], g.b[others], g.ly[others])
    found, shape = galaxyshapes.matched(rows, leda)
    shapes[others[found["row"]]] = shape
    pgc = np.zeros(len(others), np.int64)
    pgc[found["row"]] = found["pgc"]
    shapes[others], faces[others] = improved(rows, shapes[others], atlas)
    which = atlas.at(rows)
    pgc = np.where((pgc == 0) & (which >= 0), atlas.pgc[which], pgc)
    # Two of ours on one galaxy of the list: the number stays with the first.
    taken = np.isin(pgc, g.id[g.list == CODE["pgc"]].astype(np.int64))
    first = np.zeros(len(pgc), bool)
    first[np.unique(pgc, return_index=True)[1]] = True
    good = (pgc > 0) & first & ~taken
    g.id[others[good]], g.list[others[good]] = pgc[good], CODE["pgc"]
    return shapes, faces


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--space", type=Path, default=Path("web/public/data/space"))
    p.add_argument("--cache", type=Path, required=True)
    a = p.parse_args(argv)
    keep: Callable = keeper(a.cache)
    cf4 = galaxylists.table(keep, "cf4", "J/ApJ/944/94/table2", deep.CF4_COLUMNS)
    numbers = [int(r["PGC"]) for r in deep.placed(cf4)]
    more = moregalaxies.chosen(a.space.parent, moregalaxies.hecate(keep), numbers)
    readers = {
        "2mrs": lambda: galaxylists.two_mass(keep),
        "desi": lambda: galaxylists.desi(a.cache, "BGS_BRIGHT"),
        "sdss": lambda: galaxylists.sdss("GALAXY", keep),
        "gama": lambda: galaxylists.gama(keep),
        "6df": lambda: galaxylists.six_df(keep),
        "2df": lambda: galaxylists.two_df(keep),
    }
    surveys = {name: galaxylist.placed(read(), name) for name, read in readers.items()}
    near = galaxylist.placed(galaxylists.two_mass(keep), "2mrs", least_z=-1)
    near.colour[:] = np.nan
    radio = galaxylist.placed(galaxylists.hizoa(keep), "hizoa")
    g, lost = galaxylist.build(*named(a.space, cf4, more), surveys, near, radio)
    for why, count in lost.items():
        print(f"  {count:,} left out: {why}")

    leda = galaxyshapes.hyperleda(keep)
    atlas = Atlas(
        keep("siena", lambda: datalab.query(ELLIPSES), ELLIPSES),
        keep("siena_zoobot", lambda: datalab.query("select * from sga2020.zoobot")),
    )
    shapes, faces = shaped(g, a.space, leda, atlas)

    quaia = galaxylists.quaia(keep)
    known, kind = galaxylists.milliquas(keep)
    lone = galaxylist.lacking(known, quaia) & galaxylist.outshining(known, kind)
    rows = galaxylists.in_gaia(known[lone], keep)
    seen = rows["id"] > 0
    kind = kind[lone][seen]
    more = galaxylist.placed(rows[seen], "milliquas", quasars=True)
    more.list[:] = CODE["quaia"]  # Gaia's number, as for all quasars
    out, stay = galaxylist.settled(g, more, kind == "B")
    stay &= (kind != "A") | (more.red < galaxylist.QUASAR)
    g, shapes, faces = g.pick(~out), shapes[~out], faces[~out]
    exact = {
        "desi": galaxylist.placed(galaxylists.desi(a.cache, "QSO"), "desi", quasars=True),
        "sdss": galaxylist.placed(galaxylists.sdss("QSO", keep), "sdss", quasars=True),
        "milliquas": galaxylist.placed(known, "milliquas", quasars=True),
    }
    q = galaxylist.quasars(quaia, exact, more.pick(stay))
    print(f"  {stay.sum():,} bright quasars that Quaia lacks, {out.sum():,} of them were galaxies")

    donors = Donors(g.red, g.colour, shapes[:, 3].astype(int), shapes[:, 4].astype(int), g.ly)
    bare = np.zeros((len(q), 5), np.int8), np.zeros(len(q), FACE)
    sets = {
        "r": (g, *filled(g, shapes, faces, donors, quasar=False)),
        "q": (q, *filled(q, *bare, donors, quasar=True)),
    }
    index = write(sets, a.space / "galaxies")
    print({name: f"{count:,}" for name, count in index["count"].items()})
    print(f"{len(index['nodes']):,} cubes, {sum(index['count'].values()) * 28 / 1e6:.1f} MB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
