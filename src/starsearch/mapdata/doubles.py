"""Double stars whose orbit somebody has measured: who circles whom, how, and where they stand.

Study tier: SUPPORTING

Approach and trade-offs:
    The Sixth Catalog of Orbits of Visual Binary Stars (US Naval Observatory) lists the orbits of
    pairs that astronomers can see apart, some watched for two hundred years. For each star of
    our map with a well-known orbit (grades 1 to 3 of 5) we write down that ellipse, turned into
    two directions in space, and what the other star is like. Of a star with several partners we
    keep the brightest one: one circle can be understood at a glance, three cannot.
    Sizes on the sky become true sizes with the distance on our own map. That can be checked:
    by Kepler's third law, size and time give the weight of the two stars together. A pair that
    would weigh less than a third of the Sun or more than 150 Suns is left out, and so is one in
    which the second star alone would usually weigh more than both: there the distance or the
    orbit must be wrong.
    Which end of the orbit is nearer to us only the stars' speeds can tell, and the catalogue
    marks that for seven of its 4,000 orbits. For the others the mirror image fits as well, and we
    draw one of the two.
    The heat of a partner that is not on our map follows from its brightness, by the table of
    ordinary stars that we use elsewhere (Mamajek). That is a good guess for most and a bad one
    for a giant, so a partner about as bright as the first star gets the first star's heat.
    Two white dwarfs, whose brightness says nothing of the kind, and the partner of Polaris have
    papers of their own.

    The same orbits mend places on the map. Three stars had been given the exact place of their
    partner by the list they come from, and for a pair whose distances were measured one by one
    the error in depth is often larger than the orbit. Where both stars are on the map, the
    second one now stands where the orbit puts it at the start of 2027, beside the first.

Usage::

    python -m starsearch.mapdata.doubles --data web/public/data --cache DIR
"""

from __future__ import annotations

import argparse
import json
import re
from collections import Counter
from pathlib import Path

import numpy as np
from astropy import units as u
from astropy.coordinates import SkyCoord

from starsearch.data.http import fetch
from starsearch.mapdata import spectral_type
from starsearch.mapdata.build import NOTICE, keeper
from starsearch.mapdata.measured import orbit_axes
from starsearch.mapdata.starheat import FROM_HEAT, SUN_TEFF_K, Table

ORBITS_URL = "https://crf.usno.navy.mil/data_products/WDS/orb6/orb6orbits.txt"
CREDIT = (
    "Orbits of double stars: Sixth Catalog of Orbits of Visual Binary Stars. This research has "
    "made use of the Washington Double Star Catalog maintained at the U.S. Naval Observatory."
)
#: Orbits of worse grades are first sketches. 61 Cygni goes round too slowly for a better one.
WORST, ALSO = 3, {104214}
WEIGHTS = (0.3, 150.0)
DAYS = {"m": 1 / 1440, "h": 1 / 24, "d": 1.0, "y": 365.25, "c": 36525.0}
#: The start of 2027, in days since 2000.
TODAY = 27 * 365.25
#: Partners somebody measured by themselves: heat and width in Suns. The white dwarfs of Sirius
#: (Bond and others 2017, ApJ 840, 70) and Procyon (2015, ApJ 813, 106), and the ordinary star
#: beside Polaris (Evans and others 2008, AJ 136, 1137: type F6, whose usual values these are).
OWN = {32349: (25_369, 0.0081), 37279: (7_740, 0.0123), 11767: (6_340, 1.36)}
#: A second star whose place on our map was so wrong that the search below would miss it.
THIS_ONE = {84709: 2_000_248}
#: A pair that shares one row of the first list, where the orbit is not known: seconds of arc
#: east and north from the first star to the second, by the places in Gaia DR3 (LTT 1445: sources
#: 5153091836072107136 and 5153091836072107008). How deep it stands is not known.
APART = {2_000_228: (14101, -5.09, 5.10)}
CHANGED = (
    "ra_deg", "dec_deg", "glon_deg", "glat_deg", "dist_pc", "dist_lo_pc", "dist_hi_pc",
    "teff_k", "teff_source", "radius_rsun", "radius_factor", "radius_source", "lum_lsun",
    "lum_factor", "lum_source",
)  # fmt: skip
#: White dwarfs on our map whose heat and width were unknown: their name, and the paper.
NAMED = {32349: ("Sirius B", "Bond et al. 2017"), 37279: ("Procyon B", "Bond et al. 2015")}


def value(text: str) -> float | None:
    found = re.search(r"-?\d*\.?\d+", text)
    return float(found.group()) if found else None


def day(number: float, unit: str) -> float:
    """A closest approach, in days since noon on 1 January 2000."""
    if unit == "d":
        return number - 51_545.0
    if unit == "m":
        return number - 51_544.5
    return (number * (100 if unit == "c" else 1) - 2000.0) * 365.25


def read(text: str) -> list[dict]:
    """The orbits of partners of a first star, as the catalogue has them."""
    out = []
    for line in text.splitlines():
        hip = line[58:64].strip()
        parts = line[37:44].strip()
        # why: BC, or Ba,Bb, is a pair farther out that shares the first star's number.
        if len(line) < 235 or not hip.isdigit() or not re.fullmatch(r"(A[a-z0-9]*,?.*)?", parts):
            continue
        fields = {
            "period": line[80:92], "size": line[105:114], "tilt": line[125:134],
            "node": line[143:153], "at": line[162:175], "squash": line[187:196],
            "turn": line[205:214], "grade": line[233:235], "bright": line[73:80],
        }  # fmt: skip
        n = {k: value(v) for k, v in fields.items()}
        if None in n.values() or line[92] not in DAYS or line[114] not in "am":
            continue
        out.append({
            "hip": int(hip), "parts": parts, "days": n["period"] * DAYS[line[92]],
            "arcsec": n["size"] / (1000 if line[114] == "m" else 1), "tilt": n["tilt"],
            "node": n["node"], "nearest": day(n["at"], line[174]),
            "squash": n["squash"], "turn": n["turn"], "grade": int(n["grade"]),
            "first": value(line[66:73]), "bright": n["bright"], "by": line[237:246].strip(),
        })  # fmt: skip
    return out


def ordinary(text: str) -> np.ndarray:
    """Mamajek's table of dwarfs: true V, heat, bolometric correction and weight in Suns, bright
    to faint."""
    rows = []
    for line in text.splitlines():
        p = line.split()
        if len(p) >= 12 and re.fullmatch(r"[OBAFGKM]\d+(?:\.\d+)?V", p[0]):
            v, t, bc, suns = value(p[7]), value(p[1]), value(p[3]), value(p[-2])
            if None not in (v, t, bc, suns) and "..." not in (p[7], p[3], p[-2]):
                rows.append((v, t, bc, suns))
    table = np.array(sorted(rows))
    if len(table) < 40:
        raise ValueError("the dwarf table did not parse")
    return table


def beside(orbit: dict, days: float) -> np.ndarray:
    """From the first star to the second, in AU, in the Milky Way's axes."""
    e = orbit["squash"]
    mean = 2 * np.pi * (((days - orbit["nearest"]) / orbit["days"]) % 1.0)
    angle = np.pi if e > 0.8 else mean
    for _ in range(60):
        angle -= (angle - e * np.sin(angle) - mean) / (1 - e * np.cos(angle))
    along, across = np.cos(angle) - e, np.sqrt(1 - e * e) * np.sin(angle)
    p, q = np.array(orbit["axes"])
    return orbit["au"] * (along * p + across * q)


def partner(first: dict, v: float, far: float, heat: float, table: np.ndarray) -> list[float]:
    """Heat, light, width and usual weight of a second star, all but the heat in Suns."""
    if first["hip"] in OWN:
        kelvin, width = OWN[first["hip"]]
        return [kelvin, width**2 * (kelvin / SUN_TEFF_K) ** 4, width, 0.0]
    ones = [10 ** (-0.4 * m) for m in (first["first"], first["bright"]) if m is not None]
    # why: a star on our map has the light of both, and the two lists do not use the same colour.
    seen = v - 2.5 * np.log10(ones[1] / sum(ones)) if len(ones) == 2 else first["bright"]
    true = seen - 5 * np.log10(far / 10)
    kelvin, bc = (float(np.interp(true, table[:, 0], table[:, k])) for k in (1, 2))
    if first["first"] is not None and first["bright"] - first["first"] < 0.5 and heat > 0:
        kelvin = heat
        bc = float(np.interp(-kelvin, -table[:, 1], table[:, 2]))
    light = 10 ** (-0.4 * (true + bc - 4.74))
    suns = float(np.interp(true, table[:, 0], table[:, 3]))
    return [kelvin, light, np.sqrt(light) * (SUN_TEFF_K / kelvin) ** 2, suns]


def choose(orbits: list[dict], t: Table, table: np.ndarray) -> list[dict]:
    """One orbit for each star of our map that has a good one, with true sizes."""
    rows = {int(h): row for row, h in enumerate(t["hip"]) if h}
    best: dict[int, dict] = {}
    for o in orbits:
        row = rows.get(o["hip"])
        if row is None or (o["grade"] > WORST and o["hip"] not in ALSO):
            continue
        far = float(t["dist_pc"][row])
        if t["dist_class"][row] == "unknown" or not far > 0:
            continue
        au = o["arcsec"] * far
        weight = au**3 / (o["days"] / 365.25) ** 2
        if not WEIGHTS[0] < weight < WEIGHTS[1] or not o["squash"] < 0.99:
            continue
        if o["hip"] in best and best[o["hip"]]["bright"] <= o["bright"]:
            continue
        ra, dec = float(t["ra_deg"][row]), float(t["dec_deg"][row])
        axes = orbit_axes(ra, dec, o["tilt"], o["turn"], o["node"])
        star = partner(o, float(t["mag"][row]), far, float(t["teff_k"][row]), table)
        if star[3] > weight:
            continue
        best[o["hip"]] = o | {
            "row": row, "au": au, "weight": weight, "axes": axes.tolist(), "star": star,
        }  # fmt: skip
    return [best[h] for h in sorted(best)]


def spot(t: Table, row: int) -> SkyCoord:
    return SkyCoord(
        l=float(t["glon_deg"][row]) * u.deg, b=float(t["glat_deg"][row]) * u.deg,
        distance=float(t["dist_pc"][row]) * u.pc, frame="galactic",
    )  # fmt: skip


def other(t: Table, o: dict) -> int | None:
    """The row of the second star, where our map has it: near where the orbit puts it, and
    about as bright as the catalogue says."""
    if o["hip"] in THIS_ONE:
        return int(np.flatnonzero(t["star_id"] == THIS_ONE[o["hip"]])[0])
    here = spot(t, o["row"])
    ra, dec = t["ra_deg"].astype(float), t["dec_deg"].astype(float)
    a, d = here.icrs.ra.deg, here.icrs.dec.deg
    off = np.hypot((ra - a) * np.cos(np.radians(d)), dec - d) * 3600
    near = (off < 3 * o["arcsec"] + 3) & (abs(t["mag"] - o["bright"]) < 1.3)
    near &= (t["dist_class"] != "unknown") & (abs(t["dist_pc"] / t["dist_pc"][o["row"]] - 1) < 0.1)
    near[o["row"]] = False
    found = np.flatnonzero(near)
    if len(found) == 0:
        return None
    return int(found[np.argmin(abs(t["mag"][found] - o["bright"]))])


def put(t: Table, row: int, first: int, way: np.ndarray) -> None:
    """Puts a star beside another: ``way`` in AU, in the Milky Way's axes."""
    xyz = spot(t, first).cartesian.xyz.to_value(u.pc) + way * u.AU.to(u.pc)
    new = SkyCoord(*(xyz * u.pc), representation_type="cartesian", frame="galactic").spherical
    far = new.distance.to_value(u.pc)
    share = far / float(t["dist_pc"][first])
    sky = SkyCoord(l=new.lon, b=new.lat, frame="galactic").icrs
    t["glon_deg"][row], t["glat_deg"][row] = new.lon.deg % 360, new.lat.deg
    t["ra_deg"][row], t["dec_deg"][row] = sky.ra.deg, sky.dec.deg
    for name in ("dist_pc", "dist_lo_pc", "dist_hi_pc"):
        t[name][row] = float(t[name][first]) * share


def mend(t: Table, pairs: list[dict]) -> list[int]:
    """Puts every second star that is on the map in its place. Returns their rows."""
    moved = []
    for o in pairs:
        row = other(t, o)
        o["other"] = -1 if row is None else row
        if row is not None:
            put(t, row, o["row"], beside(o, TODAY))
            moved.append(row)
            if o["hip"] in NAMED:
                name, paper = NAMED[o["hip"]]
                t.text["name"][row] = name
                kelvin, light, width, _ = o["star"]
                t["teff_k"][row], t["radius_rsun"][row], t["lum_lsun"][row] = kelvin, width, light
                t["teff_source"][row] = t["radius_source"][row] = paper
                t["radius_factor"][row], t["lum_factor"][row] = 1.02, 1.06
                t["lum_source"][row] = FROM_HEAT
    rows = {int(s): k for k, s in enumerate(t["star_id"])}
    hips = {int(h): k for k, h in enumerate(t["hip"]) if h}
    for star, (hip, east, north) in APART.items():
        if star not in rows:
            continue
        first = hips[hip]
        a, d = np.radians([float(t["ra_deg"][first]), float(t["dec_deg"][first])])
        to_north = [-np.sin(d) * np.cos(a), -np.sin(d) * np.sin(a), np.cos(d)]
        way = east * np.array([-np.sin(a), np.cos(a), 0.0]) + north * np.array(to_north)
        turned = SkyCoord(*way, representation_type="cartesian", frame="icrs").galactic
        put(t, rows[star], first, turned.cartesian.xyz.value * float(t["dist_pc"][first]))
        moved.append(rows[star])
    return moved


def shape(o: dict, ids: np.ndarray) -> list:
    """One pair as the page reads it."""
    return [
        int(ids[o["row"]]), int(ids[o["other"]]) if o["other"] >= 0 else 0,
        float(f"{o['days']:.9g}"), round(o["squash"], 5), float(f"{o['au']:.5g}"),
        round(o["nearest"], 2), [[round(x, 5) for x in a] for a in o["axes"]],
        o["grade"], o["by"], round(o["star"][0]),
        *(float(f"{x:.3g}") for x in o["star"][1:3]),
    ]  # fmt: skip


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--data", type=Path, default=Path("web/public/data"))
    p.add_argument("--cache", type=Path)
    a = p.parse_args(argv)
    keep = keeper(a.cache)
    orbits = read(keep("orbits", lambda: fetch(ORBITS_URL)[1].decode("latin-1")))
    dwarfs = keep("dwarfs", lambda: fetch(spectral_type.TABLE_URL)[1].decode("utf-8", "replace"))
    t = Table(a.data / "map" / "stars")
    pairs = choose(orbits, t, ordinary(dwarfs))
    if len(pairs) < 400:
        raise ValueError(f"{len(pairs)} pairs, not over 400: the catalogue has changed its form")
    moved = mend(t, pairs)
    t.write(CHANGED)
    text = json.dumps(t.text, ensure_ascii=False, separators=(",", ":"))
    (t.folder / "text.json").write_text(text, encoding="utf-8")
    file = {
        "format": "star-search-doubles", "version": 1, "credit": CREDIT,
        "fields": ["star", "other", "days", "squash", "au", "nearest", "axes", "grade",
                   "by", "kelvin", "light", "width"],
        "pairs": [shape(o, t["star_id"]) for o in pairs],
    }  # fmt: skip
    text = json.dumps(file, ensure_ascii=False, separators=(",", ":")) + "\n"
    (a.data / "map" / "doubles.json").write_text(text, encoding="utf-8")
    for place in (a.data / "map", t.folder):
        manifest = json.loads((place / "manifest.json").read_text("utf-8"))
        source = {"name": "Sixth Catalog of Orbits of Visual Binary Stars", "url": ORBITS_URL}
        others = [s for s in manifest["sources"] if s["name"] != source["name"]]
        manifest["sources"] = [*others, source | {"rows": len(orbits)}]
        for name in ("teff_source", "radius_source"):
            counts = Counter(t[name].tolist())
            manifest["counts"][name] = dict(sorted(counts.items()))
        text = json.dumps(manifest, indent=2) + "\n"
        (place / "manifest.json").write_text(text, encoding="utf-8")
        (place / "NOTICE.txt").write_text(NOTICE, encoding="utf-8")
    print(f"{len(pairs)} pairs, {len(moved)} second stars put in their place")
    for row in moved:
        print("  ", t.text["proper"][row] or t.text["name"][row])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
