"""Finds the famous quasars in the cubes, so that a search for their names can fly to them.

Study tier: SUPPORTING

Approach and trade-offs:
    A name proves nothing: 3C 273 has a different name in every list, and a survey number can be
    mistyped. So each quasar of ``quasarnames`` is looked for by where it stands. A point of our
    cubes is taken for it only if it lies within 25 seconds of arc (the cubes round a direction
    to 20 or so) and at the distance that its redshift gives. If none does, or more than there
    should be, the build stops instead of guessing. Where two points could both be meant, only
    the one with the right distance passes: PKS 1510-08 taught us that a survey can put a false
    galaxy exactly on the spot of a quasar.

    The file holds the survey's number and the way through the cubes, not the row, because rows
    move whenever the cubes are built anew and numbers do not. The way is a hint that saves
    fetching: it stays right as long as the quasar keeps its place.

    Everything is read from the files that ship. Nothing is fetched, so a test can build the
    list again and compare.
"""

from __future__ import annotations

import argparse
import json
from collections.abc import Iterator
from dataclasses import asdict
from pathlib import Path

import numpy as np
from astropy.coordinates import SkyCoord

from starsearch.mapdata import deep, galaxytiles, startiles
from starsearch.mapdata.quasarnames import FAMOUS, Famous

#: How far a point may lie from the published place, and how much its distance may differ. Most
#: agree within 1 per cent. The nearest ones move about on their own, and there a redshift of
#: three digits is rough too: Markarian 231 is 4 per cent off.
ARCSEC, SHARE = 25.0, 0.05
#: As many letters as ``wayTo`` in the page's ``galaxytiles.ts`` writes.
WAY_LETTERS = 13
CREDITS = [
    "Places and redshifts of the famous quasars: Million Quasars (Milliquas) v8 (Flesch 2023, "
    "OJAp 6, 49), from NASA's HEASARC.",
    "Their stories and the weights of their black holes: each from the source named with it.",
]


def way_to(key: str, at: np.ndarray) -> str:
    """The way down to a place from the cube that holds it, as ``wayTo`` finds it in the page."""
    middle, half = np.zeros(3), galaxytiles.HALF
    way = key[0]
    for step in key[1:]:
        way, middle, half = _into(way, middle, half, int(step))
    while len(way) < WAY_LETTERS:
        way, middle, half = _into(way, middle, half, int(np.dot(at >= middle, (1, 2, 4))))
    return way


def _into(way: str, middle: np.ndarray, half: float, eighth: int):
    side = np.array([1 if eighth & bit else -1 for bit in (1, 2, 4)])
    return way + str(eighth), middle + side * half / 2, half / 2


def points(folder: Path, index: dict) -> Iterator[tuple[str, np.ndarray, np.ndarray, np.ndarray]]:
    """Every cube with its directions, its distances in light years and who is in it."""
    for key, count, *_ in index["nodes"]:
        rows = np.fromfile(folder / f"{key}.bin", galaxytiles.POINT)
        who = np.fromfile(folder / f"{key}.who.bin", galaxytiles.WHO)
        if not len(rows) == len(who) == count:
            raise ValueError(f"cube {key} is not whole")
        place = startiles.decode(rows)
        log = galaxytiles.LOG_NEAR + rows["d"] / 65535 * (
            galaxytiles.LOG_FAR - galaxytiles.LOG_NEAR
        )
        yield key, startiles.direction(place["l"], place["b"]), 10**log, who


def matches(names: list[Famous], folder: Path, index: dict) -> list[list[tuple[float, dict]]]:
    """For each name the points that stand where it should, nearest first."""
    sky = SkyCoord([n.place[0] for n in names], [n.place[1] for n in names], unit="deg").galactic
    to = startiles.direction(sky.l.deg, sky.b.deg)
    ly = deep.comoving_ly(np.array([n.redshift for n in names]))
    # A chord on a ball of radius 1 is as long as the angle, for angles this small.
    reach = np.radians(ARCSEC / 3600)
    found: list[list[tuple[float, dict]]] = [[] for _ in names]
    for key, direction, far, who in points(folder, index):
        for i in range(len(names)):
            near = np.abs(direction - to[i]).max(axis=1) <= reach
            for row in np.flatnonzero(near & (np.abs(far / ly[i] - 1) <= SHARE)):
                off = float(np.linalg.norm(direction[row] - to[i]))
                if off <= reach:
                    listed = {
                        "list": index["lists"][who["lists"][row] & 15],
                        "number": str(who["id"][row]),
                        "way": way_to(key, direction[row] * far[row]),
                    }
                    found[i].append((off, listed))
    return [sorted(f, key=lambda one: one[0]) for f in found]


def build(folder: Path, names: list[Famous] = FAMOUS) -> dict:
    index = json.loads((folder / "galaxies.json").read_text("utf-8"))
    quasars = []
    for famous, found in zip(names, matches(names, folder, index), strict=True):
        if len(found) != famous.pictures:
            raise ValueError(f"{famous.name}: {len(found)} points stand there, not one alone")
        fields = asdict(famous)
        del fields["place"], fields["pictures"]
        quasars.append(fields | {"listed": [listed for _, listed in found]})
    return {
        "format": "star-search-famous-quasars", "version": 1, "credits": CREDITS,
        "quasars": quasars,
    }  # fmt: skip


def main(argv: list[str] | None = None) -> int:
    ask = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ask.add_argument("--space", type=Path, default=Path("web/public/data/space"))
    space = ask.parse_args(argv).space
    file = build(space / "galaxies")
    text = json.dumps(file, ensure_ascii=False, indent=1)
    (space / "famous-quasars.json").write_text(text + "\n", encoding="utf-8")
    print(f"{len(file['quasars'])} famous quasars, all found in the cubes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
