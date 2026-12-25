"""The fitted paths of the moons, against JPL's table of true places.

Study tier: PLUMBING
"""

from __future__ import annotations

import csv
import json
from pathlib import Path

import numpy as np

from starsearch.mapdata.moons import MOONS, place

ROOT = Path(__file__).resolve().parents[1]
FITTED = json.loads((ROOT / "web/src/lib/space/moons.json").read_text("utf-8"))["moons"]


def true_places(name: str) -> np.ndarray:
    lines = (ROOT / "benchmarks/horizons.csv").read_text("utf-8").splitlines()[2:]
    return np.array([[float(v) for v in r[1:]] for r in csv.reader(lines) if r[0] == name])


def test_every_moon_follows_its_path() -> None:
    for name in MOONS:
        f, table = FITTED[name], true_places(name)
        rad = np.radians
        numbers = np.array([
            f["km"], f["e"], 0.0, rad(f["tilt"]), rad(f["lon"]), rad(f["perDay"]),
            rad(f["near"]), rad(f["nearPerDay"]), rad(f["node"]), rad(f["nodePerDay"]),
        ])  # fmt: skip
        ours = place(numbers, table[:, 0], np.array(f["axes"]))
        off = np.linalg.norm(ours - table[:, 1:], axis=1) / f["km"]
        assert len(table) >= 20
        assert np.degrees(off).max() < 0.6, name


def test_the_big_three_of_jupiter_keep_their_famous_step() -> None:
    """Laplace: Io's pace, less three times Europa's, plus twice Ganymede's, is nothing."""
    io, europa, ganymede = (FITTED[n]["perDay"] for n in ("Io", "Europa", "Ganymede"))
    assert abs(io - 3 * europa + 2 * ganymede) < 1e-5
