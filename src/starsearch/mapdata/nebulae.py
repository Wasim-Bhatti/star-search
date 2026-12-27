"""Clouds between the stars: glowing gas, what is left of exploded stars, and dying ones.

Study tier: SUPPORTING

Approach and trade-offs:
    A cloud gets a place on the map only if somebody measured how far it is. Most lists of clouds
    give a direction and no distance, so each kind here comes from the list that has the best
    distances: gas round hot stars from those stars' own parallaxes (Shen et al. 2025), remnants of
    supernovas from a critical collection (Ranasinghe & Leahy 2022), dying stars from Gaia's
    parallax of the star in the middle (Chornay & Walton 2021). Clouds whose distance may be
    wrong by more than 30% are left out. That loses hundreds of real things, rather than drawing
    them in the wrong place.

    What an infrared telescope sees of a cloud is often a small bright part. So the famous ones,
    a table of names below, take their size from lists made by eye on photographs (Sharpless 1959;
    Rodgers, Campbell & Whiteoak 1960). Parts of a famous cloud that a list counts one by one are
    then dropped, or the Orion Nebula would be there twice.

    What nobody has measured is null, never a usual value: the page decides what to draw then,
    and has to say so. Every number carries the source it came from.

    The order of the list is the address of each cloud on the site: famous ones first in the
    order of the table, then by kind and name. Add new famous ones at the end of the table.

Command line::

    python -m starsearch.mapdata.nebulae --out web/public/data/space/nebulae.json --cache DIR
"""

from __future__ import annotations

import argparse
import json
import re
import statistics
from pathlib import Path

from astropy import units as u
from astropy.coordinates import SkyCoord

from starsearch.data import vizier
from starsearch.mapdata.build import keeper
from starsearch.mapdata.deep import LY_PER_PC
from starsearch.mapdata.spectral_type import parse_spectral_type, teff_estimate
from starsearch.mapdata.spoken import others, spoken

#: The largest error of a distance, as a share of it, that still gets a place on the map.
MOST_OFF = 0.3
#: Two distances that differ by less than this share may belong to one cloud.
SAME_CLOUD = 0.25
#: The year that ages are counted to.
NOW = 2026

SOURCES = {
    "shen": "Shen et al. 2025, A&A 696, A67: parallaxes of the clouds' own hot stars (Gaia DR3)",
    "wise": "Anderson et al. 2014, ApJS 212, 1: size in the infrared (WISE)",
    "sharpless": "Sharpless 1959, ApJS 4, 257: largest width on photographs",
    "rcw": "Rodgers, Campbell & Whiteoak 1960, MNRAS 121, 103: size on photographs",
    "zucker": "Zucker et al. 2020, A&A 633, A51: the dust in front of and behind stars",
    "mendez": "Mendez-Delgado et al. 2022, MNRAS 510, 4436: Gaia parallaxes",
    "types": "Its hottest star in Shen et al. 2025; kelvin for its type: Martins, Schaerer & "
    "Hillier 2005, A&A 436, 1049, and from B0 on Pecaut & Mamajek 2013, ApJS 208, 9",
    "leahy": "Ranasinghe & Leahy 2022, ApJ 940, 63: collected and checked distances",
    "green": "Green 2025, JApA 46, 14: catalogue of supernova remnants, October 2024",
    "lin": "Lin et al. 2023, ApJ 952, 161: radio parallax of the Crab pulsar",
    "seen": "The year in which people saw it explode, in the name Green 2025 lists",
    "fesen": "Fesen et al. 2006, ApJ 645, 283: its knots traced back to the year 1672, +/- 18",
    "loop": "Fesen et al. 2018, MNRAS 481, 1786: 21,000 years, +/- 4,000",
    "chornay": "Chornay & Walton 2021, A&A 656, A110: Gaia EDR3 parallax and usual sizes",
    "hash": "HASH database of planetary nebulae, as listed by Chornay & Walton 2021",
}  # fmt: skip

#: Kelvin for the hottest types, O3 to O9 (Martins et al. 2005, table 1, dwarfs). From B0 on the
#: table of Pecaut & Mamajek goes on; the two differ by 24 K where they meet.
HOTTEST = {3: 44616, 4: 43419, 5: 41540, 5.5: 40062, 6: 38151, 6.5: 36826, 7: 35531, 7.5: 34419,
           8: 33383, 8.5: 32522, 9: 31524}  # fmt: skip

#: Famous gas clouds: name, other names, row of Shen et al. (or a measured distance), and where the
#: size is from: S with a Sharpless number, R with an RCW number, W with the name of the infrared
#: one (alone: the same as its row).
CLOUDS: list[tuple[str, str, str | tuple[str, float, float], str]] = [
    ("Orion Nebula", "M 42, NGC 1976", "G209.037-19.377", "S281"),
    ("Carina Nebula", "NGC 3372", "G287.524-00.735", "R53"),
    ("Lagoon Nebula", "M 8, NGC 6523", "G005.987-01.191", "S25"),
    ("Eagle Nebula", "M 16, NGC 6611", "G016.993+00.873", "S49"),
    ("Omega Nebula", "M 17, NGC 6618, Swan Nebula", "G015.097-00.729", "S45"),
    ("Trifid Nebula", "M 20, NGC 6514", "G007.015-00.271", "S30"),
    ("Rosette Nebula", "NGC 2237", "G206.316-02.103", "S275"),
    ("North America Nebula", "NGC 7000", ("zucker", 0, 0), "S117"),
    ("California Nebula", "NGC 1499", "G159.957-12.738", "S220"),
    ("Flame Nebula", "NGC 2024", "G206.466-16.349", "W"),
    ("Heart Nebula", "IC 1805", "G134.970+00.699", "S190"),
    ("Soul Nebula", "IC 1848", ("zucker", 0, 0), "S199"),
    ("IC 1396", "Elephant's Trunk Nebula", ("zucker", 0, 0), "S131"),
    ("Bubble Nebula", "NGC 7635", "G112.212+00.229", "S162"),
    ("Pacman Nebula", "NGC 281", "G123.155-06.306", "S184"),
    ("Cocoon Nebula", "IC 5146", "G094.389-05.513", "S125"),
    ("Cat's Paw Nebula", "NGC 6334", "G351.170+00.704", "R127"),
    ("Lobster Nebula", "NGC 6357", "G353.092+00.857", "S11"),
    ("Flaming Star Nebula", "IC 405", "G172.080-02.258", "S229"),
    ("Running Chicken Nebula", "IC 2944", "G294.793-01.330", "R62"),
    ("Crescent Nebula", "NGC 6888", ("mendez", 1.67, 0.04), "S105"),
    ("Thor's Helmet", "NGC 2359", ("mendez", 4.12, 0.47), "S298"),
    ("NGC 3603", "", ("mendez", 7.02, 0.10), "WG291.614-00.525"),
    ("NGC 2264", "Cone Nebula, Christmas Tree Cluster", "G202.968+02.083", "S273"),
    ("Lambda Orionis Ring", "Sh 2-264", "G195.335-12.122", "S264"),
    ("NGC 7538", "", "G111.558+00.804", "S158"),
]
#: What Zucker et al. call those of the clouds above that have no hot star with a parallax.
DUST = {"North America Nebula": "North_America", "Soul Nebula": "W5", "IC 1396": "IC1396"}
#: Famous remnants, by their place in Green's list.
REMNANTS = [
    ("Crab Nebula", "M 1, NGC 1952", "G184.6-5.8"),
    ("Cassiopeia A", "", "G111.7-2.1"),
    ("Veil Nebula", "Cygnus Loop", "G74.0-8.5"),
    ("Tycho's Supernova", "SN 1572", "G120.1+1.4"),
    ("Kepler's Supernova", "SN 1604", "G4.5+6.8"),
    ("SN 1006", "", "G327.6+14.6"),
    ("Vela Supernova Remnant", "", "G263.9-3.3"),
    ("Jellyfish Nebula", "IC 443", "G189.1+3.0"),
    ("Simeis 147", "Spaghetti Nebula", "G180.0-1.7"),
    ("3C 58", "", "G130.7+3.1"),
    ("W44", "", "G34.7-0.4"),
]
#: Remnants whose year in Green's list is no longer believed, by their place in it.
#: why: 3C 58 was long tied to the explosion seen in 1181. Its gas moves as if it were far older,
#: and Ritter et al. 2021 (ApJL 918, L33) found a better match, Pa 30. So it gets no age.
DOUBTED = {"G130.7+3.1"}
#: Famous dying stars, by the name in the list.
DYING = [
    ("Ring Nebula", "M 57", "NGC 6720"),
    ("Helix Nebula", "", "NGC 7293"),
    ("Dumbbell Nebula", "M 27", "NGC 6853"),
    ("Cat's Eye Nebula", "", "NGC 6543"),
    ("Southern Ring Nebula", "", "NGC 3132"),
    ("Owl Nebula", "M 97", "NGC 3587"),
    ("Saturn Nebula", "", "NGC 7009"),
    ("Eskimo Nebula", "", "NGC 2392"),
    ("Ghost of Jupiter", "", "NGC 3242"),
    ("Blue Snowball Nebula", "", "NGC 7662"),
    ("Skull Nebula", "", "NGC 246"),
    ("Bow Tie Nebula", "", "NGC 40"),
]


def _num(text: str | None) -> float | None:
    try:
        return float(text or "")
    except ValueError:
        return None


def _entry(name, also, kind, l, b, kpc, off, size, sources, **more) -> dict:  # noqa: E741
    """One cloud. `size` is the long and the short way across, in minutes of arc, or None."""
    long, short = size
    out = {
        "name": name, "also": also, "kind": kind, "l": round(l % 360, 4), "b": round(b, 4),
        "ly": float(f"{kpc * 1000 * LY_PER_PC:.4g}"), "off": round(off, 3),
        "long": None if long is None else float(f"{long:.3g}"),
        "short": None if short is None else float(f"{short:.3g}"),
        "turn": None, "age": None, "shell": None, "kelvin": None,
    }  # fmt: skip
    out |= more
    out["from"] = {k: v for k, v in sources.items() if out[k] is not None}
    return out


def temperatures(rows) -> list[tuple[float, float]]:
    """(type as one number, kelvin), hottest first, as `teff_estimate` wants them."""
    cooler = [(parse_spectral_type(r["SpT"]), _num(r["Teff"])) for r in rows]
    return [(float(k), float(v)) for k, v in HOTTEST.items()] + sorted(
        (t, k) for t, k in cooler if t is not None and k is not None and t >= 10
    )


def _middle(wise: str) -> tuple[float, float]:
    """The place that a name such as G209.037-19.377 says."""
    m = re.fullmatch(r"G(\d+\.\d+)([+-]\d+\.\d+)", wise)
    if m is None:
        raise ValueError(f"{wise} is not a name we can read")
    return float(m.group(1)), float(m.group(2))


def _apart(a: dict, l: float, b: float) -> float:  # noqa: E741
    one = SkyCoord(a["l"] * u.deg, a["b"] * u.deg, frame="galactic")
    two = SkyCoord(l * u.deg, b * u.deg, frame="galactic")
    return float(one.separation(two).deg)


def cloud_name(listed: str, wise: str) -> tuple[str, str]:
    """A name to show, from the several that a list strings together, and the catalogue's own."""
    words = [w.strip() for w in listed.split(";")]
    for pattern, shown in (
        (r"(M|NGC|IC) ?(\d+)", r"\1 \2"),
        (r"S(\d+)", r"Sh 2-\1"),
        (r"RCW ?(\d+)", r"RCW \1"),
        (r"W(\d+)", r"W\1"),
    ):
        for w in words:
            if re.fullmatch(pattern, w):
                return re.sub(pattern, shown, w), f"WISE {wise}"
    return f"WISE {wise}", ""


def gas_clouds(shen, stars, wise, sharpless, rcw, dust, types) -> list[dict]:
    """Gas made to glow by hot young stars: the famous ones, then the rest."""
    rows = {r["WISE"]: r for r in shen}
    infrared = {r["WISE"]: r for r in wise}
    heat: dict[str, float] = {}
    for s in stars:
        kelvin = teff_estimate(s["SpType"], types)
        # why not a bare "O" or "B": without a number the class spans 20,000 degrees.
        if kelvin is not None and re.match(r"[OB]\d", s["SpType"]):
            heat[s["WISE"]] = max(kelvin, heat.get(s["WISE"], 0))

    def glow(row: str | None) -> float | None:
        return round(heat[row], -2) if row in heat else None

    def far(r) -> tuple[float, float]:
        d = float(r["Dist"])
        # The list prints two decimals, so an error of "0.00" means less than half of the last one.
        return d, max((float(r["e_Dist"]) + float(r["E_Dist"])) / 2, 0.005) / d

    famous = []
    for name, also, where, size in CLOUDS:
        by = "wise"
        l = b = None  # noqa: E741
        if size[0] == "S":
            r = next(r for r in sharpless if r["Sh2"] == size[1:])
            wide = float(r["Diam"])
            across, by = (wide, wide if r["Form"] == "1" else None), "sharpless"
            l, b = float(r["GLon"]), float(r["GLat"])  # noqa: E741
        elif size[0] == "R":
            r = next(r for r in rcw if r["RCW"] == size[1:])
            across, by = (float(r["MajAxis"]), float(r["MinAxis"])), "rcw"
            l, b = float(r["GLON"]), float(r["GLAT"])  # noqa: E741
        else:
            row = size[1:] or str(where)
            across = (float(infrared[row]["Rad"]) / 30,) * 2
            l, b = _middle(row)  # noqa: E741
        if isinstance(where, str):
            kpc, off = far(rows[where])
            l, b, source = *_middle(where), "shen"  # noqa: E741
        elif where[0] == "zucker":
            seen = [r for r in dust if r["Name"] == DUST[name]]
            each = [float(r["d50"]) / 1000 for r in seen]
            kpc = statistics.median(each)
            # Its lines of sight disagree by more than each one's own error: the cloud has depth.
            off, source = statistics.pstdev(each) / kpc, "zucker"
        else:
            source, kpc, error = where
            off = error / kpc
        famous.append(
            _entry(name, also, "hii", l, b, kpc, off, across,
                   {"ly": source, "long": by, "short": by, "kelvin": "types"},
                   kelvin=glow(where if isinstance(where, str) else None))
        )  # fmt: skip
    taken = {w for _, _, w, _ in CLOUDS if isinstance(w, str)}
    rest = []
    for wid, r in rows.items():
        kpc, off = far(r)
        if wid in taken or off > MOST_OFF:
            continue
        l, b = _middle(wid)  # noqa: E741
        ly = kpc * 1000 * LY_PER_PC
        around = [
            f
            for f in famous
            if _apart(f, l, b) < f["long"] / 120 and abs(ly / f["ly"] - 1) < SAME_CLOUD
        ]
        if around:  # a part of a famous one, whose hottest star may stand in any of its parts
            if (kelvin := glow(wid)) and kelvin > (around[0]["kelvin"] or 0):
                around[0]["kelvin"] = kelvin
                around[0]["from"]["kelvin"] = "types"
            continue
        name, also = cloud_name(infrared[wid]["HIIName"] if wid in infrared else "", wid)
        wide = float(r["R"]) / 30
        rest.append(
            _entry(name, also, "hii", l, b, kpc, off, (wide, wide),
                   {"ly": "shen", "long": "wise", "short": "wise", "kelvin": "types"},
                   kelvin=glow(wid))
        )  # fmt: skip
    return famous + sorted(rest, key=lambda x: x["name"])


def remnants(distances, green) -> list[dict]:
    """What supernovas left behind. A distance needs an error, and no "nearer than"."""

    def plain(name: str) -> str:
        l, sign, b = re.fullmatch(r"G([\d.]+)([+-])([\d.]+)[a-z]?", name).groups()  # noqa: E741
        return f"G{float(l):.1f}{sign}{float(b):.1f}"

    listed = {plain(r["SNR"]): r for r in green}
    known = {place: (name, also) for name, also, place in REMNANTS}
    found = {}
    for r in distances:
        place = plain(r["SNR"])
        g = listed.get(place)
        if g is None:
            continue
        # Two distances: the one from the literature, and the authors' own revision. The surer wins.
        choices = []
        if (d := _num(r["Dist"])) and not r["l_Dist"] and (e := _num(r["e_Dist"])):
            choices.append((e / d, d))
        low, high = _num(r["e_Distl1"]), _num(r["E_Distl1"])
        if (d := _num(r["Distl1"])) and not r["l_Distl1"] and not r["Distl2"] and low and high:
            choices.append(((low + high) / 2 / d, d))
        by = "leahy"
        if place == "G184.6-5.8":  # the Crab: its optical parallax is good to a factor of two only
            choices, by = [(0.20 / 1.90, 1.90)], "lin"
        if not choices or min(choices)[0] > MOST_OFF:
            continue
        off, kpc = min(choices)
        names = [w.strip(" ()") for w in g["Names"].split(",") if w.strip(" ()")]
        name, also = known.get(place, (names[0] if names else f"SNR {place}", f"SNR {place}"))
        if name == also:
            also = ""
        age, clock = None, "seen"
        seen = re.search(r"\bSN ?(\d{3,4})\b", f"{g['Names']} {name}")
        if seen and place not in DOUBTED:
            age = NOW - int(seen.group(1))
        elif place == "G111.7-2.1":
            age, clock = NOW - 1672, "fesen"
        elif place == "G74.0-8.5":
            age, clock = 21_000, "loop"
        l, b = re.fullmatch(r"G([\d.]+)([+-][\d.]+)", place).groups()  # noqa: E741
        shell = g["type"][:1] if g["type"][:1] in ("S", "C", "F") else None
        long = _num(g["MajDiam"])
        found[place] = _entry(
            name, also, "remnant", float(l), float(b), kpc, off, (long, _num(g["MinDiam"]) or long),
            {"ly": by, "long": "green", "short": "green", "age": clock, "shell": "green"},
            age=age, shell=shell,
        )  # fmt: skip
    first = [found.pop(place) for _, _, place in REMNANTS if place in found]
    return first + sorted(found.values(), key=lambda x: x["name"])


def dying_stars(rows) -> list[dict]:
    """Shells thrown off by stars like the Sun (planetary nebulae), with the star found for sure."""
    known = {row: (name, also) for name, also, row in DYING}
    found = {}
    for r in rows:
        kpc = (_num(r["rcomb"]) or 0) / 1000
        if r["pnStat"] != "T" or float(r["Rel"]) < 0.8 or not kpc:
            continue
        off = (float(r["B_rcomb"]) - float(r["b_rcomb"])) / 2000 / kpc
        if off > MOST_OFF:
            continue
        sky = SkyCoord(float(r["RA_ICRS"]) * u.deg, float(r["DE_ICRS"]) * u.deg).galactic
        listed = r["Name"] or f"PN G{r['PNG']}"
        name, also = known.get(listed, (listed, ""))
        also = ", ".join(x for x in (also, listed if name != listed else "") if x)
        wide = (_num(r["pnRad"]) or 0) / 30 or None
        found[listed] = _entry(
            name, also, "planetary", sky.l.deg, sky.b.deg, kpc, off, (wide, wide),
            {"ly": "chornay", "long": "hash", "short": "hash"},
        )  # fmt: skip
    first = [found.pop(row) for _, _, row in DYING if row in found]
    return first + sorted(found.values(), key=lambda x: x["name"])


def said(cloud: dict) -> dict:
    """The cloud under the name people say, with its number among the other names."""
    name = spoken("nebulae", cloud["name"])
    if name == cloud["name"]:
        return cloud
    also = [n for n in cloud["also"].split(", ") if n and n != name]
    return cloud | {"name": name, "also": ", ".join([*also, *others("nebulae", cloud["name"])])}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--cache", type=Path, required=True, help="where downloads are kept")
    args = parser.parse_args(argv)
    keep = keeper(args.cache)

    def table(name: str, source: str, columns: str = "**") -> list[dict[str, str]]:
        ask = {"-source": source, "-out": columns, "-out.max": "unlimited"}

        def answer():
            rows, url = vizier.query(ask)
            # why: a mirror in trouble answers "200" with a page of regrets, which reads as an empty
            # table. Kept, it would take a whole list off the map without a word.
            if not rows:
                raise OSError(f"{source}: no rows from {url}")
            return rows, url

        return keep(name, answer, ask)[0]

    clouds = gas_clouds(
        table("hii_parallax", "J/A+A/696/A67/table2"),
        table("hii_stars", "J/A+A/696/A67/tablea1"),
        table("hii_wise", "J/ApJS/212/1/wisecat", "WISE,Rad,HIIName"),
        table("sharpless", "VII/20/catalog"),
        table("rcw", "VII/216/rcw"),
        table("dust", "J/A+A/633/A51/handbook"),
        temperatures(table("star_types", "J/ApJS/208/9/table5", "SpT,Teff")),
    )
    left = remnants(table("snr_distance", "J/ApJ/940/63/table1"), table("snr", "VII/297/snrs"))
    dying = dying_stars(table("planetary", "J/A+A/656/A110/tablea1"))
    famous = [
        *clouds[: len(CLOUDS)],
        *(x for x in left if x["name"] in {n for n, _, _ in REMNANTS}),
        *(x for x in dying if x["name"] in {n for n, _, _ in DYING}),
    ]
    first = {id(x) for x in famous}
    rows = famous + [x for x in (*clouds, *left, *dying) if id(x) not in first]
    seen: set[str] = set()
    for x in rows:  # two things of one name get the place behind it: search and links go by name
        if x["name"] in seen:
            x["name"] += f" (G{x['l']:.1f}{x['b']:+.1f})"
        seen.add(x["name"])
    rows = [said(x) for x in rows]
    print("clouds", len(clouds), "remnants", len(left), "dying", len(dying), "famous", len(famous))
    order = list(SOURCES)
    for x in rows:
        x["from"] = {k: order.index(v) for k, v in x["from"].items()}
    out = {
        "format": "star-search-nebulae", "version": 1, "famous": len(famous),
        "sources": list(SOURCES.values()), "list": rows,
    }  # fmt: skip
    args.out.write_text(
        json.dumps(out, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
