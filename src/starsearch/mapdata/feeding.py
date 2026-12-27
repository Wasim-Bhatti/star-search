"""Black holes that pull gas from a star beside them, such as Cygnus X-1.

Study tier: SUPPORTING

Approach and trade-offs:
    A black hole gives no light, but the gas that falls towards one gets so hot that it shines in
    X-rays. Most black holes we know in our Galaxy were found that way. This writes the ones that
    have been weighed, with a distance good to 30%, to one small file for the 3D view.

    No single list has all we need, so the numbers are typed here, each from the paper named beside
    it, and then checked against something else. The place comes from VizieR by name. The length of
    the orbit must agree with VizieR's list. And the weight is worked out again: the star's speed
    and the length of its orbit give the least the black hole can weigh, and the tilt and the
    star's own share give the rest (`weight`). A digit typed wrongly in any of them moves that
    answer.

    Left out: black holes for which only "heavier than" is known (GS 1354-64, Swift J1727.8-1613),
    those with only a least distance (GX 339-4), and SS 433 and MWC 656, where astronomers still
    argue about what the star goes round.

    What nobody measured stays out or is marked. The tilt of an orbit is known, but not which way it
    is turned on the sky, so `axes` picks one and `sure` is false. Nor is it known here where the
    star is today, so `nearest` is a made-up starting point.

Command line::

    python -m starsearch.mapdata.feeding --out web/public/data/space/feeding.json --cache DIR
"""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path
from typing import NamedTuple

from astropy import units as u
from astropy.coordinates import SkyCoord

from starsearch.data import vizier
from starsearch.mapdata.build import keeper
from starsearch.mapdata.deep import LY_PER_PC
from starsearch.mapdata.farnames import NAMED
from starsearch.mapdata.measured import orbit_axes
from starsearch.mapdata.nebulae import temperatures
from starsearch.mapdata.spectral_type import teff_estimate

SOURCES = {
    "rocha": "Rocha et al. 2026, ApJS 287, 20 (CC BY 4.0): orbits, tilts and weights",
    "miller": "Miller-Jones et al. 2021, Science 371, 1046",
    "nagarajan": "Distance collected by Nagarajan & El-Badry 2024, arXiv:2411.16847",
    "orosz09": "Orosz et al. 2009, ApJ 697, 573",
    "orosz14": "Orosz et al. 2014, ApJ 794, 154",
    "mata": "Mata Sanchez et al. 2021, MNRAS 506, 581",
    "types": "From its type in Corral-Santana et al. 2016, A&A 587, A61, or Fortin et al. 2024, "
    "A&A 684, A124; kelvin for that type: Pecaut & Mamajek 2013, ApJS 208, 9",
    "lobe": "Worked out: it fills all the room it has beside the black hole (Eggleton 1983, "
    "ApJ 268, 368)",
    # why not Fortin et al. 2024, which is newer: on 2026-12-25 it had GRO J1655-40 108 seconds of
    # arc from its radio place, and MAXI J1305-704 a third of a degree from where two others do.
    "avakyan": "Avakyan et al. 2023, A&A 675, A199",
    "fortin": "Fortin et al. 2023, A&A 671, A149",
    "liu": "Liu et al. 2005, A&A 442, 1135",
    "ramachandran": "Ramachandran et al. 2022, A&A 667, A77",
    "orosz07": "Orosz et al. 2007, Nature 449, 872",
    "gaia4": "Gaia DR4 303377286991610752, the star beside it",
    # why not the 840 kpc of its paper: on our map it would then hang outside its own galaxy.
    "m33": "The distance of its galaxy on our map",
}
#: The Sun's pull (G times its weight), m3/s2, and its radius in units of the Earth's distance.
SUN_PULL = 1.32712440018e20
SUN_RADIUS_AU = 0.00465047
#: The largest error of a distance, as a share of it, that still gets a place on the map.
MOST_OFF = 0.3
#: The one whose orbit is out of date in the list that gives its place: 0.38 days there.
#: Corral-Santana et al. 2011 (MNRAS 413, L15) measured 0.274, which the newer papers follow.
NEWER_ORBIT = {"XTE J1859+226"}


class Hole(NamedTuple):
    name: str
    also: str
    listed: str  # its name in the list that says where it is
    days: float
    speed: float  # of the star, along our line of sight, km/s
    tilt: tuple[float, float]  # degrees, lowest and highest
    share: tuple[float, float]  # the star's weight over the black hole's
    suns: tuple[float, float, float]  # best, lowest, highest
    kpc: tuple[float, float]  # and its error, the larger of the two sides
    star: str | float  # its type, or its measured temperature
    wide: float | None = None  # the star's radius in Suns, where it was measured
    by: dict[str, str] = {}  # noqa: RUF012  where a number is not from the usual source


_MILLER = dict.fromkeys(("suns", "star", "ly", "tilt", "kelvin", "wide"), "miller") | {
    "place": "fortin"
}
_LMC1 = {"kelvin": "orosz09", "wide": "orosz09", "place": "liu"}
_M33 = dict.fromkeys(("suns", "star", "tilt", "kelvin", "wide"), "ramachandran") | {
    "days": "orosz07", "ly": "m33", "place": "gaia4"
}  # fmt: skip
_LMC3 = {"kelvin": "orosz14", "wide": "orosz14", "place": "liu"}
#: Famous first; the order is fixed, since links may count on it. New ones go at the end.
HOLES = [
    # why not Rocha et al. here: they weigh it from the older tilt and speed, and get 14 Suns. The
    # weight hangs on the distance, and Miller-Jones et al. measured that anew by radio.
    Hole("Cygnus X-1", "HD 226868", "Cyg X-1", 5.599829, 75.57, (26.94, 28.28), (1.58, 2.25),
         (21.2, 19.0, 23.4), (2.22, 0.18), 31_138.0, 22.3, _MILLER),
    Hole("V404 Cygni", "GS 2023+338", "GS 2023+338", 6.4714, 208.5, (66, 70), (0.055, 0.064),
         (8.56, 8.08, 8.85), (2.39, 0.14), "K3"),
    Hole("A0620-00", "V616 Mon", "1A 0620-00", 0.32301415, 435.4, (50.1, 51.9), (0.056, 0.064),
         (6.63, 6.37, 6.89), (1.487, 0.256), "K4"),
    Hole("GRS 1915+105", "V1487 Aql", "GRS 1915+105", 33.5, 140, (68, 72), (0.06, 0.12),
         (13.43, 9.87, 19.15), (9.4, 1.0), "K3"),
    Hole("MAXI J1820+070", "", "MAXI J1820+070", 0.68549, 417.7, (66, 81), (0.06, 0.084),
         (6.59, 6.31, 7.47), (2.96, 0.33), "K4"),
    Hole("GRO J1655-40", "V1033 Sco", "GRO J1655-40", 2.621928, 226.2, (64.2, 65.8),
         (0.244, 0.286), (6.84, 6.35, 7.41), (3.2, 0.2), "F6"),
    Hole("XTE J1118+480", "KV UMa", "XTE J1118+480", 0.1699337, 710, (68, 79), (0.015, 0.033),
         (7.34, 7.01, 8.33), (1.72, 0.10), "K9"),
    Hole("V4641 Sgr", "SAX J1819.3-2525", "V4641 Sgr", 2.81678, 211, (68.2, 76.4),
         (0.413, 0.495), (6.68, 6.17, 7.50), (4.739, 0.766), "B9"),
    Hole("XTE J1550-564", "V381 Nor", "XTE J1550-564", 1.5420333, 363.14, (70.9, 78.5),
         (0.030, 0.036), (9.06, 8.52, 9.87), (4.38, 0.58), "K3"),
    Hole("4U 1543-47", "IL Lup", "4U 1543-47", 1.116407, 129.33, (19.2, 22.2), (0.25, 0.31),
         (9.15, 7.68, 11.65), (7.5, 0.5), "A2"),
    Hole("GRS 1124-684", "Nova Muscae 1991", "GS 1124-684", 0.43260249, 406.8, (40.5, 45.3),
         (0.072, 0.086), (10.92, 9.92, 13.06), (4.95, 0.69), "K4"),
    Hole("GS 2000+25", "QZ Vul", "GS 2000+25", 0.344086, 519.5, (54, 60), (0.030, 0.054),
         (9.05, 8.57, 9.95), (2.7, 0.7), "K5"),
    Hole("GRO J0422+32", "V518 Per", "GRO J0422+32", 0.211522, 380.6, (33, 49), (0.0714, 0.1111),
         (4.13, 3.43, 5.24), (2.49, 0.30), "M4.5"),
    Hole("H 1705-250", "V2107 Oph", "H 1705-25", 0.5228, 441, (60, 80), (0.002, 0.033),
         (5.56, 5.26, 6.90), (8.6, 2.2), "K7"),
    Hole("GRS 1009-45", "MM Vel", "GRS 1009-45", 0.285206, 475.4, (70.2, 85.8), (0.122, 0.152),
         (4.35, 4.14, 4.99), (3.8, 0.3), "K8"),
    Hole("XTE J1859+226", "V406 Vul", "XTE J1859+226", 0.276, 562, (62.3, 70.9), (0.06, 0.08),
         (8.52, 6.04, 14.72), (6.3, 1.7), "K5"),
    Hole("XTE J1650-500", "", "XTE J1650-500", 0.3205, 435, (50, 70), (0.01, 0.50),
         (5.24, 4.11, 8.69), (2.6, 0.7), "K4"),
    Hole("MAXI J1305-704", "", "MAXI J1305-704", 0.394, 554, (64, 77), (0.03, 0.07),
         (8.90, 8.31, 10.82), (7.5, 1.8), 4610.0, None, {"kelvin": "mata"}),
    Hole("LMC X-1", "", "3A 0540-697", 3.90917, 71.61, (34.36, 38.40), (2.40, 3.43),
         (10.48, 8.34, 15.13), (50.0, 1.0), 33_200.0, 17.0, _LMC1),
    Hole("LMC X-3", "", "1H 0538-641", 1.7048089, 241.1, (68.52, 69.96), (0.428, 0.611),
         (6.93, 6.07, 8.10), (50.0, 1.0), 15_500.0, 4.25, _LMC3),
    # why not the 70 and 15.65 Suns that one still reads: those are of 2007, and the light in the
    # ultraviolet has since shown a smaller star.
    Hole("M33 X-7", "", "M33 X-7", 3.453014, 108.9, (64.5, 65.5), (3.333, 3.333),
         (11.4, 9.7, 14.7), (853.0, 40.0), 31_000.0, 20.5, _M33),
]  # fmt: skip


def weight(h: Hole) -> float:
    """What the black hole weighs, in Suns, from the star's speed and the length of its orbit.

    A heavier black hole swings its star round faster. Seen from the side we get the whole speed,
    from above none of it, which is what the sine puts right."""
    least = h.days * 86_400 * (h.speed * 1000) ** 3 / (2 * math.pi * SUN_PULL)
    tilt, share = math.radians(sum(h.tilt) / 2), sum(h.share) / 2
    return least * (1 + share) ** 2 / math.sin(tilt) ** 3


def lobe(share: float) -> float:
    """How wide a star can get before the black hole pulls its gas away, over the distance between
    the two (Eggleton 1983). ``share``: the star's weight over the black hole's."""
    c = share ** (1 / 3)
    return 0.49 * c * c / (0.6 * c * c + math.log(1 + c))


def entry(h: Hole, ra: float, dec: float, types: list[tuple[float, float]]) -> dict:
    """One black hole, in the shape that `measured.json` uses for the sleeping ones."""
    kpc, off = h.kpc
    if off / kpc > MOST_OFF:
        raise ValueError(f"{h.name}: a distance this poor gets no place on the map")
    if not h.suns[1] <= weight(h) <= h.suns[2]:
        raise ValueError(f"{h.name}: its orbit says {weight(h):.2f} Suns, the table {h.suns}")
    share, tilt = sum(h.share) / 2, sum(h.tilt) / 2
    star = share * h.suns[0]
    au = ((h.suns[0] + star) * (h.days / 365.25) ** 2) ** (1 / 3)  # Kepler's third law
    kelvin = h.star if isinstance(h.star, float) else teff_estimate(h.star + "V", types)
    if kelvin is None:
        raise ValueError(f"{h.name}: no temperature for a star of type {h.star}")
    sky = SkyCoord(ra * u.deg, dec * u.deg).galactic
    usual = {"suns": "rocha", "star": "rocha", "days": "rocha", "tilt": "rocha",
             "ly": "nagarajan", "kelvin": "types", "wide": "lobe", "place": "avakyan"}  # fmt: skip
    order = list(SOURCES)
    return {
        "name": h.name, "also": h.also,
        "l": round(sky.l.deg, 5), "b": round(sky.b.deg, 5),
        "ly": float(f"{kpc * 1000 * LY_PER_PC:.4g}"), "off": round(off / kpc, 3),
        "suns": round(h.suns[0], 1), "between": [round(x, 1) for x in h.suns[1:]],
        "star": float(f"{star:.2g}"), "kelvin": round(kelvin, -1),
        "wide": float(f"{h.wide or lobe(share) * au / SUN_RADIUS_AU:.3g}"),
        "days": float(f"{h.days:.5g}"), "squash": 0, "au": float(f"{au:.4g}"), "nearest": 0,
        "tilt": round(tilt, 1),
        "axes": [[round(float(x), 5) for x in a] for a in orbit_axes(ra, dec, tilt, 0, 0)],
        "sure": False,
        "from": {k: order.index(v) for k, v in (usual | h.by).items()},
    }  # fmt: skip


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
            if not rows:  # why: a mirror in trouble answers "200" with a page of regrets
                raise OSError(f"{source}: no rows from {url}")
            return rows, url

        return keep(name, answer, ask)[0]

    names = {h.listed for h in HOLES}
    places: dict[str, tuple[SkyCoord, float]] = {}  # where, and the days of an orbit
    for r in table("lmxb_places", "J/A+A/675/A199/lmxbcat", "Name,GLON,GLAT,Porb"):
        if r["Name"] in names:
            sky = SkyCoord(float(r["GLON"]) * u.deg, float(r["GLAT"]) * u.deg, frame="galactic")
            places[r["Name"]] = (sky.icrs, float(r["Porb"]))
    for r in table("hmxb", "J/A+A/671/A149/tablea", "ID,RAJ2000,DEJ2000,Per"):
        if r["ID"] in names:
            sky = SkyCoord(float(r["RAJ2000"]) * u.deg, float(r["DEJ2000"]) * u.deg)
            places[r["ID"]] = (sky, float(r["Per"]))
    for r in table("magellanic_xrb", "J/A+A/442/1135/hmxb", "Name,RAJ2000,DEJ2000,Porb"):
        if r["Name"] in names:
            sky = SkyCoord(r["RAJ2000"], r["DEJ2000"], unit=(u.hourangle, u.deg))
            places[r["Name"]] = (sky, float(r["Porb"]))
    far = next(s for s in NAMED if s.name == "M33 X-7")  # in none of the three lists
    sky = SkyCoord(far.place, unit=(u.hourangle, u.deg))
    places[far.name] = (sky, next(h.days for h in HOLES if h.name == far.name))
    types = temperatures(table("star_types", "J/ApJS/208/9/table5", "SpT,Teff"))
    rows = []
    for h in HOLES:
        sky, days = places[h.listed]
        if abs(days / h.days - 1) > 0.1 and h.name not in NEWER_ORBIT:
            raise ValueError(f"{h.name}: {h.days} days here, {days} in the list")
        rows.append(entry(h, sky.ra.deg, sky.dec.deg, types))
        x = rows[-1]
        print(f"{h.name:16} {x['ly']:>8.0f} ly {x['suns']:5.1f} Suns, orbit says {weight(h):5.1f}")
    out = {"format": "star-search-feeding", "version": 1,
           "sources": list(SOURCES.values()), "list": rows}  # fmt: skip
    args.out.write_text(
        json.dumps(out, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
