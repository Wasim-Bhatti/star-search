"""What has been weighed: black holes near us and in other galaxies, and star clusters.

Study tier: SUPPORTING

Approach and trade-offs:
    The 3D view draws models of clusters and black holes. Without a measurement a model takes the
    usual value for its kind. This writes the measurements we could find to one small file, so
    that a model uses its own numbers wherever somebody has them, and the card can say so.

    Three lists. The black holes that Gaia's fourth release found by the wobble of a star, with the
    star's orbit. The weighed black holes of galaxies, collected by van den Bosch (2016). The width,
    age and mass of the star clusters.

    A list and our map name things differently, so galaxies are matched by place: the nearest on
    the sky within 25 seconds of arc, at a distance that agrees within a factor of 1.6. Both must
    hold, since a small galaxy often stands in front of a large one, and in a crowd the next one is
    close: with a wider net NGC 1277's famous black hole landed in NGC 1278. Where both sides
    have an NGC number, the numbers must agree as well. Clusters come from the
    same authors as our map, so there the names agree, and the place is only checked.

    Many published masses are upper limits: the lower error reaches zero. Those are left out, and so
    are the ones their collector marks as doubtful. "Lighter than" is not a weight.

    An orbit measured on the sky has a twin that is its mirror image along our line of sight. For
    the stars whose speed was measured too the choice is real; for the others it is a coin toss, and
    `sure` says which.

    One list of ages would be simpler, but none is right everywhere. Hunt & Reffert (2024) have the
    most clusters, and make the old ones half as old as everybody else does: 3.8 billion years for
    NGC 6791, where the best single study finds 8.3. So Dias and others (2021), who also used
    measured metals, go first, then Cantat-Gaudin and others (2020). Below 10 million years it is
    the other way round: both of those give clusters whose hot stars still light their birth cloud,
    such as NGC 2244, some 13 million years. There Hunt & Reffert stay.

    Two papers measured the shapes of globular clusters, and an older list has more of them. A
    shape is given only where the angle is known well and the newest paper does not contradict it.
    What we see is the shape on the sky: a cluster may be flatter than it looks, never rounder.

    How many blue stars stand among the orange giants of a globular cluster is an old count: blue
    minus red over all, for the stars that burn helium in their heart. W. E. Harris collected it
    until 2003 and then took the column out of his list, so it comes from that edition and the
    metals from the last one, of 2010.

Command line::

    python -m starsearch.mapdata.measured --out web/public/data/space/measured.json \\
        --map web/public/data --cache DIR
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import re
import urllib.parse
from pathlib import Path

import numpy as np
from astropy import units as u
from astropy.coordinates import SkyCoord

from starsearch.data import vizier
from starsearch.data.gaia import TAP_SYNC
from starsearch.data.http import fetch
from starsearch.mapdata.build import keeper
from starsearch.mapdata.deep import LY_PER_PC
from starsearch.mapdata.space import decode
from starsearch.mapdata.spoken import number

HOLES_SQL = "SELECT * FROM gaiadr4.bh_two_body_orbit"
#: Gaia counts the days of its fourth release from the middle of 2017; we count from noon on
#: 1 January 2000. why trusted: with it, Gaia BH3's closest approach falls within a day of the date
#: in its discovery paper (Gaia Collaboration 2024, A&A 686, L2), which a test holds.
GAIA_DAY_ZERO = 2_457_936.875 - 2_451_545.0
#: How far apart, in degrees and as a ratio of distances, two entries for one galaxy may lie.
SAME_PLACE, SAME_DISTANCE = 25 / 3600, 1.6
CREDITS = [
    "Black holes near us, and the orbits of their stars: Gaia Data Release 4 (ESA/Gaia/DPAC), "
    "licence CC BY-NC 3.0 IGO.",
    "Weights of black holes in galaxies: collected by van den Bosch 2016, ApJ 831, 134 (VizieR "
    "J/ApJ/831/134). Each card names who weighed it.",
    "Widths, weights and some ages of open star clusters: Hunt & Reffert 2024, A&A 686, A42 "
    "(VizieR J/A+A/686/A42), from Gaia DR3.",
    "Ages of open star clusters: Dias and others 2021, MNRAS 504, 356 (VizieR J/MNRAS/504/356), "
    "and Cantat-Gaudin and others 2020, A&A 640, A1 (VizieR J/A+A/640/A1). Trumpler 14: Itrich "
    "and others 2024, A&A 685, A100. NGC 6791: Brogaard and others 2021, A&A 649, A178.",
    "Widths and weights of globular clusters: H. Baumgardt's database, version 4, March 2023, "
    "described in Baumgardt & Hilker 2018, MNRAS 478, 1520.",
    "Shapes of globular clusters: Cruz Reyes & Anderson 2024, A&A 689, A232 (VizieR "
    "J/A+A/689/A232); Freour and others 2026, arXiv 2603.08432, CC BY 4.0; White & Shawl 1987, "
    "ApJ 317, 246, as listed by W. E. Harris.",
    "Blue and red stars, and metals, of globular clusters: Harris 1996, AJ 112, 1487, editions "
    "of 2003 (VizieR VII/202) and 2010 (physics.mcmaster.ca/~harris/mwgc.dat); NGC 6388 and NGC "
    "6441: Torelli and others 2019, A&A 629, A53.",
]
#: Who says how old an open cluster is, in the order of `age_by` in the file.
AGE_PAPERS = [
    "Dias and others 2021", "Cantat-Gaudin and others 2020", "Hunt & Reffert 2024",
    "Itrich and others 2024", "Brogaard and others 2021",
]  # fmt: skip
#: Ages from a paper on that one cluster, as a power of ten, where the lists are far apart.
#: Trumpler 14 is about 1 million years old by 717 of its light stars; the lists say 5 and 63.
#: NGC 6791 is 8.3 billion, give or take 0.3, by pairs of stars that hide each other.
OWN_AGE = {"Trumpler 14": (6.0, 3), "NGC 6791": (9.92, 4)}
#: Below this power of ten Hunt & Reffert are believed first (see above).
YOUNG = 7.0
GLOBULARS_URL = "https://people.smp.uq.edu.au/HolgerBaumgardt/globular/combined_table.txt"
#: Our names for globular clusters that the database lists under another.
ALSO_CALLED = {"BH 229": "HP 1", "BH 184": "Lynga 7", "Pal 7": "IC 1276", "E 1": "AM 1",
               "ESO 45211": "ESO 452-SC11", "ESO 28006": "ESO 280-SC06",
               "VVVCL 001": "VVV-CL001"}  # fmt: skip
HARRIS_URL = "https://physics.mcmaster.ca/~harris/mwgc.dat"
#: Blue minus red over all stars that burn helium in their heart, where Harris has no number.
#: Omega Centauri is our own sum: 8 in 100 are red (Tailo and others 2016, MNRAS 457, 4525) and
#: we take 6 for those that beat as RR Lyrae stars.
#: The other two are Torelli's 1.30 and 1.26, which count from 1 to 3.
ALSO_BLUE = {"NGC 5139": 0.8, "NGC 6388": -0.7, "NGC 6441": -0.74}
#: How much shorter the short way across is, and its error, by Freour and others 2026, table 6.
#: Only those that Cruz Reyes & Anderson measured well too.
FREOUR = {
    "NGC 104": (0.076, 0.012), "NGC 2808": (0.13, 0.007), "NGC 4590": (0.052, 0.02),
    "NGC 5053": (0.183, 0.029), "NGC 5286": (0.096, 0.009), "NGC 6205": (0.10, 0.011),
    "NGC 6341": (0.11, 0.017), "NGC 7078": (0.062, 0.018),
}  # fmt: skip
#: Clusters whose long axis lies 40 degrees and more apart in the two papers, each sure of itself.
DISPUTED = {"NGC 3201", "NGC 5904", "NGC 5986"}
#: A shape needs at least this many times its error, and an angle at most this error in degrees.
SHAPE_SURE, ANGLE_OFF = 3.0, 15.0
#: Flatter than this by less, a cluster is drawn round.
ROUND = 0.02


def _num(text: str | None) -> float | None:
    try:
        value = float(text or "")
    except ValueError:
        return None
    return value if np.isfinite(value) else None


def orbit_axes(ra: float, dec: float, tilt: float, turn: float, node: float) -> np.ndarray:
    """Two directions in the Milky Way's axes: towards closest approach, and a quarter turn on.

    Angles in degrees, as astronomers give them: ``node`` from north through east, ``turn`` from
    the node to closest approach, ``tilt`` 0 when we look straight down on the orbit."""
    i, w, o = np.radians([tilt, turn, node])
    north = [np.cos(w) * np.cos(o) - np.sin(w) * np.sin(o) * np.cos(i),
             -np.sin(w) * np.cos(o) - np.cos(w) * np.sin(o) * np.cos(i)]  # fmt: skip
    east = [np.cos(w) * np.sin(o) + np.sin(w) * np.cos(o) * np.cos(i),
            -np.sin(w) * np.sin(o) + np.cos(w) * np.cos(o) * np.cos(i)]  # fmt: skip
    away = [np.sin(w) * np.sin(i), np.cos(w) * np.sin(i)]
    a, d = np.radians([ra, dec])
    to_north = np.array([-np.sin(d) * np.cos(a), -np.sin(d) * np.sin(a), np.cos(d)])
    to_east = np.array([-np.sin(a), np.cos(a), 0.0])
    outward = np.array([np.cos(d) * np.cos(a), np.cos(d) * np.sin(a), np.sin(d)])
    rows = np.outer(north, to_north) + np.outer(east, to_east) + np.outer(away, outward)
    sky = SkyCoord(x=rows[:, 0], y=rows[:, 1], z=rows[:, 2], representation_type="cartesian")
    return sky.galactic.cartesian.xyz.value.T


def star_beside(colour: float, bright: float, note: str) -> tuple[float, float]:
    """Kelvin and width in Suns, from the colour and true brightness with the dust taken out."""
    if "sdB" in note:
        return 28_000.0, 0.18  # what is usual for such a stripped star: its colour says only "hot"
    c = min(max(colour, 0.0), 1.6)
    # Mucciarelli, Bellazzini & Massari 2021, A&A 653, A90, table 1: dwarfs as rich in metals as
    # the Sun. For BH2's and BH3's giants it is 20 and 100 K from what their papers measured.
    kelvin = 5040 / (0.4929 + 0.5092 * c - 0.0353 * c * c)
    light = 10 ** (-0.4 * (bright - 4.67))
    return float(kelvin), float(np.sqrt(light) * (5772 / kelvin) ** 2)


def near_holes(rows) -> list[dict]:
    """Gaia's confirmed black holes, nearest first."""
    out = []
    for r in rows:
        if r["confidence_level"] != "1":
            continue  # 100 more are candidates, and most of those are doubted by the authors
        # Gaia's own estimate of how far its parallaxes are off, for a star of this kind and place.
        plx = float(r["parallax"]) - (_num(r["tentative_parallax_bias"]) or 0.0)
        off = float(r["parallax_error"])
        suns, star, days = float(r["m2"]), float(r["m1"]), float(r["period"])
        sky = SkyCoord(float(r["ra"]) * u.deg, float(r["dec"]) * u.deg).galactic
        kelvin, wide = star_beside(
            float(r["bp_rp_dereddened"]), float(r["abs_g_mag_dereddened"]), r["notes"]
        )
        axes = orbit_axes(
            float(r["ra"]), float(r["dec"]), float(r["inclination"]),
            float(r["arg_periastron"]), float(r["pos_ascending_node"]),
        )  # fmt: skip
        out.append(
            {
                "name": r["gaia_black_hole_name"].replace("-", " "),
                "l": round(sky.l.deg, 5),
                "b": round(sky.b.deg, 5),
                "ly": float(f"{1000 / plx * LY_PER_PC:.4g}"),
                "off": round(off / plx, 3),
                "suns": round(suns, 1),
                "between": [round(float(r["m2_lower"]), 1), round(float(r["m2_upper"]), 1)],
                "star": round(star, 2),
                "kelvin": round(kelvin, -1),
                "wide": float(f"{wide:.3g}"),
                "days": float(f"{days:.5g}"),
                "squash": round(float(r["eccentricity"]), 4),
                # Kepler's third law, for the distance of the star from the hole.
                "au": float(f"{((suns + star) * (days / 365.25) ** 2) ** (1 / 3):.4g}"),
                "nearest": round(float(r["t_periastron"]) + GAIA_DAY_ZERO, 2),
                "axes": [[round(float(x), 5) for x in a] for a in axes],
                "sure": "Spectro" in r["solution_type"],
            }  # fmt: skip
        )
    return sorted(out, key=lambda h: h["ly"])


def _ngc(name: str) -> int | None:
    found = re.fullmatch(r"NGC\s*0*(\d+)", name.strip())
    return int(found[1]) if found else None


def weighed_holes(rows, refs, places, names: list[str]) -> list[list]:
    """[row of our galaxy, Suns, share it may be off, who weighed it], for each we can match.

    ``places`` is our galaxies' longitude, latitude and distance, and ``names`` their names."""
    who = {
        # why the other end: one paper was not out when the list was made, so it has no year.
        r["Ref"]: r["Auth"].replace(" et al.", " and others")
        + (f" {r['BibCode'][:4]}" if r["BibCode"] else ", in van den Bosch 2016")
        for r in refs
    }
    good = []
    for r in rows:
        log, low = _num(r["logBHMass"]), _num(r["e_logBHMass"])
        if r["f_Name"] == "1" or not log or low is None or log - low < 1 or not r["_RA"]:
            continue
        good.append(r)
    sky = SkyCoord([float(r["_RA"]) for r in good] * u.deg, [float(r["_DE"]) for r in good] * u.deg)
    lon, lat, ly = places
    idx, gap, _ = sky.galactic.match_to_catalog_sky(
        SkyCoord(lon * u.deg, lat * u.deg, frame="galactic")
    )
    best: dict[int, tuple[float, list]] = {}
    for r, i, d in zip(good, idx.tolist(), gap.deg.tolist(), strict=True):
        ratio = float(r["Dist"]) * 1e6 * LY_PER_PC / ly[i]
        theirs, ours = _ngc(r["Name"]), _ngc(names[i])
        if d > SAME_PLACE or not 1 / SAME_DISTANCE < ratio < SAME_DISTANCE:
            continue
        if None not in (theirs, ours) and theirs != ours:
            continue
        if i in best and best[i][0] <= d:
            continue
        off = 10 ** max(float(r["E_logBHMass"]), float(r["e_logBHMass"])) - 1
        first = r["Refs"].replace(";", ",").split(",")[0].strip()
        suns = float(f"{10 ** float(r['logBHMass']):.3g}")
        best[i] = (d, [i, suns, round(off, 2), who.get(first, "van den Bosch 2016")])
    return [best[i][1] for i in sorted(best)]


def column(names: list[str], listed: dict[str, dict], key: str) -> list:
    """One value per cluster in the order of our map, 0 where nobody knows."""
    return [listed.get(n, {}).get(key) or 0 for n in names]


def open_listed(rows) -> dict[str, dict]:
    def one(r) -> dict:
        half, mass, off = _num(r["r50pc"]), _num(r["MassTot"]), _num(r["e_MassTot"])
        sound = mass is not None and off is not None and off < mass
        return {
            "half": round(half * LY_PER_PC, 1) if half else 0,
            "age": round(_num(r["logAge50"]) or 0, 2),
            "suns": float(f"{mass:.2g}") if sound else 0,
        }

    return {r["Name"].replace("_", " "): one(r) for r in rows}


def aged(names, dias, cantat, hunt: dict[str, dict]) -> tuple[list[float], list[int]]:
    """The age of each cluster as a power of ten, and the row of AGE_PAPERS it is from."""
    lists = [
        {r["Cluster"].replace("_", " "): _num(r["logage"]) for r in dias},
        {r["Cluster"].replace("_", " "): _num(r["AgeNN"]) for r in cantat},
        {name: r["age"] for name, r in hunt.items()},
    ]
    ages, by = [], []
    for n in names:
        order = (2, 0, 1) if 0 < (lists[2].get(n) or 0) < YOUNG else (0, 1, 2)
        found = OWN_AGE.get(n) or next(((lists[k][n], k) for k in order if lists[k].get(n)), (0, 0))
        ages.append(round(found[0], 2))
        by.append(found[1])
    return ages, by


def database_name(ours: str) -> str:
    """Our name of a globular cluster as Baumgardt's database spells it, with spaces."""
    n = ALSO_CALLED.get(ours, ours)
    for long, short in (("Palomar", "Pal"), ("Terzan", "Ter"), ("Djorg", "Djor")):
        n = n.replace(long, short)
    return n


def globular_listed(text: str) -> dict[str, dict]:
    """Baumgardt's table. Ages are not in it; the view uses 12 billion years for all of them."""
    head = next(x for x in text.splitlines() if x.startswith("# Cluster"))
    if head.split()[10:21] != "Mass DM V Delta_V M/L_V DM/L rc rh,l rh,m rt rho_c".split():
        raise ValueError("the columns of the globular clusters have changed")
    out = {}
    for line in text.splitlines():
        if line.startswith("#") or not line.strip():
            continue
        r = line.split()
        out[r[0].replace("_", " ")] = {
            "suns": float(f"{float(r[9]):.2g}"),
            "core": round(float(r[15]) * LY_PER_PC, 2),
            "half": round(float(r[16]) * LY_PER_PC, 1),
        }
    return out


def harris_name(theirs: str) -> str:
    """A cluster of Harris's list as Baumgardt's database spells it."""
    also = {"1636-283": "ESO 452-SC11", "ESO-SC06": "ESO 280-SC06", "ESO280-SC06": "ESO 280-SC06",
            "2MS-GC01": "2MASS-GC01", "2MS-GC02": "2MASS-GC02"}  # fmt: skip
    return also.get(theirs, theirs.replace("Terzan", "Ter").replace("Djorg", "Djor"))


def with_metals(text: str) -> dict[str, float]:
    """[Fe/H] from the second part of Harris's list: {cluster: power of ten beside the Sun}."""
    part = text.split("Part II:")[1].split("Part III:")[0]
    head = next(x for x in part.splitlines() if x.lstrip().startswith("ID"))
    if head.split()[1] != "[Fe/H]":
        raise ValueError("the columns of Harris's list have changed")
    rows = re.finditer(r"^ (\S.{10}) +(-?\d\.\d\d) +\d+ ", part, re.MULTILINE)
    return {harris_name(m[1].strip()): float(m[2]) for m in rows}


def blue_or_red(rows) -> dict[str, float]:
    """-1 where all the stars that burn helium are red, 1 where all are blue."""
    return {harris_name(r["ID"]): _num(r["HBR"]) for r in rows if r["HBR"]} | ALSO_BLUE


def shaped(sizes, angles) -> dict[str, dict]:
    """How flat a globular cluster looks, and how it lies: {name: {flat, turn}}.

    `flat` is 1 minus short over long. `turn` is the angle of the long axis in degrees, from
    galactic north towards growing galactic longitude, 0 to 180."""

    def short(name: str) -> str:
        return re.sub(r"^(NGC \d+) .*", r"\1", name.replace("_", " "))

    angle = {short(r["Cluster"]): (_num(r["PA"]), _num(r["e_PA"])) for r in angles}
    out = {}
    for r in sizes:
        n = short(r["Cluster"])
        flat, off, old = _num(r["e"]), _num(r["e_e"]), _num(r["eH10"])
        way, way_off = angle.get(n, (None, None))
        if None in (flat, off, way, way_off) or n in DISPUTED:
            continue
        if flat < SHAPE_SURE * off or way_off > ANGLE_OFF:
            continue
        # why not their own number first: it comes out at half of what the two others find, for
        # Omega Centauri 0.06 against 0.17. Its angles agree with theirs, and with how they turn.
        flat = FREOUR[n][0] if n in FREOUR else flat if old is None else old
        if flat < ROUND:
            continue
        here = SkyCoord(float(r["_RA"]) * u.deg, float(r["_DE"]) * u.deg)
        # The paper counts from east towards north. Astronomers count from north towards east.
        there = here.directional_offset_by((90 - way) * u.deg, 0.01 * u.deg).galactic
        turn = here.galactic.position_angle(there).deg % 180
        out[n] = {"flat": round(flat, 3), "turn": round(turn, 1) % 180}
    return out


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--map", type=Path, required=True, help="the site's data folder")
    parser.add_argument("--cache", type=Path, required=True, help="where downloads are kept")
    args = parser.parse_args(argv)
    keep = keeper(args.cache)

    def table(name: str, source: str, columns: str = "**") -> list[dict[str, str]]:
        ask = {"-source": source, "-out": columns, "-out.max": "unlimited"}
        return keep(name, lambda: vizier.query(ask), ask)[0]

    question = {"REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "csv", "QUERY": HOLES_SQL}
    url = f"{TAP_SYNC}?{urllib.parse.urlencode(question)}"
    answer = keep("gaia_holes", lambda: fetch(url, timeout=300, retries=3)[1], url)
    near = near_holes(csv.DictReader(io.StringIO(answer.decode("utf-8"))))

    names = json.loads((args.map / "deep" / "names.json").read_text(encoding="utf-8"))
    galaxies = np.fromfile(args.map / "space" / "galaxies.bin", dtype="<u2").reshape(-1, 3)
    holes = weighed_holes(
        table("hole_masses", "J/ApJ/831/134/table2"),
        table("hole_refs", "J/ApJ/831/134/refs"),
        decode(galaxies),
        names["galaxies"],
    )
    names_open = [number("clusters", n) for n in names["clusters"]]
    hunt = open_listed(
        table("cluster_masses", "J/A+A/686/A42/clusters", "Name,r50pc,logAge50,MassTot,e_MassTot")
    )
    ages, by = aged(
        names_open,
        table("cluster_ages_dias", "J/MNRAS/504/356/table12", "Cluster,logage"),
        table("cluster_ages_cantat", "J/A+A/640/A1/table1", "Cluster,AgeNN"),
        hunt,
    )
    clusters = {
        "half": column(names_open, hunt, "half"), "age": ages, "age_by": by,
        "suns": column(names_open, hunt, "suns"),
    }  # fmt: skip
    text = keep("globulars_2023", lambda: fetch(GLOBULARS_URL, timeout=120, retries=2)[1], "")
    balls = globular_listed(text.decode("utf-8"))
    shapes = shaped(
        table("globular_shapes", "J/A+A/689/A232/tablea1"),
        table("globular_angles", "J/A+A/689/A232/tablea3"),
    )
    names_old = [number("globulars", n) for n in names["globulars"]]
    in_list = [database_name(n) for n in names_old]
    print(
        "not in the database:",
        [n for n, d in zip(names_old, in_list, strict=True) if d not in balls],
    )
    globulars = {k: column(in_list, balls, k) for k in ("half", "core", "suns")}
    globulars |= {k: column(names_old, shapes, k) for k in ("flat", "turn")}
    globulars["age"] = [0] * len(names_old)
    # A zero is a measurement here, so what nobody knows is null.
    blue = blue_or_red(table("globular_blue", "VII/202/catalog", "ID,HBR"))
    list_2010 = keep("harris_2010", lambda: fetch(HARRIS_URL, timeout=120, retries=2)[1], "")
    metals = with_metals(list_2010.decode("latin-1"))
    globulars |= {
        "blue": [blue.get(n) for n in in_list],
        "metals": [metals.get(n) for n in in_list],
    }
    print("in Harris only:", sorted((set(blue) | set(metals)) - set(in_list)))
    print("near", len(near), "galaxies", len(holes), "shapes", sum(map(bool, globulars["flat"])))
    for name, c in (("clusters", clusters), ("globulars", globulars)):
        print(
            name,
            {k: sum(1 for x in v if x not in (0, None)) for k, v in c.items()},
            "of",
            len(c["half"]),
        )
    out = {
        "format": "star-search-measured", "version": 1, "credits": CREDITS,
        "near": near, "galaxies": holes, "age_papers": AGE_PAPERS,
        "clusters": clusters, "globulars": globulars,
    }  # fmt: skip
    args.out.write_text(
        json.dumps(out, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
