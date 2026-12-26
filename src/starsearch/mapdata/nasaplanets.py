"""Every planet that NASA's archive calls confirmed, joined to the far planets we have.

Study tier: SUPPORTING

Approach and trade-offs:
    ``systems.py`` reads a few large papers whose sizes all rest on Gaia's distances. NASA's
    Exoplanet Archive has everything else, one paper per planet. This second step takes the
    file of the first and adds to it. Where both have a planet, the size of the first step
    stays, and NASA fills what is empty: its weight, and the year it was found. NASA also has
    the last word on whether something is a planet: what it no longer lists goes. Names go by
    what people say, so a survey's number is used only where there is nothing better.

    The archive fills its own gaps with rules, such as a weight guessed from a width. Those
    numbers say "Calculated Value" or "M-R relationship" and are left empty here. From a star's
    wobble alone one learns the least a planet can weigh, and the row says so (``atLeast``).

    A far star counts if its distance is good to 30%, not a tenth as elsewhere. Otherwise most
    planets found by the bending of light (microlensing), the farthest known, would be missing.
    The error is in the file (``lyOff``) where it is over a tenth. Many of their stars were never
    seen, only weighed: these get the usual light and heat of a star of that weight, and say so.
"""

from __future__ import annotations

import argparse
import csv
import html
import io
import json
import re
import urllib.parse
from collections.abc import Callable
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

from starsearch.data.http import fetch
from starsearch.data.planets import TAP
from starsearch.mapdata import startiles as tiles
from starsearch.mapdata.build import keeper
from starsearch.mapdata.space import direction
from starsearch.mapdata.systems import (
    REFUTED,
    VAGUE,
    mark,
    number,
    rounded,
    rows_in_tiles,
    warmth,
)

COLUMNS = (
    "pl_name", "hostname", "gaia_dr3_id", "glon", "glat", "sy_dist", "sy_disterr1", "sy_disterr2",
    "sy_vmag", "sy_gaiamag", "discoverymethod", "disc_year", "disc_refname", "pl_orbper",
    "pl_orbper_reflink", "pl_orbsmax", "pl_rade", "pl_radeerr1", "pl_radeerr2", "pl_rade_reflink",
    "pl_bmasse", "pl_bmassprov", "pl_bmasse_reflink", "pl_eqt", "pl_eqt_reflink", "st_teff",
    "st_mass", "st_rad", "st_teff_reflink", "pl_controv_flag",
)  # fmt: skip
WORST_DISTANCE = 0.3
#: What weighs less than this many Suns never lights up as a star.
LIGHTEST_STAR = 0.08
#: Names that are only a place in some survey's list. People know the star by another, if any.
SURVEY = re.compile(r"(KOI-\d|KIC \d|EPIC \d|TIC \d|TYC \d|2MASS J)")
#: Usual names that the archive does not give (Wikipedia's articles name both, 26 December 2026).
USUAL_NAMES = {"KOI-13": "Kepler-13", "KOI-55": "Kepler-70", "TYC 8998-760-1": "YSES 1"}
#: What is left of a dead star in a pulsar: a ball of about 12 km (Riley and others 2021, ApJL 918,
#: L27). Nobody has seen these shine. 100,000 K is a guess, and the brightness follows from both.
PULSAR_M, PULSAR_HEAT = 22.4, 1e5
#: White dwarfs for which the archive has a weight and no heat: heat, and width in Suns from weight
#: and gravity (J/MNRAS/508/3877, hydrogen model).
WHITE_DWARFS = {"5473389537569200896": (21650.0, 0.0064)}
WHITE_DWARF_PAPER = "Gentile Fusillo et al. 2021, 2021MNRAS.508.3877G"
#: The faintest a star can truly be. Beyond it, what shines there belongs to something else.
FAINTEST = 20.0
#: How far an orbit's size may be from what Kepler's third law makes of its year.
LAW, LAW_OF_OURS = 0.25, 0.05
#: A far star this near to one of our own list, in seconds of arc, is that star.
OWN_ARCSEC = 12.0
CREDIT = (
    "This research has made use of the NASA Exoplanet Archive, which is operated by the California "
    "Institute of Technology, under contract with the National Aeronautics and Space "
    "Administration under the Exoplanet Exploration Program."
)


def download() -> list[dict[str, str]]:
    query = f"select {','.join(COLUMNS)} from pscomppars order by pl_name"
    url = TAP + "?" + urllib.parse.urlencode({"query": query, "format": "csv"})
    rows = list(csv.DictReader(io.StringIO(fetch(url, timeout=300, retries=2)[1].decode("utf-8"))))
    if len(rows) < 6000:
        raise ValueError(f"the archive sent {len(rows)} planets, not some 6,500")
    return rows


def paper(link: str) -> str | None:
    """ "Han et al. 2024, 2024AJ....167...88H" from the archive's link, None for its own rules."""
    text = html.unescape(re.sub(r"<[^>]*>", "", link)).strip()
    if not text or text.startswith("Calculated"):
        return None
    code = re.search(r"/abs/([^/ ]+)", link)
    return f"{text}, {html.unescape(urllib.parse.unquote(code[1]))}" if code else text


def usual(rows: list[dict[str, str]]) -> Callable[[float], tuple[float, float]]:
    """True brightness and heat of a star that is still burning hydrogen, from its weight.

    Read off the archive's own stars: the middle one of those with about that weight."""
    known = {}
    for r in rows:
        mass, heat, v, pc, wide = (
            number(r[k]) for k in ("st_mass", "st_teff", "sy_vmag", "sy_dist", "st_rad")
        )
        if mass and heat and v and pc and wide and wide < 1.4 * max(mass, 0.12):
            known[r["hostname"]] = (np.log10(mass), v - 5 * np.log10(pc / 10), heat)
    table = np.array(sorted(known.values()))

    def of(mass: float) -> tuple[float, float]:
        nearest = np.argsort(np.abs(table[:, 0] - np.log10(mass)), kind="stable")[:15]
        light, heat = np.median(table[nearest, 1:], axis=0)
        return float(light), float(heat)

    return of


def planet(r: dict[str, str], number_of: Callable[[str | None], int | None]) -> dict:
    """One planet in the shape of our file."""
    wide, heavy = number(r["pl_rade"]), number(r["pl_bmasse"])
    size_from, weight_from = paper(r["pl_rade_reflink"]), paper(r["pl_bmasse_reflink"])
    error = max(abs(number(r[k]) or 0) for k in ("pl_radeerr1", "pl_radeerr2"))
    if size_from is None or (wide and error > VAGUE * wide):
        wide = None
    if weight_from is None or r["pl_bmassprov"] not in ("Mass", "Msini", "Msin(i)/sin(i)"):
        heavy = weight_from = None
    au = number(r["pl_orbsmax"])
    # A planet that was photographed glows by itself, being young. Its star says nothing about it.
    photographed = r["discoverymethod"] == "Imaging"
    seen = warm = number(r["pl_eqt"]) if photographed and paper(r["pl_eqt_reflink"]) else None
    if not photographed:
        warm = warmth(number(r["st_teff"]), number(r["st_rad"]), au) or number(r["pl_eqt"])
    papers = [size_from if wide else None, weight_from, paper(r["pl_orbper_reflink"]),
              paper(r["disc_refname"])]  # fmt: skip
    out = {
        "name": r["pl_name"], "periodD": rounded(number(r["pl_orbper"]), 6),
        "radiusEarth": rounded(wide, 3), "massEarth": rounded(heavy, 3), "au": rounded(au, 3),
        "warmK": rounded(warm, 3), "method": r["discoverymethod"], "year": int(r["disc_year"]),
        "from": list(dict.fromkeys(n for p in papers if (n := number_of(p)) is not None)),
    }  # fmt: skip
    if heavy and r["pl_bmassprov"] == "Msini":
        out["atLeast"] = True
    if seen:
        out["warmSeen"] = True
    if r["pl_controv_flag"] == "1":
        out["doubt"] = True
    return out


def host(r: dict[str, str], of_mass: Callable, number_of: Callable) -> dict | None:
    """The star of a row, or None if nobody knows well enough where it is or what shines there."""
    pc = number(r["sy_dist"])
    errors = [abs(number(r[k]) or 0) for k in ("sy_disterr1", "sy_disterr2")]
    if not pc or not max(errors) or max(errors) > WORST_DISTANCE * pc:
        return None
    mass, heat, guess = number(r["st_mass"]), number(r["st_teff"]), []
    v, g = number(r["sy_vmag"]), number(r["sy_gaiamag"])
    if v is None and g is not None:
        v = float(tiles.visual(np.array([g]), np.array([np.nan]))[0])
    pulsar = r["discoverymethod"] == "Pulsar Timing"
    if pulsar:
        light, heat, guess = PULSAR_M, PULSAR_HEAT, ["M", "heat"]
    elif v is not None:
        light = v - 5 * np.log10(pc / 10)
        if light > FAINTEST:
            return None
    elif mass and mass >= LIGHTEST_STAR:
        light, usual_heat = of_mass(mass)
        guess.append("M")
        if heat is None:
            heat = usual_heat
            guess.append("heat")
    else:
        return None
    sources = [number_of(paper(r["st_teff_reflink"]) or paper(r["disc_refname"]))]
    radius = number(r["st_rad"])
    gaia = r["gaia_dr3_id"].split()[-1] if r["gaia_dr3_id"] else None
    if gaia in WHITE_DWARFS:
        heat, radius = WHITE_DWARFS[gaia]
        sources.insert(0, number_of(WHITE_DWARF_PAPER))
    out = {
        "name": r["hostname"], "gaia": gaia,
        "l": round(float(r["glon"]), 5), "b": round(float(r["glat"]), 5),
        "ly": rounded(pc * tiles.LY_PER_PC), "M": round(float(light), 2), "heat": rounded(heat),
        "key": None, "row": None, "mass": rounded(mass), "radius": rounded(radius),
        "from": sources, "planets": [],
    }  # fmt: skip
    if max(errors) > 0.1 * pc:
        out["lyOff"] = round(100 * max(errors) / pc)
    if guess:
        out["guess"] = guess
    if pulsar or gaia in WHITE_DWARFS:
        out["dead"] = "pulsar" if pulsar else "white dwarf"
    return out


def same(a: dict, b: dict) -> bool:
    """Do two rows of one star mean the same planet? By name, by year, or by its orbit's size."""
    for what, slack in (("periodD", 0.005), ("au", 0.08)):
        if a["name"] == b["name"]:
            return True
        if a[what] and b[what]:
            return abs(a[what] / b[what] - 1) < slack
    return False


def settle(planet: dict, mass: float | None, ours: bool) -> None:
    """Empty one of two numbers that cannot both be true: the year or the orbit's size.

    Of a planet from the first step the size stays, since its warmth hangs on it. Elsewhere the
    year stays, because that is what was seen, and the size was worked out by someone."""
    if not (mass and planet["periodD"] and planet["au"]):
        return
    by_law = (mass * (planet["periodD"] / 365.25) ** 2) ** (1 / 3)
    if abs(by_law / planet["au"] - 1) > (LAW_OF_OURS if ours else LAW):
        for what in ("periodD",) if ours else ("au", "warmK"):
            planet[what] = None


def rename(host: dict) -> None:
    """Give a star that has only a survey's number the name of its planets, or the usual one, and
    its planets the name of their star."""
    if SURVEY.match(host["name"]):
        named = re.compile(r"((?:Kepler|K2|TOI)-\d+) [b-z]$")
        others = {m[1] for p in host["planets"] if (m := named.match(p["name"]))}
        usual_name = USUAL_NAMES.get(host["name"])
        host["name"] = usual_name or (others.pop() if len(others) == 1 else host["name"])
    if SURVEY.match(host["name"]):
        return
    for p in host["planets"]:
        letter = re.search(r" [b-z]$", p["name"])
        if SURVEY.match(p["name"]) and letter:
            p["name"] = host["name"] + letter[0]


def joined(file: dict, rows: list[dict[str, str]], near: set[str], own: np.ndarray) -> dict:
    """Our file with NASA's planets. ``near`` has the planets of our own stars, ``own`` where
    those stars stand. Stars we had keep their order, and new ones come after them by name."""
    sources = list(file["sources"])
    index = {s: i for i, s in enumerate(sources)}

    def number_of(text: str | None) -> int | None:
        if text is None:
            return None
        if text not in index:
            index[text] = len(sources)
            sources.append(text)
        return index[text]

    groups: dict[str, list[dict[str, str]]] = {}
    for r in rows:
        if r["pl_name"] not in near and r["pl_name"] not in REFUTED:
            groups.setdefault(r["hostname"], []).append(r)
    by_gaia = {h["gaia"]: h for h in file["hosts"]}
    by_name = {h["name"]: h for h in file["hosts"]}
    of_mass = usual(rows)
    sky = cKDTree(own)
    kept, new, lost = set(), [], {"no sure place or no light": 0, "round a star of our own": 0}
    for name, group in groups.items():
        gaia = group[0]["gaia_dr3_id"].split()[-1:]
        h = by_gaia.get(gaia[0]) if gaia else None
        h = h or by_name.get(name)
        if h is None:
            at = direction(float(group[0]["glon"]), float(group[0]["glat"]))
            if np.degrees(sky.query(at)[0]) * 3600 < OWN_ARCSEC:
                lost["round a star of our own"] += len(group)
                continue
            h = host(group[0], of_mass, number_of)
            if h is None:
                lost["no sure place or no light"] += len(group)
                continue
            new.append(h)
        # The archive says KOI-351 where people say Kepler-90. Our name stays unless it is a number.
        if h["name"].startswith("KOI-"):
            h["name"] = name
        had, h["planets"] = h["planets"], []
        for r in group:
            p = planet(r, number_of)
            if p["name"].startswith(name + " "):
                p["name"] = h["name"] + p["name"].removeprefix(name)
            old = next((q for q in had if same(q, p)), None)
            if old:
                had.remove(old)
                weighed = p["massEarth"] if old["massEarth"] is None else None
                filled = {k: p[k] for k, v in old.items() if v is None}
                extra = {k: p[k] for k in ("doubt", "atLeast") if k in p}
                if not weighed:
                    extra.pop("atLeast", None)
                papers = list(dict.fromkeys(old["from"] + p["from"]))
                p = old | filled | {"name": p["name"], "year": p["year"], "from": papers} | extra
            settle(p, h["mass"], ours=old is not None)
            h["planets"].append(p)
        rename(h)
        h["planets"].sort(key=lambda q: (q["au"] is None, q["au"] or 0, q["name"]))
        kept.add(id(h))
        if had:
            print(f"  no longer listed by NASA: {', '.join(q['name'] for q in had)}")
    gone = [h["name"] for h in file["hosts"] if id(h) not in kept]
    print(f"  stars without a planet at NASA: {', '.join(gone) or 'none'}\n  left out: {lost}")
    hosts = [h for h in file["hosts"] if id(h) in kept] + new
    credits = [c for c in file["credits"] if c != CREDIT] + [CREDIT]
    return file | {"credits": credits, "sources": sources, "hosts": hosts}


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--file", type=Path, default=Path("web/public/data/space/systems.json"))
    p.add_argument("--tiles", type=Path, default=Path("web/public/data/space/tiles"))
    p.add_argument("--own", type=Path, default=Path("web/public/data/map"))
    p.add_argument("--cache", type=Path, required=True)
    a = p.parse_args(argv)
    file = json.loads(a.file.read_text("utf-8"))
    if CREDIT in file["credits"]:
        raise SystemExit("NASA's planets are in this file already; run systems.py first")
    near = json.loads((a.own / "planets.json").read_text("utf-8"))["stars"]
    own = direction(*(np.fromfile(a.own / f"stars/{c}_deg.bin", "<f4") for c in ("glon", "glat")))
    rows = keeper(a.cache)("nasa_planets", download, COLUMNS)
    file = joined(file, rows, {q["name"] for planets in near.values() for q in planets}, own)
    where = rows_in_tiles(a.tiles)
    for h in file["hosts"]:
        h["key"], h["row"] = where.get(int(h["gaia"] or 0), (None, None))
    text = json.dumps(file, ensure_ascii=False, separators=(",", ":"))
    a.file.write_text(text + "\n", encoding="utf-8")
    mark(a.tiles, file["hosts"])
    print(
        f"{sum(len(h['planets']) for h in file['hosts']):,} planets of {len(file['hosts']):,} "
        f"stars, {sum(h['key'] is not None for h in file['hosts'])} of them in the tiles, "
        f"{len(file['sources']):,} sources, {len(text) // 1024} kB"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
