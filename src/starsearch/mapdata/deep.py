"""Everything beyond the stars: clusters, galaxies and the cosmic web, on the same map.

Study tier: SUPPORTING

Approach and trade-offs:
    The map has one rule: a thing sits at its true distance from us, in its direction around
    the Galaxy (galactic longitude), with its height above the disc folded in. That rule has
    no upper limit, so the same map carries on outward: star clusters show the Milky Way's
    disc, globular clusters its halo, then the Local Group, 55,000 galaxies with measured
    distances, and last the web that galaxies form.

    What "distance" means changes on the way out, and the choice is stated wherever it is
    shown. Up to the nearest galaxies there is only one meaning. Farther out space has
    stretched while the light travelled, so we give the distance *today* (the comoving
    distance), turning a redshift into one with the Planck 2018 cosmology. Light from a
    galaxy 5 billion light years away today did not take exactly 5 billion years.

    Galaxies in the Cosmicflows-4 list have distances measured without using redshift, each
    with an error (typically 15 to 20 percent for one galaxy). The DESI galaxies have only a
    redshift, which is far more precise but is shifted by each galaxy's own motion, so
    clusters look stretched along the line of sight.

    Folding the whole sky flat would smear the web into fog. So the DESI layers take one
    thin cone, 4 degrees thick, 54 to 58 degrees above the disc. No one survey covers all of
    it: DESI's first release has two wedges with almost nothing, which the older SDSS had
    filled long before, and SDSS has a hole that DESI fills. Until 2026-12-24 we showed DESI
    alone and called its wedges sky "nobody has surveyed", which was false. The two are now
    joined, a galaxy in both counted once (within 2 arcseconds), and ``uncovered`` reports
    any direction still without data, so the page's words can be tested against the file.
    The surveys do not go equally deep everywhere, so some directions look fuller: that is
    observing time, not structure. Far out there are more galaxies than a screen can show, so
    fewer and fewer are kept, at random: all of them up to redshift 0.2 (2.6 billion light
    years), falling smoothly to one in four by 0.4. A sudden change would draw a circle round
    us that is not in the sky, and until 2026-12-24 ours did, as did starting the quasars at
    redshift 0.8. A cut of our own must never look like structure.

    Each object is two 16-bit numbers: its angle (steps of 0.0055 degrees) and the logarithm
    of its distance (steps of 0.02 percent), finer than a pixel at any zoom. That is 4 bytes
    each, so the whole outer universe is under 3 MB.
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import re
import time
import urllib.parse
from pathlib import Path

import numpy as np
from astropy import units as u
from astropy.coordinates import SkyCoord
from astropy.cosmology import Planck18

from starsearch.data import vizier
from starsearch.data.http import fetch
from starsearch.mapdata.build import keeper
from starsearch.mapdata.spoken import spoken

LY_PER_PC = 3.26156
#: Globular clusters with the distances of Baumgardt & Vasiliev 2021, which VizieR does not
#: hold. Pinned to one release of galpy, so the file cannot change under us.
GLOBULARS_URL = (
    "https://raw.githubusercontent.com/jobovy/galpy/v1.12.2/galpy/orbit/named_objects.json"
)
SAME_OBJECT_ARCSEC = 2.0
#: Fixed, so that two builds from the same archives keep the same one galaxy in four.
THINNING_SEED = 20261224
DATALAB_TAP = "https://datalab.noirlab.edu/tap/sync"
#: Every distance is stored between these, in light years, on a log scale.
LOG_MIN, LOG_MAX = 1.0, 11.0
CONE_B = (54, 58)
THIN_FROM_Z, THIN_TO_Z = 0.2, 0.4
KEEP_AT_LEAST = 0.25
QUASARS_FROM_Z = 0.1
#: The Milky Way's centre, measured by watching a star orbit its black hole.
GALACTIC_CENTRE_PC = 8277.0
#: The farthest galaxy with a distance measured from its spectrum: MoM-z14, redshift 14.44
#: (Naidu et al. 2025), and where it is on the sky in degrees.
FARTHEST_Z, FARTHEST_RA_DEC = 14.44, (150.0933, 2.2732)
#: The distance today to the gas that sent the oldest light we can see (redshift 1,090).
OLDEST_LIGHT_Z = 1090.0

CLUSTER_COLUMNS = "Name,Type,N,RA_ICRS,DE_ICRS,dist50,CST,CMDCl50"
CF4_COLUMNS = "PGC,DM,e_DM,Vcmb,RAJ2000,DEJ2000,GLON"

CREDITS = [
    "Star clusters: Hunt & Reffert 2023, A&A 673, A114 (VizieR J/A+A/673/A114), from Gaia DR3.",
    "Globular clusters: Baumgardt & Vasiliev 2021, MNRAS 505, 5957, and Vasiliev & Baumgardt "
    "2021, MNRAS 505, 5978, read from the galpy software's list (Bovy 2015).",
    "Milky Way centre: GRAVITY Collaboration 2022, A&A 657, L12.",
    "Galaxy distances: Tully et al. 2023, Cosmicflows-4, ApJ 944, 94 (VizieR J/ApJ/944/94).",
    "Galaxy names and brightness: Huchra et al. 2012, 2MASS Redshift Survey, ApJS 199, 26.",
    "Cosmic web and quasars: DESI Data Release 1 (DESI Collaboration 2026), CC BY 4.0, read "
    "from NOIRLab's Astro Data Lab. This research used data obtained with the Dark Energy "
    "Spectroscopic Instrument (DESI). DESI construction and operations is managed by the "
    "Lawrence Berkeley National Laboratory.",
    "Cosmic web and quasars, where DESI has not looked: Sloan Digital Sky Survey, Data Release "
    "17 (Abdurro'uf et al. 2022, ApJS 259, 35), www.sdss.org, from the same archive.",
    "The farthest galaxy: Naidu et al. 2025 (arXiv 2505.11263).",
    "Redshift to distance: Planck 2018 cosmology, through Astropy.",
]


def encode(glon_deg: np.ndarray, dist_ly: np.ndarray) -> np.ndarray:
    """Angle and log distance as pairs of 16-bit numbers (see the module's last paragraph)."""
    glon_deg, dist_ly = np.asarray(glon_deg, float), np.asarray(dist_ly, float)
    if not (np.isfinite(glon_deg).all() and np.isfinite(dist_ly).all()):
        raise ValueError("every object needs a direction and a distance")
    log = np.log10(dist_ly)
    if len(log) and (log.min() < LOG_MIN or log.max() > LOG_MAX):
        raise ValueError("a distance is outside the range the file can hold")
    angle = np.floor((glon_deg % 360.0) / 360.0 * 65536.0).astype(np.int64) % 65536
    radius = np.round((log - LOG_MIN) / (LOG_MAX - LOG_MIN) * 65535.0).astype(np.int64)
    return np.column_stack([angle, radius]).astype("<u2")


def decode(pairs: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    glon = (pairs[:, 0] + 0.5) / 65536.0 * 360.0
    return glon, 10 ** (LOG_MIN + pairs[:, 1] / 65535.0 * (LOG_MAX - LOG_MIN))


def comoving_ly(z: np.ndarray | float) -> np.ndarray:
    """Distance today, in light years, for a redshift (Planck 2018). Interpolated: exact to 1e-5."""
    z = np.atleast_1d(np.asarray(z, float))
    grid = np.linspace(0.0, max(6.0, float(z.max()) if len(z) else 0.0), 6001)
    return np.interp(z, grid, Planck18.comoving_distance(grid).to(u.lyr).value)


def modulus_to_ly(dm: float, cz_km_s: float) -> float:
    """Distance today from a distance modulus: 10^(dm/5 + 1) parsecs is the luminosity distance,
    and dividing by (1 + z) turns that into the distance today."""
    return 10 ** (dm / 5.0 + 1.0) * LY_PER_PC / (1.0 + max(cz_km_s, 0.0) / 299_792.458)


def tidy_name(cat: str) -> str:
    """'NGC_0253' -> 'NGC 253', 'MESSIER_031' -> 'Messier 31'; '' for a bare survey number."""
    head, _, tail = cat.partition("_")
    digits = tail.split("_")[0].lstrip("0")
    names = {"NGC": "NGC", "IC": "IC", "MESSIER": "Messier", "UGC": "UGC", "ESO": ""}
    label = names.get(head, "")
    return f"{label} {digits}" if label and digits[:1].isdigit() else ""


def _f(x: str | None) -> float | None:
    try:
        return float(x) if x not in (None, "") else None
    except ValueError:
        return None


def open_clusters(rows) -> list[dict]:
    """Bound groups of stars born together. 'o' open cluster, 'm' moving group, 'g' globular.

    Only the ones their authors call reliable: a signal above 5 (``CST``) and colours that look
    like one family of stars more likely than not (``CMDCl50``). That is about four in seven."""
    keep = [
        r
        for r in rows
        if r["Type"] in "om"
        and (_f(r["dist50"]) or 0) > 0
        and (_f(r["CST"]) or 0) > 5
        and (_f(r["CMDCl50"]) or 0) > 0.5
    ]
    sky = SkyCoord(
        [float(r["RA_ICRS"]) for r in keep] * u.deg, [float(r["DE_ICRS"]) for r in keep] * u.deg
    )
    return [
        {"name": r["Name"].replace("_", " "), "l": float(g), "b": float(b),
         "ly": float(r["dist50"]) * LY_PER_PC, "stars": int(r["N"])}
        for r, g, b in zip(keep, sky.galactic.l.deg, sky.galactic.b.deg, strict=True)
    ]  # fmt: skip


def globular_clusters(listed: dict) -> list[dict]:
    """Balls of old stars. ``listed`` is galpy's file: distances in kiloparsecs, some with an
    error. (Until 2026-12-24 these came from a list of 1997: Terzan 3 was 3.5 times too far.)"""
    names = listed["_collections"]["MWglobularclusters"]
    rows = [listed[n] for n in names]
    sky = SkyCoord([r["ra"] for r in rows] * u.deg, [r["dec"] for r in rows] * u.deg)
    return [
        {"name": re.sub(r"(?<=[A-Za-z])(?=\d)", " ", n), "l": float(g), "b": float(b),
         "ly": r["distance"] * 1000 * LY_PER_PC}
        for n, r, g, b in zip(names, rows, sky.galactic.l.deg, sky.galactic.b.deg, strict=True)
    ]  # fmt: skip


def placed(cf4: list[dict[str, str]]) -> list[dict[str, str]]:
    """The galaxies of Cosmicflows-4 that have a distance and a place: our rows, in this order."""
    return [r for r in cf4 if _f(r.get("DM")) and _f(r.get("GLON")) is not None]


def galaxies(cf4, survey) -> list[dict]:
    """Cosmicflows-4 galaxies, with a name and brightness from the 2MASS survey where one is
    within 30 arcseconds."""
    rows = placed(cf4)
    named = [(r, tidy_name(r.get("CAT", ""))) for r in survey]
    a = SkyCoord(
        [float(r["RAJ2000"]) for r in rows] * u.deg, [float(r["DEJ2000"]) for r in rows] * u.deg
    )
    b = SkyCoord(
        [float(r["RAJ2000"]) for r, _ in named] * u.deg,
        [float(r["DEJ2000"]) for r, _ in named] * u.deg,
    )
    idx, sep, _ = a.match_to_catalog_sky(b)
    out = []
    for r, i, s, lat in zip(rows, idx, sep.arcsec, a.galactic.b.deg, strict=True):
        hit = named[i] if s < 30 else None
        out.append(
            {"pgc": int(r["PGC"]), "name": hit[1] if hit else "", "l": float(r["GLON"]),
             "b": float(lat), "ly": modulus_to_ly(float(r["DM"]), _f(r.get("Vcmb")) or 0.0),
             "err": 0.4605 * (_f(r.get("e_DM")) or 0.4)}
        )  # fmt: skip
    return out


def datalab(adql: str) -> list[list[float]]:
    url = DATALAB_TAP + "?" + urllib.parse.urlencode(
        {"REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "csv", "MAXREC": "2000000", "QUERY": adql}
    )  # fmt: skip
    for attempt in range(6):
        text = fetch(url, timeout=600, retries=2, max_bytes=200_000_000)[1].decode("utf-8")
        if not text.lstrip().startswith("<"):
            break
        # why: when the archive is busy it answers "200, all is well" with an error inside.
        time.sleep(20 * (attempt + 1))
    else:
        raise OSError("the Data Lab archive is too busy; try again later")
    rows = csv.reader(io.StringIO(text))
    next(rows)
    return [[float(x) for x in r] for r in rows]


def desi_query(kind: str, z_low: float, z_high: float) -> str:
    """Good redshifts only (zwarn = 0), each object once, main survey, inside the thin cone."""
    if kind not in ("GALAXY", "QSO"):
        raise ValueError(kind)
    return (
        f"select glon, glat, z from desi_dr1.zpix where spectype='{kind}' and zwarn=0 "
        f"and zcat_primary='t' and survey='main' and glat between {CONE_B[0]} and {CONE_B[1]} "
        f"and z > {z_low} and z <= {z_high}"
    )


def sdss_query(kind: str, z_low: float, z_high: float) -> str:
    """The same question put to SDSS: good redshifts, each object's best spectrum only."""
    if kind not in ("GALAXY", "QSO"):
        raise ValueError(kind)
    return (
        f"select glon, glat, z from sdss_dr17.specobj where class='{kind}' and zwarning=0 "
        f"and scienceprimary=1 and glat between {CONE_B[0]} and {CONE_B[1]} "
        f"and z > {z_low} and z <= {z_high}"
    )


def join(first: np.ndarray, second: np.ndarray) -> np.ndarray:
    """Rows of (l, b, z) from both surveys, leaving out of ``second`` what ``first`` has."""
    if not len(first) or not len(second):
        return np.vstack([first.reshape(-1, 3), second.reshape(-1, 3)])
    a = SkyCoord(first[:, 0] * u.deg, first[:, 1] * u.deg, frame="galactic")
    b = SkyCoord(second[:, 0] * u.deg, second[:, 1] * u.deg, frame="galactic")
    _, gap, _ = b.match_to_catalog_sky(a)
    return np.vstack([first, second[gap.arcsec > SAME_OBJECT_ARCSEC]])


def kept_share(z: np.ndarray) -> np.ndarray:
    """How many of the galaxies at redshift ``z`` are kept: all of them, sliding to a quarter."""
    return np.interp(z, [THIN_FROM_Z, THIN_TO_Z], [1.0, KEEP_AT_LEAST])


def thinned(rows: np.ndarray) -> np.ndarray:
    """A fair random share of the rows, set by redshift alone, and the same every time."""
    rows = rows[np.lexsort(rows.T)]
    chance = np.random.default_rng(THINNING_SEED).random(len(rows))
    return rows[chance < kept_share(rows[:, 2])]


def uncovered(glon: np.ndarray, width_deg: int = 2, share: float = 0.05) -> list[list[int]]:
    """Directions [from, to) in degrees holding under ``share`` of the usual number of objects."""
    count = np.histogram(np.asarray(glon) % 360.0, bins=np.arange(0, 361, width_deg))[0]
    bare = count < share * np.median(count)
    return [[k * width_deg, (k + 1) * width_deg] for k in np.flatnonzero(bare).tolist()]


#: Places a visitor will know. The distance always comes from a catalogue row, never typed here:
#: (label, plain words, layer, the name or PGC number to look up).
LANDMARKS = [
    ("Hyades", "the nearest star cluster", "clusters", "Melotte 25"),
    ("Pleiades", "the Seven Sisters", "clusters", "Melotte 22"),
    ("Beehive Cluster", "star cluster", "clusters", "NGC 2632"),
    ("Double Cluster", "star cluster", "clusters", "NGC 869"),
    ("Omega Centauri", "a ball of millions of old stars", "globulars", "NGC 5139"),
    ("Hercules Cluster", "Messier 13, a ball of old stars", "globulars", "NGC 6205"),
    ("47 Tucanae", "a ball of old stars", "globulars", "NGC 104"),
    ("Large Magellanic Cloud", "a small galaxy beside ours", "galaxies", 17223),
    ("Small Magellanic Cloud", "a small galaxy beside ours", "galaxies", 3085),
    ("Andromeda Galaxy", "the nearest big galaxy", "galaxies", 2557),
    ("Triangulum Galaxy", "Messier 33", "galaxies", 5818),
    ("Centaurus A", "a galaxy with a bright, active centre", "galaxies", 46957),
    ("Whirlpool Galaxy", "Messier 51", "galaxies", 47404),
    ("Pinwheel Galaxy", "Messier 101", "galaxies", 50063),
    ("Sombrero Galaxy", "Messier 104", "galaxies", 42407),
    ("Virgo Cluster", "Messier 87, the heart of the nearest big galaxy cluster", "galaxies", 41361),
    ("Fornax Cluster", "a cluster of galaxies", "galaxies", 13418),
    ("Perseus Cluster", "a cluster of galaxies", "galaxies", 12429),
    ("Coma Cluster", "a cluster of over a thousand galaxies", "galaxies", 44628),
]  # fmt: skip


def landmarks(layers: dict[str, list[dict]]) -> list[dict]:
    out = [
        {"name": "Centre of the Milky Way", "what": "a black hole of 4 million Suns sits here",
         "l": 359.9442, "b": -0.0462, "ly": GALACTIC_CENTRE_PC * LY_PER_PC,
         "source": "GRAVITY 2022"}
    ]  # fmt: skip
    source = {
        "clusters": "Hunt & Reffert 2023",
        "globulars": "Baumgardt & Vasiliev 2021",
        "galaxies": "Cosmicflows-4",
    }
    for name, what, layer, key in LANDMARKS:
        field = "pgc" if isinstance(key, int) else "name"
        hit = next((r for r in layers[layer] if r[field] == key), None)
        if hit is None:
            print(f"landmark not found in {layer}: {name} ({key})")
            continue
        out.append(
            {
                "name": name,
                "what": what,
                "l": hit["l"],
                "b": hit["b"],
                "ly": hit["ly"],
                "source": source[layer],
            }
        )
    far = SkyCoord(*FARTHEST_RA_DEC, unit="deg").galactic
    out.append(
        {"name": "MoM-z14", "what": "the farthest galaxy with a measured distance",
         "l": float(far.l.deg), "b": float(far.b.deg),
         "ly": comoving_ly_exact(FARTHEST_Z), "source": "Naidu 2025"}
    )  # fmt: skip
    return out


def write(out: Path, layers: dict[str, list[dict]], web: dict[str, np.ndarray]) -> dict:
    out.mkdir(parents=True, exist_ok=True)
    index: dict = {
        "format": "star-search-deep", "version": 1,
        "log10_min_ly": LOG_MIN, "log10_max_ly": LOG_MAX,
        "distance": "the distance today (comoving); Planck 2018 cosmology for redshifts",
        "built_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "oldest_light_ly": float(comoving_ly_exact(OLDEST_LIGHT_Z)),
        "cone_latitude_deg": list(CONE_B), "credits": CREDITS, "layers": [],
    }  # fmt: skip
    for name, rows in layers.items():
        pairs = encode([r["l"] for r in rows], [r["ly"] for r in rows])
        pairs.tofile(out / f"{name}.bin")
        index["layers"].append(
            {"id": name, "file": f"{name}.bin", "count": len(rows), "bytes": pairs.nbytes}
        )
    for name, rows in web.items():
        ly = comoving_ly(rows[:, 2])
        pairs = encode(rows[:, 0], ly)
        pairs.tofile(out / f"{name}.bin")
        index["layers"].append(
            {"id": name, "file": f"{name}.bin", "count": len(rows), "bytes": pairs.nbytes,
             "uncovered_deg": uncovered(rows[:, 0])}
        )  # fmt: skip
    index["landmarks"] = [
        {**m, "l": round(m["l"], 3), "b": round(m["b"], 3), "ly": float(f"{m['ly']:.4g}")}
        for m in landmarks(layers)
    ]
    names = {
        "clusters": [spoken("clusters", r["name"]) for r in layers["clusters"]],
        "globulars": [spoken("globulars", r["name"]) for r in layers["globulars"]],
        "galaxies": [r["name"] or f"PGC {r['pgc']}" for r in layers["galaxies"]],
    }
    (out / "names.json").write_text(
        json.dumps(names, separators=(",", ":"), ensure_ascii=False), encoding="utf-8"
    )
    (out / "deep.json").write_text(
        json.dumps(index, indent=1, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    return index


def comoving_ly_exact(z: float) -> float:
    return Planck18.comoving_distance(z).to(u.lyr).value


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--cache", type=Path, help="keep and reuse downloads in this folder")
    args = parser.parse_args(argv)
    keep = keeper(args.cache)

    def table(name: str, source: str, columns: str) -> list[dict[str, str]]:
        ask = {"-source": source, "-out": columns, "-out.max": "unlimited"}
        return keep(name, lambda: vizier.query(ask))[0]

    clusters = table("clusters", "J/A+A/673/A114/clusters", CLUSTER_COLUMNS)
    globs = json.loads(
        keep("globulars", lambda: fetch(GLOBULARS_URL, timeout=120, retries=1)[1]).decode("utf-8")
    )
    cf4 = table("cf4", "J/ApJ/944/94/table2", CF4_COLUMNS)
    survey = table("survey", "J/ApJS/199/26/table3", "RAJ2000,DEJ2000,Kcmag,CAT")
    layers = {
        "clusters": open_clusters(clusters),
        "globulars": globular_clusters(globs),
        "galaxies": galaxies(cf4, survey),
    }
    print({k: len(v) for k, v in layers.items()})

    def both(kind: str, z_low: float, z_high: float) -> np.ndarray:
        name = f"{kind}_{z_low}_{z_high}"
        desi_rows = np.array(keep(f"desi_{name}", lambda: datalab(desi_query(kind, z_low, z_high))))
        sdss_rows = np.array(keep(f"sdss_{name}", lambda: datalab(sdss_query(kind, z_low, z_high))))
        joined = join(desi_rows, sdss_rows)
        print(f"{kind} {z_low}-{z_high}: DESI {len(desi_rows)}, SDSS {len(sdss_rows)}, "
              f"together {len(joined)}")  # fmt: skip
        return joined

    web = {
        "web": both("GALAXY", 0.003, THIN_FROM_Z),
        "web_far": thinned(both("GALAXY", THIN_FROM_Z, 1.6)),
        "quasars": both("QSO", QUASARS_FROM_Z, 5.0),
    }
    index = write(args.out, layers, web)
    print(json.dumps([(x["id"], x["count"], x["bytes"]) for x in index["layers"]]))
    for m in index["landmarks"]:
        print(f"{m['name']:28} {m['ly']:.4g} ly  l={m['l']}")
    print("oldest light", index["oldest_light_ly"] / 1e9)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
