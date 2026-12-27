"""The names people use for planets and their stars, beside those that our lists carry.

Study tier: SUPPORTING

Approach and trade-offs:
    Our map calls a star by its number in one catalogue ("HIP 114189") and a planet by NASA's
    short form ("51 Peg b"). People look for HR 8799 and for 51 Pegasi b, or for Dimidium.
    NASA's archive keeps every name of a planet's star, so it is asked once for each star on our
    near list and for each far one that has an official name. Matching is by NASA's own planet
    name, never by a likeness of names. What it cannot tell is which of forty names a person
    knows, so that is a rule: NASA's own choice for the star, spelled out ("tau Cet" becomes
    "Tau Ceti"). A few famous stars have no planet, or a better name than NASA's choice. Those
    stand in ``KNOWN``, by hand.

    Official names are those that the International Astronomical Union accepted. The archive
    does not mark them, but they are the only ones without a digit that belong to a planet
    alone. The first build was held against the union's list as Wikipedia has it: 131 of our
    planets were found on both by star and period, all with the same name. Four were spelled
    with other accents; ``UNION`` has them as the union writes them.
"""

from __future__ import annotations

import argparse
import html
import json
import re
import urllib.parse
from collections.abc import Iterable
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

from starsearch.data.http import fetch
from starsearch.mapdata.build import keeper

ALIASES = "https://exoplanetarchive.ipac.caltech.edu/cgi-bin/Lookup/nph-aliaslookup.py?objname="
CREDIT = (
    "Names of planets and their stars: NASA Exoplanet Archive, its lookup service. Official names: "
    "International Astronomical Union, NameExoWorlds."
)
#: Far stars whose planets have an official name (the union's lists of 2015, 2019 and 2022).
#: Asking for all 4,222 would take hours and bring no more.
FAR = (
    "8 UMi, BD+14 4559, BD-17 63, HAT-P-12, HAT-P-14, HAT-P-15, HAT-P-2, HAT-P-21, HAT-P-26, "
    "HAT-P-29, HAT-P-3, HAT-P-34, HAT-P-36, HAT-P-38, HAT-P-40, HAT-P-42, HAT-P-5, HAT-P-6, "
    "HAT-P-9, HATS-72, HD 100777, HD 102117, HD 102956, HD 108147, HD 109246, HD 117618, HD "
    "118203, HD 130322, HD 131496, HD 136418, HD 137388, HD 145457, HD 148427, HD 149026, HD "
    "149143, HD 1502, HD 152581, HD 153950, HD 156411, HD 16175, HD 164604, HD 168746, HD 17156, "
    "HD 175541, HD 181342, HD 181720, HD 18742, HD 205739, HD 206610, HD 208487, HD 20868, HD "
    "212771, HD 221287, HD 224693, HD 23079, HD 231701, HD 28678, HD 30856, HD 38283, HD 4208, HD "
    "43197, HD 45350, HD 45652, HD 48265, HD 49674, HD 63454, HD 63765, HD 6434, HD 68988, HD "
    "7199, HD 73534, HD 75898, HD 82886, HD 83443, HD 85390, HD 8574, HD 86081, HD 95086, HD "
    "96063, HD 98219, HIP 65426, LTT 9779, PSR B1257+12, TrES-3, WASP-121, WASP-13, WASP-15, "
    "WASP-161, WASP-166, WASP-17, WASP-19, WASP-21, WASP-22, WASP-32, WASP-34, WASP-38, WASP-39, "
    "WASP-43, WASP-50, WASP-52, WASP-6, WASP-60, WASP-62, WASP-63, WASP-64, WASP-69, WASP-71, "
    "WASP-72, WASP-79, WASP-80, XO-1, XO-4, XO-5"
).split(", ")
GREEK = dict(
    zip(
        "alf bet gam del eps zet eta tet iot kap lam mu nu ksi xi omi pi rho sig tau ups phi chi "
        "psi ome".split(),
        "Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda Mu Nu Xi Xi Omicron Pi "
        "Rho Sigma Tau Upsilon Phi Chi Psi Omega".split(),
        strict=True,
    )
)
#: "Of Pegasus" and so on, as a star's name has it.
GENITIVES = dict(
    pair.split(":")
    for pair in """And:Andromedae Ant:Antliae Aps:Apodis Aqr:Aquarii Aql:Aquilae Ara:Arae
    Ari:Arietis Aur:Aurigae Boo:Boötis Cae:Caeli Cam:Camelopardalis Cnc:Cancri CVn:Canum_Venaticorum
    CMa:Canis_Majoris CMi:Canis_Minoris Cap:Capricorni Car:Carinae Cas:Cassiopeiae Cen:Centauri
    Cep:Cephei Cet:Ceti Cha:Chamaeleontis Cir:Circini Col:Columbae Com:Comae_Berenices
    CrA:Coronae_Australis CrB:Coronae_Borealis Crv:Corvi Crt:Crateris Cru:Crucis Cyg:Cygni
    Del:Delphini Dor:Doradus Dra:Draconis Equ:Equulei Eri:Eridani For:Fornacis Gem:Geminorum
    Gru:Gruis Her:Herculis Hor:Horologii Hya:Hydrae Hyi:Hydri Ind:Indi Lac:Lacertae Leo:Leonis
    LMi:Leonis_Minoris Lep:Leporis Lib:Librae Lup:Lupi Lyn:Lyncis Lyr:Lyrae Men:Mensae
    Mic:Microscopii Mon:Monocerotis Mus:Muscae Nor:Normae Oct:Octantis Oph:Ophiuchi Ori:Orionis
    Pav:Pavonis Peg:Pegasi Per:Persei Phe:Phoenicis Pic:Pictoris Psc:Piscium PsA:Piscis_Austrini
    Pup:Puppis Pyx:Pyxidis Ret:Reticuli Sge:Sagittae Sgr:Sagittarii Sco:Scorpii Scl:Sculptoris
    Sct:Scuti Ser:Serpentis Sex:Sextantis Tau:Tauri Tel:Telescopii Tri:Trianguli
    TrA:Trianguli_Australis Tuc:Tucanae UMa:Ursae_Majoris UMi:Ursae_Minoris Vel:Velorum
    Vir:Virginis Vol:Volantis Vul:Vulpeculae""".split()
)
#: The union's own spelling where the archive's differs.
UNION = {"Ditsö": "Ditsö̀", "Koyopa̕": "Koyopaʼ", "Ixbalanque": "Ixbalanqué", "Kua'kua": "Kuaꞌkua"}
#: Kinds of number that people do type, the best known first.
WORTH = ["HR", "GJ", "Ross", "Wolf", "HD", "LHS", "TOI", "Kepler", "K2", "WASP"]
#: What people call some famous stars, by their number in the Hipparcos catalogue.
KNOWN = {
    3829: "Van Maanen's Star", 8102: "Tau Ceti", 21479: "R Doradus", 24186: "Kapteyn's Star",
    24575: "AE Aurigae", 26221: "Theta1 Orionis C", 26549: "Sigma Orionis",
    27204: "Mu Columbae", 27321: "Beta Pictoris", 29295: "Gliese 229", 39953: "Gamma Velorum",
    54035: "Lalande 21185", 57939: "Groombridge 1830", 64924: "61 Virginis", 67261: "HR 5171",
    77442: "R Coronae Borealis", 79672: "18 Scorpii", 81377: "Zeta Ophiuchi",
    88601: "70 Ophiuchi", 89825: "Gliese 710", 91009: "BY Draconis", 100044: "P Cygni",
    104214: "61 Cygni", 107259: "Garnet Star", 108870: "Epsilon Indi", 110991: "Delta Cephei",
    112460: "EV Lacertae", 117863: "Rho Cassiopeiae",
}  # fmt: skip
LETTER = re.compile(r" [a-i]$|\.\d\d$")


def spelled(name: str) -> str:
    """A star's or planet's name with its constellation and Greek letter written out."""
    words = name.split()
    if words[0] in ("GJ", "Gl"):
        return " ".join(["Gliese", *words[1:]])
    if len(words) < 2 or words[1] not in GENITIVES:
        return name
    letter = re.fullmatch(r"([a-z]+)(\d?)", words[0])
    if letter and letter[1] in GREEK:
        words[0] = GREEK[letter[1]] + letter[2]
    words[0] = re.sub(r"^V0+", "V", words[0])  # "V0391 Peg" is V391 Pegasi
    return " ".join([words[0], GENITIVES[words[1]].replace("_", " "), *words[2:]])


def official(names: Iterable[str]) -> str | None:
    """The one name that is a word and no number, or None. Of two spellings the first."""
    for name in map(html.unescape, names):
        words = name.split()
        a_word = re.fullmatch(r"[^\W\d]{2}\D*", name) and not LETTER.search(name)
        if a_word and words[0] not in GREEK and not GENITIVES.keys() & set(words):
            return UNION.get(name, name)
    return None


def ask(planet: str) -> dict[str, dict[str, list[str]]]:
    """All names of a planet's star and of the planets round it."""
    url = ALIASES + urllib.parse.quote(planet)
    answer = json.loads(fetch(url, retries=4, timeout=60)[1])
    if answer["manifest"].get("lookup_status") != "OK":
        raise ValueError(f"the archive does not know {planet}")
    has = answer["system"]["objects"]
    return {
        "stars": {k: v["alias_set"]["aliases"] for k, v in has["stellar_set"]["stars"].items()},
        "planets": {k: v["alias_set"]["aliases"] for k, v in has["planet_set"]["planets"].items()},
    }


def build(near: dict[str, list[str]], far: dict[str, list[str]], numbered: set[str],
          answers: dict[str, dict]) -> dict:  # fmt: skip
    """``near`` and ``far``: a star's id or name, and its planets. ``numbered``: ids of near stars
    that our map can call only by a number. ``answers``: by the first planet of each star."""
    planets, stars, hosts = {}, {}, {}
    for key, names in [*near.items(), *far.items()]:
        for name in names:
            if (full := spelled(name)) != name:
                planets[name] = {"spelled": full}
        if (told := answers.get(names[0])) is None:
            continue
        for name in names:
            if word := official(told["planets"].get(name, [])):
                planets[name] = {"official": word, **planets.get(name, {})}
        host = LETTER.sub("", names[0])
        aliases = told["stars"].get(host, [])
        if key in far:
            if word := official(aliases):
                hosts[key] = word
        elif key in numbered:
            known = [a for w in WORTH for a in aliases if re.fullmatch(rf"{w}[ -]\d+", a)]
            best = known[0] if host.startswith("HIP") and known else host
            also = [a for a in known if a != best][:4]
            stars[key] = {"name": spelled(best), **({"also": also} if also else {})}
    return {
        "format": "star-search-planet-names", "version": 1, "credit": CREDIT,
        "planets": dict(sorted(planets.items())), "stars": stars, "hosts": hosts,
    }  # fmt: skip


def famous(stars: dict[str, dict], web: Path) -> dict[str, dict]:
    """``stars`` with the names in ``KNOWN``. The name that a star had still finds it."""
    text = json.loads((web / "map/stars/text.json").read_text("utf-8"))["name"]
    ids = np.fromfile(web / "map/stars/star_id.bin", "<u4").tolist()
    rows = {h: i for i, h in enumerate(np.fromfile(web / "map/stars/hip.bin", "<u4").tolist())}
    out = dict(stars)
    for hip, name in KNOWN.items():
        key, listed = str(ids[rows[hip]]), text[rows[hip]]
        had = stars.get(key, {})
        # why: a HIP number is always searched for, so it needs no place here.
        also = [spelled(listed), listed, had.get("name"), *had.get("also", [])]
        also = [a for a in dict.fromkeys(also) if a and a != name and not a.startswith("HIP ")]
        out[key] = {"name": name, **({"also": also} if also else {})}
    return out


def ours(web: Path) -> tuple[dict[str, list[str]], dict[str, list[str]], set[str]]:
    """Our near stars, our far ones, and the near ones that have only a number."""
    near = json.loads((web / "map/planets.json").read_text("utf-8"))["stars"]
    far = json.loads((web / "space/systems.json").read_text("utf-8"))["hosts"]
    text = json.loads((web / "map/stars/text.json").read_text("utf-8"))
    ids = np.fromfile(web / "map/stars/star_id.bin", "<u4").tolist()
    shown = {str(i): p or n for i, p, n in zip(ids, text["proper"], text["name"], strict=True)}
    return (
        {k: [p["name"] for p in ps] for k, ps in near.items()},
        {h["name"]: [p["name"] for p in h["planets"]] for h in far},
        {k for k in near if shown[k].startswith("HIP ")},
    )


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--web", type=Path, default=Path("web/public/data"))
    p.add_argument("--cache", type=Path, required=True)
    a = p.parse_args(argv)
    near, far, numbered = ours(a.web)
    asked = [ps[0] for ps in near.values()] + [ps[0] for h, ps in far.items() if h in FAR]
    with ThreadPoolExecutor(3) as pool:  # why: three at once is what the service answers calmly
        told = keeper(a.cache)("planet_names", lambda: list(pool.map(ask, asked)), asked)
    out = build(near, far, numbered, dict(zip(asked, told, strict=True)))
    out["stars"] = famous(out["stars"], a.web)
    text = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    (a.web / "map/planet-names.json").write_text(text + "\n", "utf-8")
    given = sum("official" in p for p in out["planets"].values())
    print(f"{given} official names of planets, {len(out['stars'])} stars with a known name")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
