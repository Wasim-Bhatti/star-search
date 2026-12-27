"""Famous clouds that no list of ours holds: the Horsehead, the Butterfly, the Pillars of Creation.

Study tier: SUPPORTING

Approach and trade-offs:
    ``nebulae.py`` takes each kind of cloud from one list with good distances. Some of the best
    known sights fall through: a dying star so wrapped in dust that Gaia cannot find it, a cloud
    of cold dust that no list of glowing gas counts, a star that is only being born. So here they
    stand one by one, each with a distance that somebody measured and the paper it is in.

    Two rules of ``nebulae.py`` hold here too: a distance that may be wrong by more than 30% does
    not get a place, and what nobody measured is null. The Boomerang Nebula is left out for the
    first reason: papers put it at 1.5 and at 7.8 thousand parsecs.

    Dust clouds take the distance of the nearest line of sight of Zucker et al. 2020, who saw at
    which distance stars begin to be dimmed. Their 5% for the whole method is added to it.

    Three new kinds: "dust" (cold dust, dark or lit from beside), "birth" (a star being born) and
    "shed" (gas that a very heavy star has thrown off).

    Widths come from a paper where one gives them. For the others they are our own measure on the
    photograph the cloud wears, and say so.

    A link to a cloud is its row, so these go to the end of the list and nothing moves. Run again,
    this cuts off what it added and writes the same file. Add new ones at the end of the table.

Command line, after ``nebulae``::

    python -m starsearch.mapdata.moreclouds --data web/public/data
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import NamedTuple

from astropy import units as u
from astropy.coordinates import SkyCoord

from starsearch.mapdata.deep import LY_PER_PC
from starsearch.mapdata.nebulae import MOST_OFF, SOURCES

FREW = "Frew et al. 2016, MNRAS 455, 1459: distances and sizes of planetary nebulae"
VICKERS = "Vickers et al. 2015, MNRAS 447, 1673: distances of dying stars from all their light"
SEEN = "Measured by us on the photograph that it wears"
PAPERS = {
    "frew": FREW,
    "vickers": VICKERS,
    "corradi": "Corradi et al. 2011, A&A 529, A43: its moving pattern",
    "ueta": "Ueta et al. 2006, ApJ 641, 1113: how fast it grows on the sky",
    "choi": "Choi et al. 2012, IAU Symposium 287, 407: radio parallax",
    "homunculus": "Smith 2006, ApJ 644, 1151: its shape and its speed",
    "marchenko": "Marchenko et al. 2010, ApJL 724, L90: how fast it grows on the sky",
    "goppl": "Goeppl & Preibisch 2022, A&A 660, A11: Gaia parallaxes of its stars",
    "vargas": "Vargas Alvarez et al. 2013, AJ 145, 125: the light of its hot stars",
    "zucker": SOURCES["zucker"],
    "shen": SOURCES["shen"],
    "seen": SEEN,
}


class Sight(NamedTuple):
    name: str
    also: str
    kind: str
    ra: float  #: degrees
    dec: float
    parsecs: float
    error: float
    by: str
    size: tuple[float, float]  #: long and short way across, minutes of arc
    wide: str = "seen"


SIGHTS = [
    Sight("Butterfly Nebula", "NGC 6302, Bug Nebula", "planetary",
          258.4354, -37.1032, 1170, 140, "frew", (1.5, 0.58), "frew"),
    Sight("Ant Nebula", "Mz 3, Menzel 3", "planetary",
          244.3057, -51.9861, 2200, 380, "vickers", (1.0, 0.45)),
    Sight("Twin Jet Nebula", "M 2-9, Minkowski's Butterfly", "planetary",
          256.4081, -10.1424, 1300, 200, "corradi", (0.75, 0.2)),
    Sight("Red Spider Nebula", "NGC 6537", "planetary",
          271.3060, -19.8424, 2810, 450, "frew", (2.0, 1.0)),
    Sight("NGC 2440", "", "planetary",
          115.4807, -18.2085, 1770, 450, "frew", (0.98, 0.42), "frew"),
    Sight("Little Ghost Nebula", "NGC 6369", "planetary",
          262.3365, -23.7599, 1550, 300, "frew", (0.5, 0.48), "frew"),
    Sight("Hubble 5", "Hb 5", "planetary",
          266.9844, -29.9945, 1400, 300, "frew", (0.75, 0.3)),
    Sight("Egg Nebula", "CRL 2688", "planetary",
          315.5775, 36.6934, 420, 60, "ueta", (0.8, 0.4)),
    Sight("Red Rectangle Nebula", "HD 44179", "planetary",
          94.9929, -10.6375, 850, 190, "vickers", (0.4, 0.25)),
    Sight("Calabash Nebula", "Rotten Egg Nebula, OH 231.8+4.2", "planetary",
          115.5692, -14.7163, 1540, 15, "choi", (1.0, 0.3)),
    Sight("Westbrook Nebula", "CRL 618", "planetary",
          70.7228, 36.1155, 1220, 160, "vickers", (0.25, 0.1)),
    Sight("Homunculus Nebula", "Eta Carinae", "shed",
          161.2653, -59.6845, 2350, 50, "homunculus", (0.3, 0.2)),
    Sight("M1-67", "WR 124, Sh 2-80", "shed",
          287.8792, 16.8604, 3350, 670, "marchenko", (1.8, 1.6)),
    Sight("Pillars of Creation", "part of the Eagle Nebula", "hii",
          274.7197, -13.8394, 0, 0, "shen", (3.5, 2.0)),
    Sight("Cosmic Cliffs", "NGC 3324", "hii",
          159.2126, -58.6200, 2350, 50, "goppl", (7.0, 4.0)),
    Sight("Westerlund 2", "Gum 29, RCW 49", "hii",
          156.0271, -57.7634, 4160, 270, "vargas", (7.0, 5.5)),
    Sight("Celestial Snow Angel", "Sh 2-106", "hii",
          306.8586, 37.3776, 1091, 58, "zucker", (2.5, 1.5)),
    Sight("Horsehead Nebula", "Barnard 33, IC 434", "dust",
          85.2458, -2.4582, 411, 23, "zucker", (6.0, 4.0)),
    Sight("Iris Nebula", "NGC 7023", "dust",
          315.3944, 68.1628, 341, 23, "zucker", (18.0, 18.0)),
    Sight("Messier 78", "NGC 2068", "dust",
          86.6559, 0.1113, 436, 32, "zucker", (30.0, 20.0)),
    Sight("NGC 1999", "", "dust",
          84.1031, -6.7146, 438, 30, "zucker", (2.0, 1.8)),
    Sight("Rho Ophiuchi Cloud", "", "dust",
          246.6273, -24.3854, 139, 8, "zucker", (6.0, 5.5)),
    Sight("NGC 1333", "", "dust",
          52.2530, 31.3243, 287, 16, "zucker", (5.0, 5.0)),
    Sight("Hubble's Variable Nebula", "NGC 2261", "dust",
          99.7877, 8.7541, 780, 42, "zucker", (2.0, 1.4)),
    Sight("Serpens Nebula", "", "dust",
          277.4825, 1.2430, 425, 26, "zucker", (6.0, 5.0)),
    Sight("L1527", "IRAS 04368+2557", "birth",
          69.9742, 26.0534, 147, 14, "zucker", (2.0, 1.2)),
    Sight("HH 211", "", "birth",
          55.9874, 32.0137, 305, 23, "zucker", (1.6, 0.4)),
]  # fmt: skip


def row(s: Sight, known: dict[str, dict], order: list[str]) -> dict:
    """One cloud as the page reads it; ``order`` is the list of sources, which may grow."""

    def number(key: str) -> int:
        if PAPERS[key] not in order:
            order.append(PAPERS[key])
        return order.index(PAPERS[key])

    ly, off = s.parsecs * LY_PER_PC, s.error / (s.parsecs or 1)
    if s.name == "Pillars of Creation":  # they stand in the Eagle Nebula, so they go where it is
        ly, off = known["Eagle Nebula"]["ly"], known["Eagle Nebula"]["off"]
    if off > MOST_OFF:
        raise ValueError(f"{s.name}: its distance is too unsure for a place on the map")
    sky = SkyCoord(s.ra * u.deg, s.dec * u.deg).galactic
    long, short = s.size
    return {
        "name": s.name, "also": s.also, "kind": s.kind,
        "l": round(float(sky.l.deg), 4), "b": round(float(sky.b.deg), 4),
        "ly": float(f"{ly:.4g}"), "off": round(off, 3), "long": long, "short": short,
        "turn": None, "age": None, "shell": None, "kelvin": None,
        "from": {"ly": number(s.by), "long": number(s.wide), "short": number(s.wide)},
    }  # fmt: skip


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--data", type=Path, required=True)
    args = parser.parse_args(argv)
    path = args.data / "space/nebulae.json"
    all_ = json.loads(path.read_text("utf-8"))
    ours = {s.name for s in SIGHTS}
    rows = [x for x in all_["list"] if x["name"] not in ours]
    known = {x["name"]: x for x in rows}
    order = [s for s in all_["sources"] if s in SOURCES.values()]
    all_["list"] = rows + [row(s, known, order) for s in SIGHTS]
    all_["sources"] = order
    text = json.dumps(all_, ensure_ascii=False, separators=(",", ":"))
    path.write_text(text + "\n", encoding="utf-8")
    print(f"{len(all_['list'])} clouds, {len(SIGHTS)} of them added here")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
