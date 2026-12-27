"""The guide: which things on the map have an encyclopedia article, and what it says first.

Study tier: SUPPORTING

Approach and trade-offs:
    Wikidata (CC0) knows which English Wikipedia article is about which catalogue number, so the
    match is made by number: Hipparcos for stars, NGC, IC and PGC for galaxies and clusters. Only
    planets, which every catalogue spells its own way, are matched by name, with everything but
    letters and digits taken out. Matching by position would find more, and would also give one
    star the story of another beside it.

    From each article we keep its first sentences word for word, with the number of the exact
    version they were read in, because a quotation can be checked and a summary by a machine
    cannot. The price is that some read stiffly. The hand-written facts (`facts.json`) stay the
    better reading where there are any.

    The number of languages that have an article says how well known a thing is. It is a poor
    measure of how interesting it is and a good one of whether somebody has heard of it.

    Nicknames, and how bright galaxies and clusters look, come from OpenNGC (CC BY-SA 4.0), so what
    is built here carries that licence, as Wikipedia's words do.

Usage: ``python -m starsearch.mapdata.guide --cache data/cache/guide``. Asking takes about an
hour the first time, because Wikipedia allows an unnamed program only a few questions a minute.
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import re
import time
import urllib.error
import urllib.parse
from collections.abc import Callable, Iterable
from datetime import UTC, datetime
from pathlib import Path

import numpy as np

from starsearch.data.http import fetch
from starsearch.data.vizier import parse_tsv
from starsearch.mapdata.spoken import SPOKEN, number, others

SHARDS = 64
AGENT = "astronomy-data-build/1.0"
WIKIDATA = "https://query.wikidata.org/sparql"
WIKIPEDIA = "https://en.wikipedia.org/w/api.php"
OPENNGC = "https://raw.githubusercontent.com/mattiaverga/OpenNGC/master/database_files/NGC.csv"
BORDERS = "https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=VI/42/data&-out.max=unlimited"
#: A quotation this long still fits a card on a phone.
LONGEST = 420
MAG = re.compile(r"-?\d+(\.\d+)?")
#: The last of the lists NGC, IC and Messier was printed in 1908: nothing in them was found later.
LISTED = re.compile(r"(NGC|IC|Messier) \d")
LISTS_END = 1908
#: Who found it, where Wikidata is wrong or does not say, and the page where we read it.
FINDERS = {
    "galaxies:Messier 31": {  # Wikidata: 1964, a slip for 964
        "by": "Abd al-Rahman al-Sufi", "year": 964,
        "found_source": "https://researchonline.jcu.edu.au/28854/",
    },
}  # fmt: skip

ARTICLE = """?a schema:about ?s; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?t.
  ?s wikibase:sitelinks ?n."""
FOUND = """OPTIONAL { ?s wdt:P61 ?b. ?b rdfs:label ?bl. FILTER(LANG(?bl) = "en") }
  OPTIONAL { ?s wdt:P575 ?d }"""
WHO = '(GROUP_CONCAT(DISTINCT ?bl; separator="|") AS ?by) (MIN(YEAR(?d)) AS ?y)'
QUESTIONS = {
    "hip": f"""SELECT ?s ?t ?n ?code WHERE {{ ?s p:P528 ?c. ?c ps:P528 ?code; pq:P972 wd:Q537199.
  {ARTICLE} }}""",
    "ngc": f"SELECT ?s ?t ?n ?code {WHO} WHERE {{ ?s wdt:P3208 ?code. {ARTICLE} {FOUND} }}"
    " GROUP BY ?s ?t ?n ?code",
    "pgc": f"SELECT ?s ?t ?n ?code {WHO} WHERE {{ ?s wdt:P4095 ?code. {ARTICLE} {FOUND} }}"
    " GROUP BY ?s ?t ?n ?code",
    "planet": f"SELECT ?s ?t ?n ?code {WHO} WHERE {{ ?s wdt:P5653 ?code. {ARTICLE} {FOUND} }}"
    " GROUP BY ?s ?t ?n ?code",
}
#: Articles whose title is not the name on our card.
WORLDS = {
    "The Sun": "Sun", "Mercury": "Mercury (planet)", "Venus": "Venus", "Earth": "Earth",
    "Moon": "Moon", "Mars": "Mars", "Jupiter": "Jupiter", "Saturn": "Saturn",
    "Uranus": "Uranus", "Neptune": "Neptune", "Pluto": "Pluto", "Charon": "Charon (moon)",
    "Io": "Io (moon)", "Europa": "Europa (moon)", "Ganymede": "Ganymede (moon)",
    "Callisto": "Callisto (moon)", "Enceladus": "Enceladus", "Titan": "Titan (moon)",
    "Triton": "Triton (moon)",
}  # fmt: skip
#: Small galaxies near us, which Wikidata seldom numbers. Chosen by hand and each one read, because
#: a name alone misleads: "Carina II" is a car.
SAME = """Antlia Dwarf|Aquarius Dwarf|Aquarius II|Antlia II|Canes Venatici I|Canes Venatici II
Carina III|Cetus Dwarf|Draco Dwarf|Eridanus II|Fornax Dwarf|KKR 25|Large Magellanic Cloud|Leo A
Leo T|Phoenix Dwarf|Pisces II|Reticulum II|Segue 1|Segue 2|Sextans A|Sextans B
Small Magellanic Cloud|Tucana Dwarf|Tucana IV|UKS 2323-326|Ursa Minor Dwarf|Willman 1
Andromeda I|Andromeda II|Andromeda III|Andromeda V|Andromeda IX|Andromeda X|Andromeda XI
Andromeda XIV|Andromeda XVII|Andromeda XVIII|Andromeda XIX|Andromeda XXI|Andromeda XXII"""
DWARFS = {n: n for n in re.split(r"[|\n]", SAME)} | {
    "Andromeda VI": "Pegasus Dwarf Spheroidal Galaxy", "Andromeda VII": "Cassiopeia Dwarf",
    "Bootes I": "Boötes I", "Bootes II": "Boötes II", "Bootes III": "Boötes III",
    "Carina Dwarf": "Carina Dwarf Spheroidal Galaxy",
    "Coma Berenices Dwarf": "Coma Berenices (dwarf galaxy)", "Crater II": "Crater 2 Dwarf",
    "GR 8": "GR 8 (galaxy)", "Hercules Dwarf": "Hercules (dwarf galaxy)",
    "LGS 3": "Pisces Dwarf", "Leo I": "Leo I (dwarf galaxy)", "Leo II": "Leo II (dwarf galaxy)",
    "Leo IV": "Leo IV (dwarf galaxy)", "Leo V": "Leo V (dwarf galaxy)",
    "Pegasus Dwarf": "Pegasus Dwarf Irregular Galaxy",
    "Sagittarius Dwarf": "Sagittarius Dwarf Spheroidal Galaxy",
    "Sagittarius Dwarf Irregular": "Sagittarius Dwarf Irregular Galaxy",
    "Sculptor Dwarf": "Sculptor Dwarf Galaxy", "Sextans Dwarf": "Sextans Dwarf Spheroidal",
    "Ursa Major I": "Ursa Major I Dwarf", "Ursa Major II": "Ursa Major II Dwarf",
    "WLM": "Wolf–Lundmark–Melotte",
}  # fmt: skip
#: Nebulae. Those with an NGC number are matched by it; the rest were chosen by hand and each one
#: read, because Wikipedia's "SB 35" is a law about houses and its "HB3" a light bulb.
CLOUDS = {n: n for n in re.split(r"[|\n]", """Orion Nebula|Carina Nebula|Lagoon Nebula|Eagle Nebula
Omega Nebula|Trifid Nebula|Rosette Nebula|North America Nebula|California Nebula|Flame Nebula
Heart Nebula|IC 1396|Bubble Nebula|Crescent Nebula|Crab Nebula|Cassiopeia A|Veil Nebula
Kepler's Supernova|SN 1006|Simeis 147|3C 58|Ring Nebula|Helix Nebula|Dumbbell Nebula
Cat's Eye Nebula|Owl Nebula|Saturn Nebula|Eskimo Nebula|RCW 34|RCW 38|Sh 2-101|Sh 2-170|Sh 2-228
Sh 2-297|Sh 2-54|CTB 1|Puppis A|RCW 103|RCW 114|W49B|Abell 13|Abell 30|Abell 31|Abell 33|Abell 36
Abell 39|Abell 48|Abell 63|Abell 7|Abell 78|BD+30 3639|CVMP 1|DdDm 1|ETHOS 1|IC 1266|IC 1295
IC 1297|IC 2149|IC 2448|IC 289|IC 418|IC 4406|IC 4593|IC 4634|IC 4642|IC 4997|IC 5217|LoTr 4
LoTr 5|MWP 1|Mz 1|Ou 5|PuWe 1|SuWt 2|WeBo 1""")} | {
    "Abell 21": "Medusa Nebula", "Blue Snowball Nebula": "NGC 7662", "Bow Tie Nebula": "NGC 40",
    "Cat's Paw Nebula": "NGC 6334", "Cocoon Nebula": "IC 5146", "Flaming Star Nebula": "IC 405",
    "Ghost of Jupiter": "NGC 3242", "Hen 3-1357": "Stingray Nebula", "Hu 2-1": "Humason 2-1",
    "IC 3568": "Lemon Slice Nebula", "Jellyfish Nebula": "IC 443", "JnEr 1": "Jones-Emberson 1",
    "Kes 75": "Kesteven 75", "Lambda Orionis Ring": "Sh 2-264", "Lobster Nebula": "NGC 6357",
    "NGC 2371-72": "NGC 2371-2", "NGC 650/1": "Little Dumbbell Nebula",
    "Pacman Nebula": "NGC 281", "RCW 86": "SN 185",
    "RX J0852.0-4622": "RX J0852.0−4622", "Running Chicken Nebula": "IC 2944",
    "Sh 2-142": "NGC 7380", "Sh 2-171": "NGC 7822", "Sh 2-236": "NGC 1893",
    "Sh 2-237": "NGC 1931", "Sh 2-86": "NGC 6820 and NGC 6823", "Skull Nebula": "NGC 246",
    "SNR G1.9+0.3": "G1.9+0.3", "Soul Nebula": "Westerhout 5",
    "Southern Ring Nebula": "NGC 3132", "Thor's Helmet": "NGC 2359",
    "Tycho's Supernova": "SN 1572", "Vela Supernova Remnant": "Vela supernova remnant",
    "W3": "NGC 896", "W51": "Westerhout 51",
}  # fmt: skip
#: Black holes that feed on a star. The other four have no article of their own (2026-12-25).
FEEDERS = {n: n for n in """Cygnus X-1|V404 Cygni|A0620-00|GRS 1915+105|MAXI J1820+070
XTE J1118+480|GS 2000+25|GRO J0422+32|LMC X-1|LMC X-3""".replace("\n", "|").split("|")} | {
    "GRO J1655-40": "GRO J1655−40", "V4641 Sgr": "V4641 Sagittarii",
    "XTE J1550-564": "XTE J1550−564", "4U 1543-47": "4U 1543−475",
    "XTE J1650-500": "XTE J1650−500", "GRS 1124-684": "GRS 1124−683",
}  # fmt: skip
Ask = Callable[[str, str], str]


def shard_of(key: str) -> int:
    """Which file a thing is in: the FNV-1a hash of its key. `articles.ts` does the same."""
    h = 0x811C9DC5
    for b in key.encode():
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return h % SHARDS


def plain(name: str) -> str:
    return re.sub(r"[^a-z0-9]", "", name.lower())


def first_sentences(text: str, longest: int = LONGEST) -> str:
    """As many whole sentences from the start as fit; a first one that does not is cut at a word."""
    text = re.sub(r"\(\s*[;,]?\s*\)", "", text.split("\n")[0])  # a sound clip leaves empty brackets
    text = re.sub(r"\(\s*[;,]?\s*", "(", re.sub(r"\[\d+\]", "", text))  # and a stray note's number
    text = re.sub(r"\s+", " ", text).replace(" ,", ",").replace(" .", ".").strip()
    out = ""
    # A full stop ends a sentence unless a single letter or a common short form stands before it.
    short = "".join(rf"(?<!\b{w}\.)" for w in ("[A-Za-z]", "approx", *"lit St Dr ca vs No".split()))
    for s in re.split(rf"{short}(?<=[.!?])\s+(?=[A-Z0-9\"“])", text.replace("e.g. ", "e.g.\u00a0")):
        if len(out) + len(s) + 1 > longest:
            break
        out = f"{out} {s}".strip()
    # An article's first line can break off in the middle of a sentence: leave that one out.
    if out[-1:] in (",", ";", ":") and re.search(r"[.!?] ", out):
        out = re.sub(r"(?<=[.!?]) [^.!?]*$", "", out)
    if out == "":
        out = text[: longest - 1].rsplit(" ", 1)[0].rstrip(",;:") + "…" if text else ""
    return out.replace("\u00a0", " ")


def openngc(text: str) -> dict[str, dict]:
    """By the name we use (NGC 1, IC 2, Messier 3): PGC number, V or B magnitude, nicknames."""
    out: dict[str, dict] = {}
    for r in csv.DictReader(io.StringIO(text), delimiter=";"):
        m = re.fullmatch(r"(NGC|IC)0*(\d+)", r["Name"])
        if m is None or r["Type"] in ("Dup", "NonEx"):
            continue
        pgc = re.search(r"\bPGC 0*(\d+)", r["Identifiers"])
        v, b = r["V-Mag"], r["B-Mag"]
        mag = v or b
        e = {
            "name": f"{m[1]} {m[2]}",
            "pgc": int(pgc[1]) if pgc else None,
            "mag": round(float(mag), 1) if MAG.fullmatch(mag) else None,
            "also": [n.strip() for n in r["Common names"].split(",") if n.strip()],
        }
        out[e["name"]] = e
        if r["M"]:
            out[f"Messier {int(r['M'])}"] = e
        if e["pgc"] is not None:
            out.setdefault(f"PGC {e['pgc']}", e)
    return out


def article(r: dict) -> dict:
    """One row of an answer from Wikidata, as we keep it."""
    out = {"title": r["t"], "item": r["s"].rsplit("/", 1)[-1], "known": int(r["n"])}
    by = [b for b in (r.get("by") or "").split("|") if b]
    if by and len(by) <= 3:
        out["by"] = " and ".join([", ".join(by[:-1]), by[-1]] if len(by) > 1 else by)
    if re.fullmatch(r"1\d{3}|20\d\d", r.get("y") or ""):
        out["year"] = int(r["y"])
    return out


def best(rows: Iterable[dict], number: Callable[[dict], object]) -> dict:
    """By catalogue number: the article in the most languages, where several claim the number."""
    out: dict = {}
    for r in rows:
        n = number(r)
        if n is not None and (n not in out or int(r["n"]) > out[n]["known"]):
            out[n] = article(r)
    return out


def match(answers: dict[str, list[dict]], ngc: dict[str, dict], ours: dict) -> dict[str, dict]:
    """By key ("star:32349", "galaxies:NGC 1300", "planet:Kepler-10 b"): the article."""

    def hip(r: dict) -> int | None:
        m = re.fullmatch(r"(?:HIP )?(\d+)", r["code"].strip())
        return int(m[1]) if m else None

    def number(r: dict) -> int | None:
        return int(r["code"]) if r["code"].isdigit() else None

    by_hip, by_ngc = best(answers["hip"], hip), best(answers["ngc"], number)
    by_pgc = best(answers["pgc"], number)
    found: dict[str, dict] = {}
    for star, h, name in ours["stars"]:
        if h in by_hip:
            found[f"star:{star}"] = {**by_hip[h], "name": name}
        if name in ours["pages"]:  # Wikidata gives the number of Sirius to its brighter half only
            found[f"star:{star}"] = {"title": ours["pages"][name], "name": name, "known": 0}
    for layer in ("galaxies", "clusters", "globulars"):
        for name in ours[layer]:
            entry = ngc.get(name)
            official = entry["name"] if entry else name
            m = re.fullmatch(r"NGC (\d+)", official)
            a = by_ngc.get(int(m[1])) if m else None
            if a is None and layer == "galaxies":
                p = re.fullmatch(r"PGC (\d+)", name)
                a = by_pgc.get(entry["pgc"] if entry else int(p[1]) if p else None)
            if a is None and layer == "galaxies" and name in DWARFS:
                a = {"title": DWARFS[name], "known": 0}
            if a is None and not (entry and entry["also"]):
                continue
            extra = {k: entry[k] for k in ("mag", "also") if entry and entry[k]}
            found[f"{layer}:{name}"] = {**(a or {}), **extra, "name": name}
    for name, also, kind in ours["nebulae"]:
        m = re.search(r"\b(NGC|IC) (\d+)$", name) or re.search(r"\b(NGC|IC) (\d+)", also)
        a = by_ngc.get(int(m[2])) if m and m[1] == "NGC" else None
        title = CLOUDS.get(name)
        if a is None or title not in (None, a["title"]):
            a = {"title": title, "known": 0} if title else None
        # why only a dying star's shell: elsewhere the number is the light of the stars inside.
        mag = ngc.get(f"{m[1]} {m[2]}", {}).get("mag") if m and kind == "planetary" else None
        if a or mag is not None:
            found[f"nebulae:{name}"] = {
                **(a or {}), **({} if mag is None else {"mag": mag}), "name": name,
            }  # fmt: skip
    titles: dict[str, dict] = {}
    for r in answers["planet"]:
        for spelling in (r["t"], r["code"].split("--")[0]):
            titles.setdefault(plain(spelling), article(r))
    for name in ours["planets"]:
        a = titles.get(plain(name))
        if a is not None:
            found[f"planet:{name}"] = {**a, "name": name}
    stars = {name for _, _, name in ours["stars"]}
    for name, title in ours["pages"].items():
        if name in stars:
            continue
        found[f"name:{name}"] = {"title": title, "name": name, "known": 0}
    for key, f in found.items():
        in_a_list = LISTED.match(key.split(":")[1]) or LISTED.match(f.get("title", ""))
        if in_a_list and f.get("year", 0) > LISTS_END:
            del f["year"]
        f.update(FINDERS.get(key, {}))
    # From here on each thing has the name people say, and its number is one of its other names.
    for layer, names in SPOKEN.items():
        listed = {n[0] if layer == "nebulae" else n for n in ours[layer]}
        for old in listed & names.keys():
            f = found.pop(f"{layer}:{old}", {})
            also = [*f.get("also", []), *others(layer, old)]
            found[f"{layer}:{names[old]}"] = {**f, "name": names[old], "also": also}
    return found


def ours(web: Path) -> dict:
    """Names and numbers of the things on the map, from the files the site ships."""
    stars = web / "map" / "stars"
    text = json.loads((stars / "text.json").read_text("utf-8"))
    names = json.loads((web / "deep" / "names.json").read_text("utf-8"))
    ids, hips = (np.fromfile(stars / f"{c}.bin", "<u4").tolist() for c in ("star_id", "hip"))
    planets = json.loads((web / "map" / "planets.json").read_text("utf-8"))["stars"]
    facts = json.loads((web / "space" / "facts.json").read_text("utf-8"))["entries"]
    clouds = json.loads((web / "space" / "nebulae.json").read_text("utf-8"))["list"]
    shown = [p or n for p, n in zip(text["proper"], text["name"], strict=True)]
    return {
        "stars": list(zip(ids, hips, shown, strict=True)),
        **{k: [number(k, n) for n in names[k]] for k in ("galaxies", "clusters", "globulars")},
        "nebulae": [(number("nebulae", c["name"]), c["also"], c["kind"]) for c in clouds],
        "planets": [p["name"] for ps in planets.values() for p in ps],
        "pages": {**WORLDS, **FEEDERS, **{n: e["page"] for n, e in facts.items()}},
    }


def question(titles: list[str]) -> str:
    """The address that answers with the first section of up to twenty articles."""
    q = {
        "action": "query", "format": "json", "formatversion": "2", "redirects": "1",
        "prop": "extracts|revisions|pageprops", "exintro": "1", "explaintext": "1",
        "exlimit": "20", "rvprop": "ids|timestamp", "ppprop": "wikibase_item|disambiguation",
        "titles": "|".join(titles),
    }  # fmt: skip
    return f"{WIKIPEDIA}?{urllib.parse.urlencode(q)}"


def pages(titles: list[str], answer: dict) -> dict[str, dict]:
    """By the title we asked for: the page we got, following Wikipedia's own redirects."""
    query = answer["query"]
    renamed = {r["from"]: r["to"] for k in ("normalized", "redirects") for r in query.get(k, [])}
    by_title = {p["title"]: p for p in query["pages"]}
    out = {}
    for title in titles:
        final, seen = title, set()
        while final in renamed and final not in seen:
            seen.add(final)
            final = renamed[final]
        p = by_title.get(final, {})
        props = p.get("pageprops", {})
        out[title] = {
            "title": final,
            "extract": p.get("extract", ""),
            "item": props.get("wikibase_item", ""),
            "revision": p.get("revisions", [{}])[0].get("revid", 0),
            "list": "disambiguation" in props,
        }
    return out


def read_articles(
    titles: list[str], read: Callable[[str], str], kept: Path, say: Callable[[str], None]
) -> dict[str, dict]:
    """The first sentences of each article and the version they stand in, twenty at a time.

    Every page read is kept in one file, by its title, so a run that is cut short goes on where it
    stopped, whatever has been added to the list since.
    """
    have: dict[str, dict] = json.loads(kept.read_text("utf-8")) if kept.exists() else {}
    missing = [t for t in titles if t not in have]
    for i in range(0, len(missing), 20):
        some = missing[i : i + 20]
        have |= pages(some, json.loads(read(question(some))))
        kept.write_text(json.dumps(have, ensure_ascii=False), "utf-8")
        say(f"{len(titles) - len(missing) + min(i + 20, len(missing))} of {len(titles)} articles")
    out = {}
    for title in titles:
        p = have[title]
        says = first_sentences(p["extract"])
        if len(says) >= 30 and not p["list"] and p["revision"] > 0:
            out[title] = {k: p[k] for k in ("title", "revision", "item")} | {"says": says}
    return out


def borders(text: str) -> list[list]:
    """Constellation borders (Roman 1987): right ascension from and to (hours), declination, name.

    In the order of the table: the first row whose span holds a place, going from the north pole
    southwards, names its constellation. Places are of the year 1875.
    """
    rows = [[*(round(float(r[c]), 4) for c in ("RA_low", "RA_up", "DE_low")), r["const"]]
            for r in parse_tsv(text)]  # fmt: skip
    if len(rows) != 357:
        raise ValueError(f"{len(rows)} borders, expected 357")
    return rows


def zones(text: str, links: str) -> dict[str, list[float]]:
    """Latitude and longitude of the city that names each time zone, old names included."""
    out: dict[str, list[float]] = {}
    for line in text.splitlines():
        if line.startswith("#") or line.count("\t") < 2:
            continue
        _, place, name = line.split("\t")[:3]
        lat, lon = re.fullmatch(r"([+-]\d+)([+-]\d+)", place).groups()
        out[name] = [_degrees(lat, 2), _degrees(lon, 3)]
    for line in links.splitlines():
        m = re.fullmatch(r"L (\S+) (\S+)", line)
        if m and m[1] in out and "/" in m[2]:
            out.setdefault(m[2], out[m[1]])
    return dict(sorted(out.items()))


def _degrees(text: str, whole: int) -> float:
    sign, digits = (-1 if text[0] == "-" else 1), text[1:]
    minutes = int(digits[whole : whole + 2])
    return round(sign * (int(digits[:whole]) + minutes / 60), 1)


def slowly(url: str) -> str:
    """Asks, and then waits a second, so that we never ask faster than one question a second."""
    _, body = fetch(url, timeout=90, retries=40, agent=AGENT)
    time.sleep(1.0)
    return body.decode("utf-8")


def keeper(cache: Path) -> Ask:
    """Asks once and keeps the answer."""
    cache.mkdir(parents=True, exist_ok=True)

    def ask(name: str, url: str) -> str:
        file = cache / f"{name}.txt"
        if not file.exists():
            file.write_text(slowly(url), "utf-8")
        return file.read_text("utf-8")

    return ask


def write(found: dict[str, dict], read: dict[str, dict], day: str, out: Path) -> tuple[int, int]:
    """Writes the shards and the list of names; returns how many entries and how many quotations."""
    shards: list[dict] = [{} for _ in range(SHARDS)]
    names = []
    quoted = 0
    for key, f in sorted(found.items()):
        page = read.get(f.get("title", ""))
        if page and f.get("item", page["item"]) != page["item"]:
            page = None  # the address leads on to a list, or to the thing it belongs to
        entry = {k: f[k] for k in ("by", "year", "found_source", "mag") if k in f}
        if page is not None:
            quoted += 1
            entry |= {k: page[k] for k in ("title", "revision", "item", "says")}
        if entry:
            shards[shard_of(key)][key] = entry
        title = re.sub(r" \(.*\)$", "", page["title"]) if page else ""
        others = dict.fromkeys([title, *f.get("also", [])])
        also = [n for n in others if n and plain(n) != plain(f["name"])]
        if not key.startswith("name:") and (also or f.get("known", 0) >= 20):
            names.append([key, f.get("known", 0), *also])
    names.sort(key=lambda n: (-n[1], n[0]))
    folder = out / "articles"
    folder.mkdir(parents=True, exist_ok=True)
    head = {"format": "star-search-guide", "version": 1, "read": day}
    for i, s in enumerate(shards):
        _save(folder / f"{i}.json", {**head, "entries": s})
    _save(out / "names.json", {**head, "names": names})
    return sum(map(len, shards)), quoted


def _save(path: Path, data: dict) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--cache", type=Path, default=Path("data/cache/guide"))
    p.add_argument("--web", type=Path, default=Path("web/public/data"))
    p.add_argument("--most", type=int, default=10_000, help="read only this many articles")
    args = p.parse_args()
    ask = keeper(args.cache)
    answers = {}
    for name, asked in QUESTIONS.items():
        url = f"{WIKIDATA}?format=json&{urllib.parse.urlencode({'query': asked})}"
        rows = json.loads(ask(f"wikidata-{name}", url))["results"]["bindings"]
        answers[name] = [{k: v["value"] for k, v in r.items()} for r in rows]
    found = match(answers, openngc(ask("openngc", OPENNGC)), ours(args.web))
    # The best known first, so that a run that is cut short has read what most people look for.
    known: dict[str, int] = {}
    for f in found.values():
        if "title" in f:
            fame = 999 if f["known"] == 0 else f["known"]  # 0: our own list of famous things
            known[f["title"]] = max(known.get(f["title"], 0), fame)
    titles = sorted(known, key=lambda t: (-known[t], t))[: args.most]
    print(len(found), "things,", len(titles), "articles", flush=True)
    read = read_articles(titles, slowly, args.cache / "pages.json", lambda s: print(s, flush=True))
    out = args.web / "guide"
    day = datetime.now(UTC).date().isoformat()
    count, quoted = write(found, read, day, out)
    rows = borders(ask("borders", BORDERS))
    _save(out / "borders.json", {"format": "star-search-borders", "version": 1, "rows": rows})
    zone = Path("/usr/share/zoneinfo")
    places = zones((zone / "zone.tab").read_text("utf-8"), (zone / "tzdata.zi").read_text("utf-8"))
    _save(out / "zones.json", {"format": "star-search-zones", "version": 1, "zones": places})
    print(count, "entries,", quoted, "with a quotation")


if __name__ == "__main__":
    main()
