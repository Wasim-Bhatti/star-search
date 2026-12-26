"""Planets of far stars: who circles whom, how wide, how warm, and who measured it.

Study tier: SUPPORTING

Approach and trade-offs:
    The map's own list holds the planets of stars near us. This file holds those farther out.
    A planet comes in only if its paper calls it confirmed, and only if Gaia has measured how
    far its star is to better than a tenth: without that there is no place to put it.

    Each paper is read into the same plain rows (``Found``), and everything after that is
    shared. So another list, such as NASA's, needs one more reading function and nothing else.
    A planet that two lists have keeps the numbers of the first list.

    A number nobody measured stays empty. One is worked out by us: the warmth, from the light
    that reaches the planet, as if it were a black ball that spreads its heat evenly. Real
    planets have clouds and air, and can be hundreds of degrees off. The orbit's length comes
    from another paper than its width, so Kepler's third law can check the two against each other.
    Lists keep a planet after others have shown it is a star, so those are named here and left out.
"""

from __future__ import annotations

import argparse
import json
import re
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

from starsearch.data import vizier
from starsearch.data.gaiafind import stars_at
from starsearch.mapdata import startiles as tiles
from starsearch.mapdata.build import keeper
from starsearch.mapdata.space import direction

#: Jupiter in Earths: mass, and radius at the equator (IAU 2015 nominal values).
JUPITER = (317.83, 11.209)
SUN_RADIUS_AU = 695_700 / 149_597_870.7
#: Warmth of a black ball in the Earth's place, in kelvin.
WARM_AT_EARTH = 278.3
#: A width known worse than this share of itself is left empty.
VAGUE = 0.3
#: If Gaia's distance and the paper's differ by more than this share, we have the wrong star.
OTHER_STAR = 0.2
#: Gaia's distances are off by this many thousandths of a second of arc, as in the star tiles.
OFFSET = -0.017
SOURCES = [
    "Bonomo and others 2017, A&A 602, A107 (VizieR J/A+A/602/A107)",
    "Berger and others 2020, AJ 160, 108 (VizieR J/AJ/160/108), with stars from AJ 159, 280",
    "Name and orbit: Rowe and others 2014, ApJ 784, 45 (VizieR J/ApJ/784/45)",
    "Name and orbit: Morton and others 2016, ApJ 822, 86 (VizieR J/ApJ/822/86)",
    "Name: Weiss and others 2018, AJ 155, 48 (VizieR J/AJ/155/48)",
    "Name: Wikipedia's article on the planet or, for Kepler-94 to 99 and 407, Marcy and others "
    "2014, ApJS 210, 20",
]
BONOMO, BERGER, ROWE, MORTON, WEISS, KNOWN = range(6)
#: Usual names that none of the lists has, by KOI number. Each was looked up on 26 December 2026
#: and has the same star number or the same year (to 0.2%) there.
USUAL = {
    "3.01": ("HAT-P-11", "b"),
    "7.01": ("Kepler-4", "b"),
    "63.01": ("Kepler-63", "b"),
    "69.01": ("Kepler-93", "b"),
    "84.01": ("Kepler-19", "b"),
    "87.01": ("Kepler-22", "b"),
    "104.01": ("Kepler-94", "b"),
    "122.01": ("Kepler-95", "b"),
    "142.01": ("Kepler-88", "b"),
    "217.01": ("Kepler-71", "b"),
    "261.01": ("Kepler-96", "b"),
    "292.01": ("Kepler-97", "b"),
    "299.01": ("Kepler-98", "b"),
    "305.01": ("Kepler-99", "b"),
    "351.07": ("Kepler-90", "f"),
    "571.05": ("Kepler-186", "f"),
    "975.01": ("Kepler-21", "b"),
    "1442.01": ("Kepler-407", "b"),
    "1574.01": ("Kepler-87", "b"),
    "1612.01": ("Kepler-408", "b"),
    "1800.01": ("Kepler-447", "b"),
    "1925.01": ("Kepler-409", "b"),
    "2133.01": ("Kepler-91", "b"),
    "2704.01": ("Kepler-445", "c"),
    "2704.02": ("Kepler-445", "b"),
    "2704.03": ("Kepler-445", "d"),
    "3138.01": ("Kepler-1649", "b"),
    "3663.01": ("Kepler-86", "b"),
    "4087.01": ("Kepler-440", "b"),
    "4742.01": ("Kepler-442", "b"),
    "4745.01": ("Kepler-443", "b"),
    "7016.01": ("Kepler-452", "b"),
}
#: Called planets by the lists and found since to be stars, brown dwarfs or nothing. From NASA's
#: page "Targets excluded from the archive" (read 26 December 2026), with its doubted two
#: (Kepler-468 b, Kepler-1415 b), and Kepler-747 b, which Niraula and others 2022 call a star.
REFUTED = {
    "Kepler-468 b", "Kepler-469 b", "Kepler-486 b", "Kepler-488 b", "Kepler-492 b",
    "Kepler-503 b", "Kepler-699 b", "Kepler-747 b", "Kepler-840 b", "Kepler-854 b",
    "Kepler-1415 b", "Kepler-1541 b", "Kepler-1658 b",
}  # fmt: skip
REFUTED_KOI = {
    "4.01", "126.01", "129.01", "189.01", "205.01", "219.01", "631.01", "855.01", "1288.01",
}  # fmt: skip
CREDITS = [
    "Planets of far stars: Berger and others 2020, AJ 159, 280 and AJ 160, 108; Bonomo and "
    "others 2017, A&A 602, A107; Rowe and others 2014, ApJ 784, 45; Morton and others 2016, "
    "ApJ 822, 86; Weiss and others 2018, AJ 155, 48; all through "
    "VizieR. Distances: ESA/Gaia/DPAC, CC BY-NC 3.0 IGO.",
]


@dataclass
class Found:
    """One planet as a paper has it. None where the paper is silent."""

    planet: str
    host: str
    ra: float
    dec: float
    source: int
    period_d: float | None = None
    radius: float | None = None  # in Earths, like the mass
    mass: float | None = None
    au: float | None = None
    warm: float | None = None
    year: int | None = None
    method: str = "Transit"
    star_mass: float | None = None
    star_radius: float | None = None
    star_heat: float | None = None
    star_pc: float | None = None  # how far the paper has it, only to check the match with Gaia
    also: list[int] = field(default_factory=list)  # papers of its name and orbit


@dataclass
class Host:
    name: str
    star: dict[str, float]
    planets: list[Found] = field(default_factory=list)


def number(text: str | None) -> float | None:
    try:
        value = float(text or "")
    except ValueError:
        return None
    return value if np.isfinite(value) else None


def warmth(kelvin: float | None, suns: float | None, au: float | None) -> float | None:
    """A black ball at this distance from this star."""
    if not (kelvin and suns and au):
        return None
    return kelvin * (suns * SUN_RADIUS_AU / (2 * au)) ** 0.5


def giants(places: list[dict], orbits: list[dict], sizes: list[dict]) -> list[Found]:
    """231 planets, most the size of Jupiter, that were both weighed and measured."""
    # "HD 189733" is "HD189733" in the other table, and XO-2 has its northern star's name.
    where = {r["Star"].replace(" ", ""): (float(r["_RA"]), float(r["_DE"])) for r in places}
    where["XO-2"] = where.get("XO-2N", (0.0, 0.0))
    # The table of sizes has one row per planet too, in the same order, but names the star.
    out = []
    for o, s in zip(orbits, sizes, strict=True):
        planet, star = o["Planet"].strip(), s["Star"].strip()
        host = re.sub(r"\s*[b-z]$", "", planet)
        if host.replace(" ", "") != star.replace(" ", ""):
            raise ValueError(f"the two tables are out of step at {planet} and {star}")
        at = where[star.replace(" ", "")]
        mass, radius = number(o["Mp"]), number(s["Rplanet"])
        star_radius, heat, au = number(s["Rstar"]), number(s["Teff"]), number(o["smaxis"])
        out.append(
            Found(
                f"{host} {planet[len(host) :].strip() or 'b'}", host, *at, BONOMO,
                period_d=number(o["Period"]), au=au, warm=warmth(heat, star_radius, au),
                mass=mass * JUPITER[0] if mass else None,
                radius=radius * JUPITER[1] if radius else None,
                star_mass=number(s["Mstar"]), star_radius=star_radius, star_heat=heat,
            )
        )  # fmt: skip
    return out


def kepler_names(
    rowe: list[dict], morton: list[dict], weiss: list[dict]
) -> dict[str, tuple[str, str, int]]:
    """{KOI number: (host, letter, source)}. Of two names the older one stands."""
    names = {koi: (*name, KNOWN) for koi, name in USUAL.items()}
    for r in morton:
        if m := re.fullmatch(r"(\d+)([b-z])", r["Kepler"].strip()):
            names[r["KOI"].strip()] = (f"Kepler-{m[1]}", m[2], MORTON)
    for r in weiss:
        if m := re.fullmatch(r"(Kepler-\d+) ([b-z])", r["Kepler"].strip()):
            names[r["KOI-P"].strip().lstrip("K0")] = (m[1], m[2], WEISS)
    for r in rowe:
        if r["Kepler"].strip() and r["m_Kepler"].strip():
            host = f"Kepler-{int(r['Kepler'])}"
            names[r["KOI"].strip()] = (host, r["m_Kepler"].strip(), ROWE)
    return names


def confirmed_in(host: str, source: int | None) -> int | None:
    """Rowe's paper also names planets that were known before it: those below Kepler-100."""
    if source == ROWE:
        return 2014 if int(host.removeprefix("Kepler-")) >= 100 else None
    return 2016 if source == MORTON else None


def kepler(
    planets: list[dict], stars: list[dict], names: dict, periods: dict[str, tuple[float, int]]
) -> list[Found]:
    """The confirmed planets of the Kepler telescope, measured anew with Gaia's distances."""
    star = {r["KIC"].strip(): r for r in stars}
    # A star is called by its Kepler number as soon as one of its planets has one.
    host_of = {k.split(".")[0]: v[0] for k, v in names.items()}
    out = []
    for r in planets:
        koi = r["KOI"].strip()
        if r["PD"].strip() != "CONFIRMED" or not r["_RA"].strip() or koi in REFUTED_KOI:
            continue
        base = koi.split(".")[0]
        host, letter, by = names.get(koi, (host_of.get(base, f"KOI-{base}"), None, None))
        name = f"{host} {letter}" if letter else f"KOI-{koi}"
        if name in REFUTED:
            continue
        s = star.get(r["KIC"].strip(), {})
        weight, au = number(s.get("Mass")), number(r["a"])
        period, timed_by = periods.get(koi, (None, None))
        if period and weight and au:
            # Kepler's third law. Where it fails, the two papers mean orbits of another length.
            by_law = (weight * (period / 365.25) ** 2) ** (1 / 3)
            if abs(by_law / au - 1) > 0.05:
                period = timed_by = None
        radius, flux = number(r["Radius"]), number(r["Flux"])
        error = max(number(r["E_Radius"]) or 0, number(r["e_Radius"]) or 0)
        out.append(
            Found(
                name, host, float(r["_RA"]), float(r["_DE"]), BERGER, period_d=period, au=au,
                radius=radius if radius and error < VAGUE * radius else None,
                warm=WARM_AT_EARTH * flux**0.25 if flux else None, year=confirmed_in(host, by),
                also=sorted({x for x in (by, timed_by) if x is not None}),
                star_mass=weight, star_radius=number(s.get("Rad")),
                star_heat=number(s.get("Teff")), star_pc=number(s.get("Dist")),
            )
        )  # fmt: skip
    return out


def gathered(found: list[Found], stars: list[dict[str, float] | None]) -> list[Host]:
    """Planets put with their star. Two lists that mean one star are joined by Gaia's number."""
    hosts: dict[int, Host] = {}
    for f, star in zip(found, stars, strict=True):
        if star is None or not star["Plx"] > tiles.SURE * star["e_Plx"]:
            continue
        if f.star_pc and abs(1000 / star["Plx"] / f.star_pc - 1) > OTHER_STAR:
            continue
        host = hosts.setdefault(int(star["Source"]), Host(f.host, star))
        same = [
            p
            for p in host.planets
            if p.planet == f.planet
            or (p.period_d and f.period_d and abs(p.period_d / f.period_d - 1) < 0.001)
            or (p.source != f.source and p.au and f.au and abs(p.au / f.au - 1) < 0.05)
        ]
        if same:
            same[0].year = same[0].year or f.year
        else:
            host.planets.append(f)
    return list(hosts.values())


def rounded(value: float | None, digits: int = 4) -> float | None:
    return None if value is None else float(f"{value:.{digits}g}")


def as_json(hosts: list[Host], where: dict[int, tuple[str, int]]) -> dict:
    out = []
    for h in hosts:
        s, p = h.star, h.planets[0]
        ly = 1000 / (s["Plx"] - OFFSET) * tiles.LY_PER_PC
        v = tiles.visual(np.array([s["Gmag"]]), np.array([s["BP-RP"]]))
        key, row = where.get(s["Source"], (None, None))
        out.append(
            {
                "name": h.name, "gaia": str(s["Source"]),
                "l": round(s["GLON"], 5), "b": round(s["GLAT"], 5), "ly": rounded(ly),
                "M": round(float(tiles.absolute(v, np.array([ly]))[0]), 2),
                "heat": rounded(p.star_heat), "key": key, "row": row,
                "mass": rounded(p.star_mass), "radius": rounded(p.star_radius),
                "from": [p.source],
                "planets": [
                    {
                        "name": q.planet, "periodD": rounded(q.period_d, 6),
                        "radiusEarth": rounded(q.radius, 3), "massEarth": rounded(q.mass, 3),
                        "au": rounded(q.au, 3), "warmK": rounded(q.warm, 3), "method": q.method,
                        "year": q.year,
                        "from": [q.source, *q.also],
                    }
                    for q in sorted(h.planets, key=lambda q: (q.au is None, q.au or 0))
                ],
            }
        )  # fmt: skip
    return {
        "format": "star-search-systems", "version": 1, "credits": CREDITS, "sources": SOURCES,
        "hosts": out,
    }  # fmt: skip


def rows_in_tiles(folder: Path) -> dict[int, tuple[str, int]]:
    """{Gaia number: (cube, row)} for every star in the tiles."""
    where = {}
    for f in sorted(folder.glob("*.ids.bin")):
        name = f.name.removesuffix(".ids.bin")
        where |= {int(i): (name, n) for n, i in enumerate(np.fromfile(f, tiles.IDENTITY)["id"])}
    return where


def mark(folder: Path, hosts: list[dict]) -> None:
    """Set the flag "has a planet" on these stars in the tiles, and on no others."""
    rows: dict[str, list[int]] = {}
    for h in hosts:
        if h["key"]:
            rows.setdefault(h["key"], []).append(h["row"])
    for f in folder.glob("*.ids.bin"):
        who = np.fromfile(f, tiles.IDENTITY)
        flags = who["flags"] & ~np.uint8(tiles.HAS_PLANET)
        flags[rows.get(f.name.removesuffix(".ids.bin"), [])] |= tiles.HAS_PLANET
        if (flags != who["flags"]).any():
            who["flags"] = flags
            who.tofile(f)


def new_to_the_map(hosts: list[Host], own: Path) -> list[Host]:
    """Without the stars of our own list, which have their planets already."""

    def column(name: str) -> np.ndarray:
        return np.fromfile(own / f"{name}.bin", "<f4").astype(float)

    ours = cKDTree(direction(column("glon_deg"), column("glat_deg")))
    at = np.array([direction(h.star["GLON"], h.star["GLAT"]) for h in hosts])
    apart = ours.query(at)[0]
    return [h for h, a in zip(hosts, apart, strict=True) if np.degrees(a) * 3600 > 12]


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--out", type=Path, default=Path("web/public/data/space/systems.json"))
    p.add_argument("--tiles", type=Path, default=Path("web/public/data/space/tiles"))
    p.add_argument("--own", type=Path, default=Path("web/public/data/map/stars"))
    p.add_argument("--cache", type=Path, required=True)
    a = p.parse_args(argv)
    keep = keeper(a.cache)

    def table(source: str, columns: str) -> list[dict[str, str]]:
        ask = {"-source": source, "-out": columns, "-out.max": "unlimited"}
        name = "planets_" + re.sub(r"\W", "_", source)
        return keep(name, lambda: vizier.query(ask)[0], ask)

    found = giants(
        table("J/A+A/602/A107/table5", "Star,_RA,_DE"),
        table("J/A+A/602/A107/table9", "Planet,Period,smaxis,Mp"),
        table("J/A+A/602/A107/table7", "Star,Mstar,Rstar,Teff,Rplanet"),
    )
    names = kepler_names(
        rowe := table("J/ApJ/784/45/table3", "KOI,Kepler,m_Kepler,Per"),
        validated := table("J/ApJ/822/86/table6", "KOI,Per,Kepler"),
        table("J/AJ/155/48/table1", "KOI-P,Kepler"),
    )
    periods = {r["KOI"].strip(): (float(r["Per"]), MORTON) for r in validated if r["Per"]}
    periods |= {r["KOI"].strip(): (float(r["Per"]), ROWE) for r in rowe if r["Per"]}
    found += kepler(
        table("J/AJ/160/108/table1", "KIC,KOI,PD,Radius,E_Radius,e_Radius,a,Flux,_RA,_DE"),
        table("J/AJ/159/280/table2", "KIC,Mass,Teff,Rad,Dist"),
        names,
        periods,
    )
    print(f"{len(found):,} confirmed planets read")
    places = [(f.ra, f.dec) for f in found]
    unique = list(dict.fromkeys(places))
    stars = dict(zip(unique, stars_at(unique, keep), strict=True))
    hosts = gathered(found, [stars[x] for x in places])
    hosts = new_to_the_map(hosts, a.own)
    file = as_json(hosts, rows_in_tiles(a.tiles))
    text = json.dumps(file, ensure_ascii=False, separators=(",", ":"))
    a.out.write_text(text + "\n", encoding="utf-8")
    mark(a.tiles, file["hosts"])
    print(
        f"{sum(len(h.planets) for h in hosts):,} planets of {len(hosts):,} stars, "
        f"{sum(h['key'] is not None for h in file['hosts'])} of them in the tiles, "
        f"{len(text) // 1024} kB"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
