"""Nine lists of galaxies and quasars with measured redshifts, each read into the same shape.

Study tier: PLUMBING

Every row keeps the number that its survey knows it by, so a galaxy can be named, linked and
credited later. Magnitudes are taken as each survey gives them, with our own galaxy's dust
already allowed for, and turned into the AB scale only roughly: ``galaxylist.py`` compares the
surveys with each other and takes out what is left.

DESI comes as files from its own site (the "clustering" catalogues of Data Release 1, bad
spectra and doubtful areas already out), SDSS by question in slices of redshift, since it cuts
an answer at 500,000 rows, Milliquas from NASA's HEASARC, and the others from VizieR. The
numbers in the SQL are our own, or places from one of these lists, written out from floats.
"""

from __future__ import annotations

import csv
import io
import re
import time
import urllib.parse
from collections.abc import Callable
from pathlib import Path

import numpy as np

from starsearch.data import datalab, vizier
from starsearch.data.http import fetch

#: One galaxy: its survey's number, place, redshift with error, and up to four magnitudes.
ROW = np.dtype(
    [("id", "<u8"), ("ra", "<f8"), ("dec", "<f8"), ("z", "<f4"), ("dz", "<f4"),
     ("mag", "<f4", (4,))]
)  # fmt: skip
#: The middle of each survey's bands in nanometres, in the order of ``mag``.
BANDS = {
    "desi": (473.0, 642.0, 926.0, 3368.0),
    "sdss": (469.0, 617.0, 748.0, 893.0),
    "2mrs": (1235.0, 1662.0, 2159.0, np.nan),
    "gama": (469.0, 617.0, 748.0, 893.0),
    "6df": (460.0, 650.0, np.nan, np.nan),
    "2df": (460.0, 650.0, np.nan, np.nan),
    "hizoa": (469.0, 617.0, np.nan, np.nan),  # it has none, so all stay empty
    "quaia": (513.0, 622.0, 777.0, 3368.0),
}
#: From the scale where Vega is 0 to AB, band by band.
TO_AB = {"2mrs": (0.91, 1.39, 1.85), "quaia": (0.03, 0.11, 0.36, 2.70)}
SPEED_OF_LIGHT = 299_792.458  # km/s
DESI = "https://data.desi.lbl.gov/public/dr1/survey/catalogs/dr1/LSS/iron/LSScats/v1.5/"
SKYSERVER = "https://skyserver.sdss.org/dr18/SkyServerWS/SearchTools/SqlSearch?"
SDSS_SLICES = {
    "GALAXY": (0.003, 0.06, 0.09, 0.12, 0.16, 0.22, 0.3, 0.38, 0.45, 0.5, 0.55, 0.62, 0.72, 1.2),
    "QSO": (0.1, 1.2, 1.7, 2.1, 2.5, 7),
}
MOST_ROWS = 500_000
HEASARC = "https://heasarc.gsfc.nasa.gov/xamin/vo/tap/sync?"
#: All known quasars (Q), blazars (B) and galaxies with a bright core (A) that a small telescope
#: shows: brighter than 17.5 in red. A holds true quasars too, such as PDS 456 and PHL 1811.
MILLIQUAS = (
    "SELECT ra, dec, broad_type, redshift, rmag FROM milliquas WHERE rmag > 1 AND rmag < 17.5 "
    "AND (broad_type LIKE 'Q%' OR broad_type LIKE 'B%' OR broad_type LIKE 'A%')"
)
#: 6dF's galaxies that are none, by number. 171337 (redshift 0.007) is the quasar PKS 1510-08,
#: whose redshift is 0.36 (Milliquas, NED).
NO_GALAXY = {171337}


def empty(count: int) -> np.ndarray:
    out = np.zeros(count, ROW)
    out["mag"] = np.nan
    return out


def number(text: str | None) -> float:
    return float(text) if text and text.strip() else np.nan


def degrees(text: str, hours: bool) -> float:
    """From "13 29 52.7" or "-47 11 43"."""
    parts = [abs(float(x)) for x in text.split()]
    value = sum(x / 60**i for i, x in enumerate(parts)) * (15 if hours else 1)
    return -value if text.lstrip().startswith("-") else value


def desi(folder: Path, sample: str) -> np.ndarray:
    """``sample`` is BGS_BRIGHT or QSO. The files (460 and 130 MB) are kept."""
    from astropy.io import fits

    parts = []
    for half in ("NGC", "SGC"):
        name = f"{sample}_{half}_clustering.dat.fits"
        if not (folder / name).exists():
            got = fetch(DESI + name, timeout=1200, retries=2, max_bytes=600_000_000)[1]
            (folder / name).write_bytes(got)
        with fits.open(folder / name, memmap=True) as hdus:
            d = hdus[1].data
            rows = empty(len(d))
            for ours, theirs in (("id", "TARGETID"), ("ra", "RA"), ("dec", "DEC"), ("z", "Z")):
                rows[ours] = d[theirs]
            # Only the file of the Bright Galaxy Survey says how bright its galaxies are.
            bands = ("g", "r", "z", "w1") if "flux_r_dered" in d.names else ()
            for i, band in enumerate(bands):
                flux = np.asarray(d[f"flux_{band}_dered"], float)
                with np.errstate(divide="ignore", invalid="ignore"):
                    rows["mag"][:, i] = np.where(flux > 0, 22.5 - 2.5 * np.log10(flux), np.nan)
        parts.append(rows)
    return np.concatenate(parts)


def sdss_url(kind: str, z_low: float, z_high: float) -> str:
    if kind not in SDSS_SLICES:
        raise ValueError(kind)
    mags = ", ".join(f"modelMag_{b}-extinction_{b} as {b}" for b in "griz")
    sql = (
        f"select specObjID, ra, dec, z as redshift, zErr, {mags} from SpecPhoto "
        f"where class='{kind}' and zWarning=0 and z > {float(z_low)} and z <= {float(z_high)}"
    )
    return SKYSERVER + urllib.parse.urlencode({"cmd": sql, "format": "csv"})


def sdss_rows(text: str) -> np.ndarray:
    lines = list(csv.reader(io.StringIO(text)))
    if lines[0] != ["#Table1"] or lines[1][:2] != ["specObjID", "ra"]:
        raise OSError(f"SDSS did not answer the question: {text[:200]}")
    body = [r for r in lines[2:] if r]
    if len(body) >= MOST_ROWS:
        raise ValueError("the slice is too wide: SDSS cut the answer short")
    out = empty(len(body))
    # why not all as floats: the numbers have up to 20 digits, and a float keeps 16.
    out["id"] = [int(r[0]) for r in body]
    rest = np.array([r[1:] for r in body], float).reshape(len(body), 8)
    for i, name in enumerate(("ra", "dec", "z", "dz")):
        out[name] = rest[:, i]
    out["mag"] = np.where((rest[:, 4:] > 0) & (rest[:, 4:] < 30), rest[:, 4:], np.nan)
    return out


def sdss(kind: str, keep: Callable) -> np.ndarray:
    def ask(a: float, b: float) -> np.ndarray:
        answer = fetch(sdss_url(kind, a, b), timeout=600, retries=3, max_bytes=200_000_000)[1]
        return sdss_rows(answer.decode("utf-8"))

    edges = SDSS_SLICES[kind]
    pairs = zip(edges, edges[1:], strict=False)
    return np.concatenate(
        [keep(f"list_sdss_{kind}_{a}_{b}", lambda a=a, b=b: ask(a, b)) for a, b in pairs]
    )


def table(keep: Callable, name: str, source: str, columns: str, **where: str) -> list[dict]:
    ask = {"-source": source, "-out": columns, "-out.max": "unlimited", **where}

    def get(url: str) -> bytes:
        return fetch(url, timeout=600, retries=2, max_bytes=300_000_000)[1]

    def rows() -> list[dict]:
        for wait in (5, 30, 120):
            found = vizier.query(ask, get)[0]
            if found:
                return found
            # why: when busy, VizieR answers "all is well" with a page of regrets inside.
            time.sleep(wait)
        raise OSError(f"VizieR gave no rows of {source}")

    return keep(name, rows, ask)


def two_mass(keep: Callable) -> np.ndarray:
    """2MRS, and its later part behind the Milky Way. A name such as 00424433+4116074 becomes a
    number: its digits, and 10^16 more if it is south."""
    about, light = "ID,RAJ2000,DEJ2000,", ",cz,e_cz"
    first = table(keep, "list_2mrs", "J/ApJS/199/26/table3", about + "Jtmag,Htmag,Ktmag" + light)
    behind = table(
        keep, "list_2mrs_low", "J/ApJS/245/6/table1", about + "Jtcmag,Htcmag,Ktcmag" + light
    )
    behind = [{k.replace("tcmag", "tmag"): v for k, v in r.items()} for r in behind]
    rows = list({r["ID"]: r for r in behind + first if r["cz"].strip()}.values())
    out = empty(len(rows))
    out["id"] = [two_mass_number(r["ID"]) for r in rows]
    for ours, theirs in (("ra", "RAJ2000"), ("dec", "DEJ2000")):
        out[ours] = [float(r[theirs]) for r in rows]
    out["z"] = [float(r["cz"]) / SPEED_OF_LIGHT for r in rows]
    out["dz"] = [number(r["e_cz"]) / SPEED_OF_LIGHT for r in rows]
    for i, band in enumerate("JHK"):
        out["mag"][:, i] = [number(r[f"{band}tmag"]) + TO_AB["2mrs"][i] for r in rows]
    return out


def two_mass_number(name: str) -> int:
    m = re.fullmatch(r"(\d{8})([+-])(\d{7})", name.strip())
    if not m:
        raise ValueError(f"not a 2MASS name: {name}")
    return int(m[1] + m[3]) + (10**16 if m[2] == "-" else 0)


def six_df(keep: Callable) -> np.ndarray:
    """Redshifts of quality 3 and 4: 1 and 2 are doubtful, 6 is a star of our own galaxy."""
    rows = table(
        keep, "list_6df", "VII/259/6dfgs", "Target,RAJ2000,DEJ2000,bJmag,rFmag,cz,e_cz,q_cz,AV"
    )
    rows = [
        r for r in rows
        if r["q_cz"].strip() in ("3", "4") and r["cz"].strip() and int(r["Target"]) not in NO_GALAXY
    ]  # fmt: skip
    out = empty(len(rows))
    out["id"] = [int(r["Target"]) for r in rows]
    out["ra"] = [degrees(r["RAJ2000"], True) for r in rows]
    out["dec"] = [degrees(r["DEJ2000"], False) for r in rows]
    out["z"] = [float(r["cz"]) / SPEED_OF_LIGHT for r in rows]
    out["dz"] = [number(r["e_cz"]) / SPEED_OF_LIGHT for r in rows]
    dust = np.nan_to_num([number(r["AV"]) for r in rows])
    # Dust takes 1.3 times as much from the blue band and 0.8 times as much from the red one.
    out["mag"][:, 0] = np.array([number(r["bJmag"]) for r in rows]) - 1.3 * dust
    out["mag"][:, 1] = np.array([number(r["rFmag"]) for r in rows]) - 0.8 * dust
    out["mag"][out["mag"] <= 0] = np.nan
    return out


def two_df(keep: Callable) -> np.ndarray:
    columns = "SeqNum,RAJ2000,DEJ2000,Bjsel,Rmag.S,Gext,z,q_z"
    rows = table(keep, "list_2df", "VII/250/2dfgrs", columns, q_z=">2")
    rows = [r for r in rows if r["z"].strip()]
    out = empty(len(rows))
    out["id"] = [int(r["SeqNum"]) for r in rows]
    out["ra"] = [degrees(r["RAJ2000"], True) for r in rows]
    out["dec"] = [degrees(r["DEJ2000"], False) for r in rows]
    out["z"] = [float(r["z"]) for r in rows]
    out["dz"] = 85 / SPEED_OF_LIGHT  # Colless and others 2001: 85 km/s
    dust = np.nan_to_num([number(r["Gext"]) for r in rows])
    out["mag"][:, 0] = [number(r["Bjsel"]) for r in rows]
    out["mag"][:, 1] = np.array([number(r["Rmag.S"]) for r in rows]) - 0.6 * dust
    out["mag"][out["mag"] <= 0] = np.nan
    return out


def gama(keep: Callable) -> np.ndarray:
    """Redshifts from the third release and magnitudes from the second, joined by GAMA's number.
    What has no magnitude there (two of the five fields) is left out."""
    spectra = table(
        keep, "list_gama_z", "J/MNRAS/474/3875/gamadr3", "CataId,RAJ2000,DEJ2000,z,NQ",
        IsBest="1", NQ=">2",
    )  # fmt: skip
    light = table(
        keep, "list_gama_mag", "J/MNRAS/452/2087/tiling", "CataID,gMmag,rMmag,iMmag,zMmag"
    )
    by_id = {r["CataID"].strip(): r for r in light}
    rows = [r for r in spectra if r["CataId"].strip() in by_id]
    out = empty(len(rows))
    out["id"] = [int(r["CataId"]) for r in rows]
    for ours, theirs in (("ra", "RAJ2000"), ("dec", "DEJ2000"), ("z", "z")):
        out[ours] = [float(r[theirs]) for r in rows]
    out["dz"] = 50 / SPEED_OF_LIGHT  # Liske and others 2015: about 50 km/s
    for i, band in enumerate("griz"):
        got = np.array([number(by_id[r["CataId"].strip()][f"{band}Mmag"]) for r in rows])
        out["mag"][:, i] = np.where((got > 0) & (got < 30), got, np.nan)
    return out


def hizoa(keep: Callable) -> np.ndarray:
    """Galaxies behind the Milky Way, found by the radio glow of their hydrogen, which dust does
    not stop. Nobody has seen most of them, so they have no magnitude, and their place is good to
    some minutes of arc. J0647-00A becomes 1|2|0647|00: which letter, south, hours, degrees."""
    rows = table(keep, "list_hizoa", "J/AJ/151/52/table2", "HIZOA,RAJ2000,DEJ2000,HRV,e_HRV")
    out = empty(len(rows))
    out["id"] = [hizoa_number(r["HIZOA"]) for r in rows]
    out["ra"] = [degrees(r["RAJ2000"], True) for r in rows]
    out["dec"] = [degrees(r["DEJ2000"], False) for r in rows]
    out["z"] = [float(r["HRV"]) / SPEED_OF_LIGHT for r in rows]
    out["dz"] = [float(r["e_HRV"]) / SPEED_OF_LIGHT for r in rows]
    return out


def hizoa_number(name: str) -> int:
    m = re.fullmatch(r"J(\d{4})([+-])(\d{2})([A-Z]?)", name.strip())
    if not m:
        raise ValueError(f"not a name of HIZOA: {name}")
    letter = ord(m[4]) - 64 if m[4] else 0
    return letter * 10**7 + (2 if m[2] == "-" else 1) * 10**6 + int(m[1] + m[3])


def quaia(keep: Callable) -> np.ndarray:
    """Quasars over the whole sky. Their redshifts are judged from colours and a rough spectrum."""
    columns = "GaiaDR3,RA_ICRS,DE_ICRS,zQuaia,e_zQuaia,BPmag,Gmag,RPmag,W1mag"
    rows = table(keep, "list_quaia", "J/ApJ/964/69/quaiag200", columns)
    out = empty(len(rows))
    out["id"] = [int(r["GaiaDR3"]) for r in rows]
    pairs = (("ra", "RA_ICRS"), ("dec", "DE_ICRS"), ("z", "zQuaia"), ("dz", "e_zQuaia"))
    for ours, theirs in pairs:
        out[ours] = [float(r[theirs]) for r in rows]
    for i, band in enumerate(("BP", "G", "RP", "W1")):
        out["mag"][:, i] = [number(r[f"{band}mag"]) + TO_AB["quaia"][i] for r in rows]
    return out


def milliquas(keep: Callable) -> tuple[np.ndarray, np.ndarray]:
    """(rows, the kind of each: Q, B or A) of the Million Quasars list, version 8: every quasar
    that anyone has published. It has no numbers and only rough magnitudes: see ``in_gaia``."""
    form = {"REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "text/plain", "MAXREC": 200_000}
    url = HEASARC + urllib.parse.urlencode(form | {"QUERY": MILLIQUAS})
    text = keep(
        "list_milliquas", lambda: fetch(url, timeout=300, retries=2)[1].decode("utf-8"), MILLIQUAS
    )
    return milliquas_rows(text)


def milliquas_rows(text: str) -> tuple[np.ndarray, np.ndarray]:
    lines = [[x.strip() for x in line.split("|")] for line in text.splitlines() if "|" in line]
    if not lines or lines[0] != ["ra", "dec", "broad_type", "redshift", "rmag"]:
        raise OSError(f"HEASARC did not answer the question: {text[:200]}")
    # A redshift with one decimal was guessed from colours. "null" is none at all.
    body = [r for r in lines[1:] if re.fullmatch(r"\d\.\d\d+", r[3]) and 0.01 < float(r[3]) < 7]
    out = empty(len(body))
    for i, name in ((0, "ra"), (1, "dec"), (3, "z")):
        out[name] = [float(r[i]) for r in body]
    out["mag"][:, 1] = [float(r[4]) for r in body]
    out["dz"] = 0.002 * (1 + out["z"])  # lines of a quasar are broad: about 600 km/s
    return out, np.array([r[2][0] for r in body], "U1")


def in_gaia(rows: np.ndarray, keep: Callable, at_once: int = 90) -> np.ndarray:
    """The same rows with Gaia DR3's number and brightness. 0 where Gaia has nothing within one
    second of arc. Of several, as behind a lens, the brightest."""
    reach = 1 / 3600
    wide = reach / np.cos(np.radians(rows["dec"]))

    def ask(part: slice) -> list[dict]:
        boxes = " OR ".join(
            f"(ra BETWEEN {r - w:.7f} AND {r + w:.7f} AND "
            f"dec BETWEEN {d - reach:.7f} AND {d + reach:.7f})"
            for r, d, w in zip(rows["ra"][part], rows["dec"][part], wide[part], strict=True)
        )
        return datalab.query(
            f"SELECT source_id, ra, dec, phot_g_mean_mag FROM gaia_dr3.gaia_source WHERE {boxes}"
        )

    about = rows[["ra", "dec"]].tolist()
    out = rows.copy()
    for start in range(0, len(rows), at_once):
        part = slice(start, start + at_once)
        found = keep(f"list_milliquas_gaia_{start}", lambda part=part: ask(part), about[part])
        found = [r for r in found if r["phot_g_mean_mag"].strip()]
        for r in sorted(found, key=lambda r: -float(r["phot_g_mean_mag"])):  # brightest last
            ra, dec = float(r["ra"]), float(r["dec"])
            here = (np.abs(out["dec"] - dec) < reach) & (np.abs(out["ra"] - ra) < wide)
            out["id"][here] = int(r["source_id"])
            out["mag"][here, 1] = float(r["phot_g_mean_mag"]) + TO_AB["quaia"][1]
    return out
