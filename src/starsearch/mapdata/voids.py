"""The great empty regions between the galaxies: where they are and how wide.

Study tier: SUPPORTING

Approach and trade-offs:
    A void is a hole in the web of galaxies. It has no edge you could touch, so every list
    draws it by a rule of its own, and the sizes below are only as good as that rule. Three
    sources, and each row says which:

    * three famous ones, typed from the papers that measured them;
    * 24 small ones close to us (Pustilnik and others 2019), found by fitting the largest
      balls that hold no bright galaxy;
    * 805 in the part of the sky that the Sloan survey covered (Douglass and others 2023,
      found by VoidFinder), leaving out those cut off by the survey's border, since the
      missing part could be anything.

    We give each a middle and one radius: that of the ball with the same room inside. Real
    voids are lumpy, so near the rim "inside" is a matter of taste. Old papers used other values
    for how fast space expands, which stretches every distance. We turn all of them into the
    map's own scale: the Boötes void's famous 62 megaparsecs become 46.

    Then each is held against the galaxies on our map. Where they are not clearly rarer inside
    the ball than around it, the void is left out, however well known: a page that says "it is
    empty here" amid galaxies is wrong for its visitor. That drops the Hercules void, which is
    real but so far from round that a ball in its place takes in the Hercules supercluster.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
from astropy import units as u
from astropy.coordinates import FK4, SkyCoord
from astropy.cosmology import Planck18
from scipy.spatial import cKDTree

from starsearch.data import vizier
from starsearch.mapdata import density, space
from starsearch.mapdata.build import keeper
from starsearch.mapdata.deep import comoving_ly
from starsearch.mapdata.space import decode, direction

LY_PER_MPC = 3.261563777e6
SPEED_OF_LIGHT = 299_792.458  # km/s
MAP_H0 = Planck18.H0.value
TULLY = "Tully and others 2019, ApJ 880, 24"
#: In radii of the void: how much of it counts as inside, and the shell it is compared with.
INNER, SHELL = 0.7, (1.1, 1.6)
#: A void stays when it holds at most this share of what its surroundings hold.
EMPTY_ENOUGH = 0.8
PUSTILNIK = "Pustilnik and others 2019, MNRAS 482, 4329"
DOUGLASS = "Douglass and others 2023, ApJS 265, 7"
CREDITS = [
    "Voids: Tully and others 2019, ApJ 880, 24; Kirshner and others 1987, ApJ 314, 493; Kopylov "
    "and Kopylova 2002, A&A 382, 389; Pustilnik and others 2019, MNRAS 482, 4329 (VizieR "
    "J/MNRAS/482/4329); Douglass and others 2023, ApJS 265, 7 (VizieR J/ApJS/265/7).",
]
CONSTELLATIONS = {
    "And": "Andromeda", "Aqu": "Aquarius", "Aur": "Auriga", "Boo": "Boötes", "Cap": "Capricornus",
    "Cas": "Cassiopeia", "Cen": "Centaurus", "Cep": "Cepheus", "Cet": "Cetus", "Cir": "Circinus",
    "CMi": "Canis Minor", "Cnr": "Cancer", "Cyg": "Cygnus", "Dra": "Draco", "Eri": "Eridanus",
    "Her": "Hercules", "Hyd": "Hydra", "Lep": "Lepus", "Lib": "Libra", "Mon": "Monoceros",
    "Oct": "Octans", "Oph": "Ophiuchus", "Ori": "Orion", "Pav": "Pavo", "Per": "Perseus",
    "Pho": "Phoenix", "Psc": "Pisces", "Scu": "Sculptor", "Sgr": "Sagittarius", "Tau": "Taurus",
    "Tuc": "Tucana", "UMa": "Ursa Major", "Vel": "Vela", "Vir": "Virgo",
}  # fmt: skip


def ball(x: float, y: float, z: float) -> float:
    """Radius of the ball with as much room as an egg this long, wide and high."""
    return (x * y * z) ** (1 / 3) / 2


def row(name: str, sky: SkyCoord, ly: float, radius_ly: float, source: str, **more) -> dict:
    g = sky.galactic
    return {
        "name": name, "l": round(float(g.l.deg), 3), "b": round(float(g.b.deg), 3),
        "ly": float(f"{ly:.4g}"), "radius_ly": float(f"{radius_ly:.3g}"), "source": source, **more,
    }  # fmt: skip


def famous() -> list[dict]:
    """The ones with a name of their own. Numbers as printed in each paper."""
    local = np.array([22.0, -9.0, 22.0])  # Mpc, the emptiest spot; the paper names no middle
    hercules = np.array([-16.0, 53.0, 67.0])

    def supergalactic(at: np.ndarray) -> SkyCoord:
        lon, lat = np.arctan2(at[1], at[0]), np.arcsin(at[2] / np.linalg.norm(at))
        return SkyCoord(lon * u.rad, lat * u.rad, frame="supergalactic")

    def redshift(z: float) -> float:
        return float(np.ravel(comoving_ly(z))[0])

    return [
        row("Local Void", supergalactic(local), np.linalg.norm(local) * LY_PER_MPC,
            ball(69, 51, 60) * LY_PER_MPC, TULLY, kind="famous",
            note="It begins next door, at the edge of our own group of galaxies. "
            "The place given is its emptiest spot."),
        row("Hercules Void", supergalactic(hercules), np.linalg.norm(hercules) * LY_PER_MPC,
            ball(155, 104, 187) * LY_PER_MPC, TULLY, kind="famous",
            note="The place given is its emptiest spot."),
        # why B1950: a paper of 1987 that names no equinox used the one of its day.
        row("Boötes Void", SkyCoord("14h50m +46d", frame=FK4(equinox="B1950")),
            redshift(15_500 / SPEED_OF_LIGHT), 62 * 50 / MAP_H0 * LY_PER_MPC,
            "Kirshner and others 1987, ApJ 314, 493", kind="famous",
            note="Its width is the one measured in 1987, on today's scale of the universe."),
        row("Giant Void", SkyCoord("13h01m +38d45m"), redshift(0.107),
            150 * 50 / MAP_H0 * LY_PER_MPC, "Kopylov and Kopylova 2002, A&A 382, 389",
            kind="famous", note="Empty of rich clusters of galaxies, but not of galaxies."),
    ]  # fmt: skip


def near(rows: list[dict[str, str]]) -> list[dict]:
    """The small voids around us, each called after the constellations it lies behind."""
    out = []
    for r in rows:
        parts = r["Name"].strip().split("-")
        if "LV" in r["Notes"]:  # this one is the Local Void again, which we have from a better map
            continue
        where = [CONSTELLATIONS[p] for p in parts]
        words = where[0] if len(where) == 1 else ", ".join(where[:-1]) + " and " + where[-1]
        size = ball(*(float(r[f"Ext.{a}"]) for a in "XYZ"))
        sky = SkyCoord(float(r["RAJ2000"]) * u.deg, float(r["DEJ2000"]) * u.deg)
        out.append(
            row(f"Void in {words}", sky, float(r["Dist"]) * LY_PER_MPC, size * LY_PER_MPC,
                PUSTILNIK, kind="near", galaxies=int(r["NGal.tot"]))
        )  # fmt: skip
    return out


def survey(rows: list[dict[str, str]]) -> list[dict]:
    """The whole voids of the Sloan survey. Its distances are for H0 = 100."""
    h = MAP_H0 / 100
    out = []
    for r in rows:
        if r["Cosmo"].strip() != "Planck2018" or r["edge"].strip() != "0" or not r["void"].strip():
            continue
        sky = SkyCoord(float(r["RAJ2000"]) * u.deg, float(r["DEJ2000"]) * u.deg)
        far, wide = (float(r[k]) / h * LY_PER_MPC for k in ("s", "Reff"))
        out.append(row(f"Void {int(r['void'])}", sky, far, wide, DOUGLASS, kind="survey"))
    return out


def emptiness(voids: list[dict], galaxies: np.ndarray) -> np.ndarray:
    """How crowded each void is beside its surroundings: 0.2 means a fifth as many galaxies in
    the same room. The surroundings are a shell close by, so a survey that thins out with
    distance thins both alike. NaN where fewer than 10 galaxies around it leave no answer."""
    l, b, ly = decode(galaxies)  # noqa: E741
    crowd = cKDTree(direction(l, b) * ly[:, None])
    out = []
    for v in voids:
        middle = direction(v["l"], v["b"]) * v["ly"]
        inner, start, end = (
            len(crowd.query_ball_point(middle, v["radius_ly"] * k)) for k in (INNER, *SHELL)
        )
        around = (end - start) / (SHELL[1] ** 3 - SHELL[0] ** 3)
        out.append(inner / INNER**3 / around if end - start >= 10 else np.nan)
    return np.array(out)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--out", type=Path, default=Path("web/public/data/space/voids.json"))
    p.add_argument("--galaxies", type=Path, default=Path("web/public/data/space/galaxies"))
    p.add_argument("--cache", type=Path, required=True)
    a = p.parse_args(argv)
    keep = keeper(a.cache)

    def table(name: str, source: str, columns: str) -> list[dict[str, str]]:
        ask = {"-source": source, "-out": columns, "-out.max": "unlimited"}
        return keep(name, lambda: vizier.query(ask)[0], ask)

    close = "Void,Name,RAJ2000,DEJ2000,Dist,Ext.X,Ext.Y,Ext.Z,NGal.tot,Notes"
    sloan = "Cosmo,void,edge,s,RAJ2000,DEJ2000,Reff"
    voids = famous() + near(table("voids_near", "J/MNRAS/482/4329/table1", close))
    voids += survey(table("voids_sloan", "J/ApJS/265/7/table1", sloan))
    l, b, mly, _ = density.drawn(a.galaxies)  # noqa: E741
    share = emptiness(voids, space.encode(l, b, mly * 1e6))
    for v, s in zip(voids, share, strict=True):
        if s > EMPTY_ENOUGH:
            print(f"  left out: {v['name']} holds {s:.2f} of what is around it")
    # why NaN stays: too few galaxies near it to judge by means our map is empty there too.
    voids = [
        v | ({} if np.isnan(s) else {"crowd": round(float(s), 2)})
        for v, s in zip(voids, share, strict=True)
        if not s > EMPTY_ENOUGH
    ]
    file = {"format": "star-search-voids", "version": 1, "credits": CREDITS, "voids": voids}
    text = json.dumps(file, ensure_ascii=False, separators=(",", ":"))
    a.out.write_text(text + "\n", encoding="utf-8")
    print(f"{len(voids)} voids, {len(text) // 1024} kB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
