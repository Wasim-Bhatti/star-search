"""What a galaxy looks like: arms, bar, bulge, and whether it is merging, from the Siena atlas.

Study tier: SUPPORTING

Approach and trade-offs:
    The Siena Galaxy Atlas measured 383,620 large galaxies on sharp pictures. With it comes the
    judgement of a program, Zoobot, that learned from people who looked at galaxies in Galaxy
    Zoo. It says what share of people would give each answer. We keep an answer only if more
    than half would, and only if the question makes sense: arms cannot be counted on a galaxy
    seen from its edge. The share is kept beside the answer, so a card can say how sure it is.

    Measured beats judged. A kind that HyperLEDA has stays. Where it has none, the kind in the
    atlas's own table comes next, and the program only where it is sure. Of the galaxies whose
    kind is known, 9 in 10 that it calls spirals are, and 8 or 9 in 10 that it calls round are.
    How tightly it finds the arms wound says nothing about the letter in "Sa" or "Sd" (we
    compared 64,000 of them), so that letter is never guessed from it.

    Tilt and direction come from the atlas where it has the galaxy. Its widths go farther out
    than HyperLEDA's, by a factor of 1.6 in the middle. They only fill gaps, divided by that.

    Three near discs are known better than any photograph can tell: ``KNOWN_DISCS`` has their
    tilt and their nearer side. All others may be mirror images of the truth, front to back.

    This step changes files that ``galaxyshapes.py`` wrote. Flags say what came from here, and a
    second run takes that back first, so running it again gives the same files.
"""

from __future__ import annotations

import argparse
import json
from collections.abc import Callable
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

from starsearch.data import datalab
from starsearch.mapdata import space
from starsearch.mapdata.build import keeper
from starsearch.mapdata.galaxyshapes import NEAR_ARCSEC, WHO, WIDEST_LY, not_named

#: Each question: its name in our file, and Zoobot's columns for the answers 1, 2, 3 and so on.
QUESTIONS = {
    "arms": [f"spiral_arm_count_{n}" for n in ("1", "2", "3", "4", "more_than_4")],
    "wound": [f"spiral_winding_{n}" for n in ("tight", "medium", "loose")],
    "bar": ["bar_no", "bar_weak", "bar_strong"],
    "bulge": [f"bulge_size_{n}" for n in ("none", "small", "moderate", "large", "dominant")],
    "merging": [
        f"merging_{n}" for n in ("none", "minor_disturbance", "major_disturbance", "merger")
    ],
}
FACE = np.dtype([("flags", "u1")] + [(q + s, "u1") for q in QUESTIONS for s in ("", "_sure")])
JUDGED, KIND_LISTED, KIND_JUDGED, WIDTH_HERE, TILT_HERE, SIDE_KNOWN = 1, 2, 4, 8, 16, 32
#: Place (ra, dec), tilt from flat on the sky, and which side is nearer (degrees from north
#: towards east). Tilts and long sides: Gaia Collaboration, Jimenez-Arranz and others 2026.
#: Nearer sides: the Large Cloud's from that paper. For the other two, from which half moves away
#: (planetary nebulae: Merrett 2006, Ciardullo 2004) and which way round Gaia DR4 sees them turn.
#: why not the paper's plane for Triangulum: it has the south-east nearer, against both of these.
KNOWN_DISCS = {
    "Andromeda": (10.685, 41.269, 80.0, 307.0),
    "Triangulum": (23.462, 30.660, 56.7, 301.0),
    "Large Magellanic Cloud": (80.894, -69.756, 28.5, 48.0),
}
CREDITS = [
    "Sizes, tilts and kinds of galaxies: Siena Galaxy Atlas 2020, Moustakas and others 2023, ApJS "
    "269, 3, through NOIRLab's Astro Data Lab. The Siena Galaxy Atlas was made possible by funding "
    "support from the U.S. Department of Energy, Office of Science, Office of High Energy Physics "
    "under Award Number DE-SC0020086 and from the National Science Foundation under grant "
    "AST-1616414.",
    "Its pictures: DESI Legacy Imaging Surveys, https://www.legacysurvey.org/acknowledgment/",
    "Tilts of Andromeda, Triangulum and the Large Magellanic Cloud: Gaia Data Release 4 (Gaia "
    "Collaboration, Jimenez-Arranz and others 2026, arXiv 2612.04025).",
    "Arms, bars, bulges and mergers: judged from those pictures by the program Zoobot, trained on "
    "the answers of Galaxy Zoo's volunteers (Walmsley and others 2023, MNRAS 526, 4768).",
]
#: Shares of people above which the program's word is taken for the kind.
SURE_SPIRAL, SURE_ROUND = 0.7, 0.7
#: The atlas's width (to 26 magnitudes) over HyperLEDA's (to 25), the middle one of 67,807.
WIDER = 1.6
ELLIPSES = "select sga_id, pgc, glon, glat, ra, dec, d26, pa, ba, morphtype from sga2020.ellipse"


def judged(votes: dict[str, np.ndarray]) -> np.ndarray:
    """The answers that more than half of people would give, as rows of ``FACE``."""
    out = np.zeros(len(votes["disk_edge_on_yes"]), FACE)
    real = votes["smooth_or_featured_artifact"] < 0.3
    disc = real & (votes["smooth_or_featured_featured_or_disk"] > 0.5)
    face_on = disc & (votes["disk_edge_on_yes"] < 0.5)
    armed = face_on & (votes["has_spiral_arms_yes"] > 0.5)
    asked = {"arms": armed, "wound": armed, "bar": face_on, "bulge": face_on, "merging": real}
    for q, columns in QUESTIONS.items():
        share = np.column_stack([votes[c] for c in columns])
        top = share.max(axis=1)
        yes = asked[q] & (top > 0.5)
        out[q] = np.where(yes, share.argmax(axis=1) + 1, 0)
        out[q + "_sure"] = np.where(yes, np.round(100 * top), 0)
    out["flags"] = np.where(real, JUDGED, 0)
    return out


def kind_judged(votes: dict[str, np.ndarray], flat: np.ndarray) -> np.ndarray:
    """Kinds as in ``shapes.bin``, 0 where the program is not sure. ``flat`` is short over long."""
    real = votes["smooth_or_featured_artifact"] < 0.3
    disc = votes["smooth_or_featured_featured_or_disk"] > 0.5
    arms = (votes["disk_edge_on_yes"] < 0.5) & (votes["has_spiral_arms_yes"] > SURE_SPIRAL)
    spiral = np.where(votes["bar_strong"] > 0.5, 4, 3)
    # A smooth galaxy that looks thin may be a disc from its edge, so only roundish ones count.
    round_one = (votes["smooth_or_featured_smooth"] > SURE_ROUND) & (flat > 0.6)
    return np.where(real & disc & arms, spiral, np.where(real & round_one, 1, 0))


class Atlas:
    def __init__(self, ellipses: list[dict[str, str]], zoo: list[dict[str, str]]):
        def column(name: str) -> np.ndarray:
            return np.array([float(r[name] or "nan") for r in ellipses])

        self.pgc = np.maximum(column("pgc"), 0).astype(int)  # 0: it has no such number
        self.width, self.flat = column("d26"), column("ba")
        self.axis = space.disc_normal(
            column("ra"), column("dec"), column("pa"), -np.log10(self.flat)
        )
        self.kind = np.array([space.kind_of(r["morphtype"]) for r in ellipses])
        self.stage = np.array(
            [space.stage_of(r["morphtype"], "") if k in (3, 4) else 0
             for r, k in zip(ellipses, self.kind, strict=True)]
        )  # fmt: skip
        row = {r["sga_id"]: i for i, r in enumerate(zoo)}
        order = [row[r["sga_id"]] for r in ellipses]
        names = [c for c in zoo[0] if c not in ("sga_id", "random_id")]
        votes = {c: np.array([float(r[c]) for r in zoo])[order] for c in names}
        self.faces, self.guess = judged(votes), kind_judged(votes, self.flat)
        self.sky = cKDTree(space.direction(column("glon"), column("glat")))

    def at(self, rows: np.ndarray) -> np.ndarray:
        """Which galaxy of the atlas each of our galaxies is, or -1."""
        apart, which = self.sky.query(space.direction(*space.decode(rows)[:2]))
        return np.where(np.degrees(apart) * 3600 < NEAR_ARCSEC, which, -1)


def undone(shapes: np.ndarray, faces: np.ndarray) -> np.ndarray:
    """The shapes without what an earlier run of this step put in."""
    out = shapes.copy()
    out[faces["flags"] & (KIND_LISTED | KIND_JUDGED) > 0, 4] = 0
    out[faces["flags"] & WIDTH_HERE > 0] = 0
    return out


def improved(rows: np.ndarray, shapes: np.ndarray, atlas: Atlas) -> tuple[np.ndarray, np.ndarray]:
    """(shapes, faces) for galaxies at ``rows``, with all that the atlas knows of them."""
    out, faces = shapes.copy(), np.zeros(len(rows), FACE)
    which = atlas.at(rows)
    here = np.flatnonzero(which >= 0)
    i = which[here]
    faces[here] = atlas.faces[i]
    ly = space.decode(rows)[2][here]
    radius = ly * np.radians(atlas.width[i] / 60) / 2 / WIDER
    # Kind 11 is a small round dwarf that neighbours.py shaped on purpose: left as it is.
    special = out[here, 4] == 11
    gap = (out[here, 3] == 0) & (radius < WIDEST_LY) & (out[here, 4] == 0)
    size = np.clip(np.round(20 * np.log10(np.maximum(radius, 100) / 100)), 1, 127)
    out[here[gap], 3] = size[gap]
    faces["flags"][here[gap]] |= WIDTH_HERE
    tilt = (out[here, 3] > 0) & ~special & np.isfinite(atlas.axis[i]).all(axis=1)
    out[here[tilt], :3] = np.round(atlas.axis[i[tilt]] * 127)
    faces["flags"][here[tilt]] |= TILT_HERE
    for kinds, stage, flag in (
        (atlas.kind, atlas.stage, KIND_LISTED),
        (atlas.guess, np.where(atlas.guess > 2, 4, 0), KIND_JUDGED),
    ):
        new = (out[here, 4] == 0) & (kinds[i] > 0) & (out[here, 3] > 0)
        out[here[new], 4] = 10 * kinds[i[new]] + stage[i[new]]
        faces["flags"][here[new]] |= flag
    return out, faces


def set_known(rows: np.ndarray, shapes: np.ndarray, faces: np.ndarray) -> None:
    """Turn the discs of ``KNOWN_DISCS`` as they were measured, and say so in the flags."""
    sky = cKDTree(space.direction(*space.decode(rows)[:2]))
    for name, (ra, dec, tilt, near) in KNOWN_DISCS.items():
        axis = space.disc_axis(ra, dec, near + 90, np.cos(np.radians(tilt)))
        apart, row = sky.query(space.direction(*space.in_our_axes(np.array([[ra, dec, 0]]))[0, :2]))
        if np.degrees(apart) > 0.05 or shapes[row, 3] == 0:
            raise ValueError(f"no galaxy with a width where {name} should be")
        shapes[row, :3] = np.round(axis * 127)
        faces["flags"][row] = faces["flags"][row] & ~np.uint8(TILT_HERE) | SIDE_KNOWN


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--space", type=Path, default=Path("web/public/data/space"))
    p.add_argument("--cache", type=Path, required=True)
    a = p.parse_args(argv)
    keep: Callable = keeper(a.cache)
    ellipses = keep("siena", lambda: datalab.query(ELLIPSES), ELLIPSES)
    zoo = keep("siena_zoobot", lambda: datalab.query("select * from sga2020.zoobot"))
    if len(ellipses) != 383_620 or len(zoo) != len(ellipses):
        raise ValueError(f"the atlas has 383,620 galaxies, not {len(ellipses)} and {len(zoo)}")
    atlas = Atlas(ellipses, zoo)

    def read(name: str, kind: str | np.dtype, wide: int = 1) -> np.ndarray:
        rows = np.fromfile(a.space / name, kind)
        return rows.reshape(-1, wide) if wide > 1 else rows

    named, cosmos = read("galaxies.bin", "<u2", 3), read("cosmos.bin", "<u2", 3)
    shapes, who = read("shapes.bin", np.int8, 5), read("cosmos-who.bin", WHO)
    points = read("cosmos-shapes.bin", np.int8, 5)
    if (a.space / "faces.bin").exists():
        shapes = undone(shapes, read("faces.bin", FACE))
    before = read("cosmos-faces.bin", FACE) if (a.space / "cosmos-faces.bin").exists() else []
    if len(before) == len(points):  # else galaxyshapes.py has made the points anew
        points = undone(points, before)
        who, points = who[points[:, 3] > 0], points[points[:, 3] > 0]

    shapes, faces = improved(named, shapes, atlas)
    set_known(named, shapes, faces)
    # Points that the atlas has and HyperLEDA's old list had not. One point to a galaxy.
    which = atlas.at(cosmos)
    which[who["row"]] = -1
    which[~not_named(cosmos, named)] = -1
    known = np.isin(atlas.pgc, who["pgc"]) & (atlas.pgc > 0)
    have = atlas.at(cosmos[who["row"]])
    known[have[have >= 0]] = True
    which[(which >= 0) & known[which]] = -1
    _, first = np.unique(which, return_index=True)
    new = np.sort(first[which[first] >= 0])
    who = np.concatenate([who, np.rec.fromarrays([new, atlas.pgc[which[new]]], dtype=WHO)])
    points = np.concatenate([points, np.zeros((len(new), 5), np.int8)])
    order = np.argsort(who["row"])
    who, points = who[order], points[order]
    points, point_faces = improved(cosmos[who["row"]], points, atlas)
    good = points[:, 3] > 0
    who, points, point_faces = who[good], points[good], point_faces[good]

    for name, rows in (
        ("shapes.bin", shapes), ("faces.bin", faces), ("cosmos-who.bin", who),
        ("cosmos-shapes.bin", points), ("cosmos-faces.bin", point_faces),
    ):  # fmt: skip
        rows.tofile(a.space / name)
    legend = {
        "format": "star-search-faces", "version": 1, "credits": CREDITS,
        "bytes": list(FACE.names), "answers": {
            "arms": ["1", "2", "3", "4", "more than 4"], "wound": ["tight", "medium", "loose"],
            "bar": ["none", "weak", "strong"],
            "bulge": ["none", "small", "moderate", "large", "dominant"],
            "merging": ["no", "a little disturbed", "much disturbed", "merging"],
        },
        "flags": {
            "judged": JUDGED, "kind_from_atlas": KIND_LISTED, "kind_judged": KIND_JUDGED,
            "width_from_atlas": WIDTH_HERE, "tilt_from_atlas": TILT_HERE,
            "near_side_known": SIDE_KNOWN,
        },
    }  # fmt: skip
    (a.space / "faces.json").write_text(json.dumps(legend, indent=1) + "\n", encoding="utf-8")
    for name, s, f in (("named", shapes, faces), ("points", points, point_faces)):
        said = {q: int((f[q] > 0).sum()) for q in QUESTIONS}
        flags = [int((f["flags"] & b > 0).sum()) for b in (1, 2, 4, 8, 16, 32)]
        print(f"{name}: {(s[:, 3] > 0).sum():,} of {len(s):,} with a shape, "
              f"{(s[:, 4] > 0).sum():,} with a kind; flags {flags}; {said}")  # fmt: skip
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
