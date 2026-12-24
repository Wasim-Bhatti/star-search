"""The base stars, straight from the catalogues that measured them.

Study tier: SUPPORTING

Approach and trade-offs:
    The first base catalogue came from AT-HYG, a very good merged file. On 2026-12-23 its
    host refused our build machine outright, and its list turned out to hold about 4,200
    stars within 100 light years where Gaia measures far more. So the stars now come from
    the sources such a file is made from:

    - near: the Gaia Catalogue of Nearby Stars (Gaia Collaboration, Smart et al. 2021), a
      published census in which false entries were already weeded out. Taking every Gaia row
      with a large parallax instead would let in thousands of faults;
    - bright: Hipparcos, which measured every star the eye can see, including the few that
      are too bright for Gaia;
    - missed: two hand-checked censuses of our nearest neighbours, for the stars Gaia could
      not measure (``censuses.py``);
    - names: the IAU's approved star names, the Bright Star Catalogue (Bayer letters and
      Flamsteed numbers) and the Fifth Catalogue of Nearby Stars (Gliese numbers).

    A few stars bright enough to see were never in Hipparcos (Gamma1 Velorum is one). They are
    found by comparing with the Bright Star Catalogue and measured by Gaia (``unlisted``).

    Hipparcos and Gaia are joined by Gaia's own table of matches, then by position for the
    few it leaves out, so that no star is drawn twice. A star only Gaia saw has no V
    magnitude, so V is worked out from Gaia's G and colour by Gaia's published formula and
    marked as such. The rows come out in the shape ``base_catalogue.build`` already reads,
    so every rule after this point is unchanged. The cost: six requests in place of one,
    and the faint companions AT-HYG listed without a measured distance are gone.
"""

from __future__ import annotations

import csv
import io
import math
import re
import urllib.parse
from collections.abc import Iterable, Mapping

from starsearch.data import censuses, gaia, vizier
from starsearch.data.http import fetch

LY_PER_PC = 3.26156
NEAR_PC = 100.0 / LY_PER_PC
NEAR_PLX_MAS = 1000.0 / NEAR_PC
BRIGHT_V = 6.5
#: Ids of stars with no Hipparcos number start here; Hipparcos numbers end at 120,416.
GAIA_ID_BASE = 1_000_000
#: The archive returns at most this many rows to an anonymous request, with no warning.
ARCHIVE_ROW_LIMIT = 50_000
IAU_NAMES_URL = "https://www.pas.rochester.edu/~emamajek/WGSN/IAU-CSN.txt"
CREDIT = (
    "Gaia Catalogue of Nearby Stars (J/A+A/649/A6), Hipparcos (I/239), IAU star names, "
    "10 parsec sample (J/A+A/650/A201), Bright Star Catalogue (V/50), "
    "Fifth Catalogue of Nearby Stars (J/A+A/670/A19)"
)

GREEK = {
    "Alp": "Alpha", "Bet": "Beta", "Gam": "Gamma", "Del": "Delta", "Eps": "Epsilon",
    "Zet": "Zeta", "Eta": "Eta", "The": "Theta", "Iot": "Iota", "Kap": "Kappa",
    "Lam": "Lambda", "Mu": "Mu", "Nu": "Nu", "Xi": "Xi", "Omi": "Omicron", "Pi": "Pi",
    "Rho": "Rho", "Sig": "Sigma", "Tau": "Tau", "Ups": "Upsilon", "Phi": "Phi",
    "Chi": "Chi", "Psi": "Psi", "Ome": "Omega",
}  # fmt: skip

_BSC_NAME = re.compile(r"^(\d+)?\s*([A-Z][a-z]{1,2})?\s*(\d)?\s*([A-Z][A-Za-z]{2})$")
_IAU_TAIL = re.compile(
    r"(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\d+\.\d+)\s+(-?\d+\.\d+)\s+\d{4}-\d\d-\d\d"
)


def num(text: str | None) -> float | None:
    try:
        x = float(text) if text not in (None, "") else None
    except ValueError:
        return None
    return x if x is not None and math.isfinite(x) else None


def parse_bsc_name(text: str) -> tuple[str, str, str]:
    """('21Alp And') -> ('21', 'Alpha', 'And'): Flamsteed number, Bayer letter, constellation."""
    m = _BSC_NAME.match(text.strip())
    if not m:
        return "", "", ""
    flam, greek, index, con = m.groups()
    bayer = GREEK.get(greek or "", "")
    return flam or "", f"{bayer}{index or ''}" if bayer else "", con


def parse_iau_names(text: str) -> list[dict]:
    """The IAU list as {name, hip, ra, dec}; ``hip`` is None where the list has none."""
    out = []
    for line in text.splitlines():
        if not line or line.startswith(("#", "$")):
            continue
        m = _IAU_TAIL.search(line)
        if not m:
            continue
        hip = m.group(3)
        out.append(
            {
                "name": line[:18].strip(),
                "hip": int(hip) if hip.isdigit() and hip != "999999" else None,
                "ra": float(m.group(5)),
                "dec": float(m.group(6)),
            }
        )
    return out


def v_from_gaia(g: float, bp_rp: float) -> float | None:
    """Johnson V from Gaia G and BP-RP (Gaia DR3 documentation, table 5.9; scatter 0.03 mag).

    None outside the colours the formula was fitted for (-0.5 to 5.0).
    """
    if not -0.5 < bp_rp < 5.0:
        return None
    x = bp_rp
    return g - (-0.02704 + 0.01424 * x - 0.2156 * x**2 + 0.01426 * x**3)


def moved(ra: float, dec: float, pmra: float, pmdec: float, years: float) -> tuple[float, float]:
    """A position in degrees carried ``years`` along its proper motion (mas per year)."""
    d = dec + pmdec * years / 3.6e6
    r = ra + pmra * years / 3.6e6 / max(math.cos(math.radians(dec)), 1e-6)
    return r % 360.0, max(-90.0, min(90.0, d))


def separation_arcsec(a: tuple[float, float], b: tuple[float, float]) -> float:
    dra = (a[0] - b[0] + 180.0) % 360.0 - 180.0
    return 3600.0 * math.hypot(dra * math.cos(math.radians(a[1])), a[1] - b[1])


def _row(**kw: object) -> dict[str, str]:
    return {k: "" if v is None else str(v) for k, v in kw.items()}


def assemble(
    hip_rows: Iterable[Mapping[str, str]],
    hip_plx: Mapping[int, tuple],
    near_rows: Iterable[Mapping[str, str]],
    hip_to_gaia: Mapping[int, int],
    bsc_rows: Iterable[Mapping[str, str]],
    iau: Iterable[Mapping],
    cns_rows: Iterable[Mapping[str, str]],
    census: Iterable[Mapping] = (),
) -> list[dict[str, str]]:
    """Join the catalogues into one row per star, in the shape ``base_catalogue`` reads.

    Positions are brought to the year 2000 (Hipparcos measured in 1991.25, Gaia in 2016).
    """
    near = {
        int(r["GaiaEDR3"]): r for r in near_rows if (num(r.get("Dist50")) or 9) <= NEAR_PC / 1e3
    }
    census = list(census)
    listed = {c["hip"] for c in census if c["hip"]}
    by_hd = {r["HD"]: parse_bsc_name(r.get("Name", "")) for r in bsc_rows if r.get("HD")}
    gj_by_gaia, gj_by_hip = {}, {}
    for r in cns_rows:
        if r.get("GJ"):
            label = f"{r['GJ']} {r.get('Comp', '')}".strip()
            if r.get("GaiaDR3"):
                gj_by_gaia[int(r["GaiaDR3"])] = label
            if r.get("HIP"):
                gj_by_hip[int(r["HIP"])] = label

    out: list[dict[str, str]] = []
    used: set[int] = set()
    gaia_2000 = {
        g: moved(
            float(r["RA_ICRS"]), float(r["DE_ICRS"]), num(r["pmRA"]) or 0, num(r["pmDE"]) or 0, -16
        )
        for g, r in near.items()
    }
    # A one-degree grid of the nearby Gaia stars, so finding a neighbour is not a full search.
    grid: dict[tuple[int, int], list[int]] = {}
    for g, (ra, dec) in gaia_2000.items():
        grid.setdefault((int(ra), int(dec // 1)), []).append(g)

    for r in hip_rows:
        ra, dec, v = num(r.get("RAICRS")), num(r.get("DEICRS")), num(r.get("Vmag"))
        if ra is None or dec is None or v is None:
            continue
        hip = int(r["HIP"])
        plx, err = hip_plx.get(hip, (None, None))[:2]
        g = hip_to_gaia.get(hip)
        close = plx is not None and err and plx >= NEAR_PLX_MAS and plx / err >= 10
        if not (v <= BRIGHT_V or close or g in near or hip in listed):
            continue
        pmra, pmdec = num(r.get("pmRA")) or 0.0, num(r.get("pmDE")) or 0.0
        pos = moved(ra, dec, pmra, pmdec, 8.75)
        if g is None and close:
            cells = [
                (int(pos[0]) + i, int(pos[1] // 1) + j) for i in (-1, 0, 1) for j in (-1, 0, 1)
            ]
            found = [
                (separation_arcsec(pos, gaia_2000[c]), c)
                for cell in cells
                for c in grid.get(cell, [])
                if abs((num(near[c]["Gmag"]) or 99) - v) < 2.5
            ]
            if found and min(found)[0] < 5.0:
                g = min(found)[1]
        if g is not None:
            used.add(g)
        flam, bayer, con = by_hd.get(r.get("HD", ""), ("", "", ""))
        gaia_row = near.get(g) if g is not None else None
        out.append(
            _row(
                id=hip,
                hip=hip,
                hd=r.get("HD"),
                gaia=g,
                tyc="",
                proper="",
                bayer=bayer,
                flam=flam,
                con=con,
                gl=gj_by_hip.get(hip) or gj_by_gaia.get(g or 0),
                ra=repr(pos[0] / 15.0),
                dec=repr(pos[1]),
                mag=v,
                mag_src="H",
                ci=r.get("B-V"),
                spect=r.get("SpType"),
                pmra=pmra,
                pmdec=pmdec,
                rv=gaia_row.get("RV") if gaia_row else None,
                dist=1000.0 / plx if plx and plx > 0 else None,
                dist_src="HIP",
                absmag=None,
            )  # fmt: skip
        )
    for k, g in enumerate(sorted(near)):
        if g in used:
            continue
        r = near[g]
        gm, bp, rp = num(r["Gmag"]), num(r["BPmag"]), num(r["RPmag"])
        v = v_from_gaia(gm, bp - rp) if None not in (gm, bp, rp) else None
        if v is None and gm is None:
            continue
        ra, dec = gaia_2000[g]
        out.append(
            _row(
                id=GAIA_ID_BASE + k,
                hip="",
                hd="",
                gaia=g,
                tyc="",
                proper="",
                bayer="",
                flam="",
                con="",
                gl=gj_by_gaia.get(g),
                ra=repr(ra / 15.0),
                dec=repr(dec),
                mag=round(v, 3) if v is not None else gm,
                mag_src="GV" if v is not None else "G",
                ci="",
                bp_rp=round(bp - rp, 4) if None not in (bp, rp) else None,
                spect="",
                pmra=r["pmRA"],
                pmdec=r["pmDE"],
                rv=r.get("RV"),
                dist=1000.0 / float(r["Plx"]),
                dist_src="GCNS",
                absmag=None,
            )  # fmt: skip
        )
    _add_census(out, census)
    _give_names(out, iau)
    return out


def _add_census(rows: list[dict[str, str]], census: list[Mapping]) -> None:
    """Give our stars the census's distance where it has a better one, and add the stars we
    lack. Each of our stars answers for at most one census star, found by its number first and
    otherwise by lying within 5 arcseconds at a similar brightness."""
    by_gaia = {r["gaia"]: r for r in rows if r["gaia"]}
    by_hip = {r["hip"]: r for r in rows if r["hip"]}
    cells: dict[tuple[int, int], list[dict[str, str]]] = {}
    for r in rows:
        cells.setdefault((int(float(r["ra"]) * 15), int(float(r["dec"]) // 1)), []).append(r)
    taken: set[str] = set()

    def give(row: dict[str, str], c: Mapping) -> None:
        taken.add(row["id"])
        if c["own"]:
            row.update(cen_plx=repr(c["plx"]), cen_err=repr(c["err"]), cen_source=c["source"])

    left = []
    for c in census:
        row = by_hip.get(str(c["hip"])) or by_gaia.get(str(c["gaia"]))
        if row is not None and row["id"] not in taken:
            give(row, c)
        elif row is None:
            left.append(c)
    for c in sorted(left, key=lambda c: c["g"] if c["g"] is not None else c["v"]):
        ra, dec = moved(c["ra"], c["dec"], c["pmra"], c["pmdec"], 2000.0 - c["epoch"])
        colour = c["bp"] - c["rp"] if None not in (c["bp"], c["rp"]) else None
        worked = v_from_gaia(c["g"], colour) if None not in (c["g"], colour) else None
        v = c["v"] if c["v"] is not None else worked
        mag = v if v is not None else c["g"]
        close = [
            (separation_arcsec((ra, dec), (float(r["ra"]) * 15, float(r["dec"]))), r["id"], r)
            for i in (-1, 0, 1)
            for j in (-1, 0, 1)
            for r in cells.get((int(ra) + i, int(dec // 1) + j), [])
            if r["id"] not in taken and abs(float(r["mag"]) - mag) < 2.5
        ]
        if close and min(close, key=lambda t: t[:2])[0] < 5.0:
            give(min(close, key=lambda t: t[:2])[2], c)
            continue
        row = _row(
            id=c["hip"] or c["id"], hip=c["hip"], hd=c.get("hd"), gaia=c["gaia"], tyc="", proper="",
            bayer="", flam="", con="", gl=c["gj"], label=c["label"],
            ra=repr(ra / 15.0), dec=repr(dec), mag=round(mag, 3),
            mag_src=c.get("band", "C") if c["v"] is not None else "GV" if v is not None else "G",
            ci="", bp_rp=round(colour, 4) if colour is not None else None, spect=c["spect"],
            pmra=c["pmra"], pmdec=c["pmdec"], rv=c["rv"], dist=1000.0 / c["plx"],
            dist_src="CENSUS", absmag=None,
        )  # fmt: skip
        # why: a parallax copied from Gaia or Hipparcos comes in from there, with its fit's quality.
        if not (c["copied"] and (c["gaia"] or c["hip"])):
            row.update(cen_plx=repr(c["plx"]), cen_err=repr(c["err"]), cen_source=c["source"])
        rows.append(row)
        cells.setdefault((int(ra), int(dec // 1)), []).append(row)
        taken.add(row["id"])


def _give_names(rows: list[dict[str, str]], iau: Iterable[Mapping]) -> None:
    """Put the IAU names on: by Hipparcos number, else the star within 15 arcsec."""
    by_hip = {int(r["hip"]): r for r in rows if r["hip"]}
    cells: dict[tuple[int, int], list[dict[str, str]]] = {}
    for r in rows:
        ra, dec = float(r["ra"]) * 15, float(r["dec"])
        cells.setdefault((int(ra), int(dec // 1)), []).append(r)
    for n in iau:
        star = by_hip.get(n["hip"]) if n["hip"] else None
        if star is None and not n["hip"]:
            here = (n["ra"], n["dec"])
            near = [
                (separation_arcsec(here, (float(r["ra"]) * 15, float(r["dec"]))), r["id"], r)
                for i in (-1, 0, 1)
                for j in (-1, 0, 1)
                for r in cells.get((int(here[0]) + i, int(here[1] // 1) + j), [])
            ]
            if near and min(near, key=lambda t: t[:2])[0] < 15.0:
                star = min(near, key=lambda t: t[:2])[2]
        if star is not None and not star["proper"]:
            star["proper"] = n["name"]


UNLISTED_ID_BASE = 2_200_000


def _degrees(ra: str, dec: str) -> tuple[float, float]:
    h, m, s = (float(x) for x in ra.split())
    d, dm, ds = (abs(float(x)) for x in dec.split())
    return 15 * (h + m / 60 + s / 3600), (-1 if dec.startswith("-") else 1) * (
        d + dm / 60 + ds / 3600
    )


def not_in_hipparcos(bsc: Iterable[Mapping[str, str]], hips: list[Mapping[str, str]]) -> list:
    """Bright Star Catalogue entries Hipparcos has under no HD number and at no nearby place.

    A star that is only sometimes bright is in Hipparcos under a fainter magnitude, so it is
    found there by its number and is not mistaken for a missing one."""
    known = {r["HD"] for r in hips if r.get("HD")}
    cells: dict[tuple[int, int], list[tuple[float, float, float]]] = {}
    for r in hips:
        if r.get("RAICRS") and r.get("Vmag"):
            ra, dec = float(r["RAICRS"]), float(r["DEICRS"])
            cells.setdefault((int(ra), int(dec // 1)), []).append((ra, dec, float(r["Vmag"])))
    out = []
    for r in bsc:
        v = num(r.get("Vmag"))
        if v is None or v > BRIGHT_V or not r.get("HD") or not r.get("RAJ2000"):
            continue
        ra, dec = _degrees(r["RAJ2000"], r["DEJ2000"])
        near = [
            s
            for i in (-1, 0, 1)
            for j in (-1, 0, 1)
            for s in cells.get((int(ra) + i, int(dec // 1) + j), [])
            if separation_arcsec((ra, dec), s[:2]) < 20 and abs(s[2] - v) < 1.5
        ]
        if r["HD"] not in known and not near:
            out.append(dict(r) | {"ra": ra, "dec": dec, "v": v})
    return out


def unlisted(stars: list[dict], ask=None) -> list[dict]:
    """The same stars as Gaia measured them, in the shape of a census entry."""
    out = []
    for r in stars:
        adql = (
            "SELECT TOP 1 source_id, ra, dec, pmra, pmdec, phot_g_mean_mag, parallax, "
            "parallax_error FROM gaiadr3.gaia_source WHERE 1 = CONTAINS(POINT('ICRS', ra, dec), "
            f"CIRCLE('ICRS', {r['ra']:.6f}, {r['dec']:.6f}, 0.003)) AND phot_g_mean_mag BETWEEN "
            f"{r['v'] - 1.5:.2f} AND {r['v'] + 1.0:.2f} ORDER BY phot_g_mean_mag"
        )
        body = urllib.parse.urlencode(
            {"REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "csv", "QUERY": adql}
        ).encode()
        answer = ask(body) if ask else fetch(
            gaia.TAP_SYNC, data=body, method="POST", timeout=300, retries=4, backoff_s=30
        )[1]  # fmt: skip
        for g in csv.DictReader(io.StringIO(answer.decode())):
            if not g["parallax"]:
                continue
            flam, bayer, con = parse_bsc_name(r.get("Name", ""))
            name = f"{bayer or flam} {con}" if bayer or flam else f"HD {r['HD']}"
            out.append(
                {
                    "id": UNLISTED_ID_BASE + int(r["HR"]), "label": name, "gj": "", "hip": None,
                    "gaia": int(g["source_id"]), "ra": float(g["ra"]), "dec": float(g["dec"]),
                    "epoch": 2016.0, "pmra": num(g["pmra"]) or 0.0, "pmdec": num(g["pmdec"]) or 0.0,
                    "v": r["v"], "g": num(g["phot_g_mean_mag"]), "bp": None, "rp": None,
                    "spect": r.get("SpType", ""), "rv": None, "plx": float(g["parallax"]),
                    "err": float(g["parallax_error"]), "source": "Gaia DR3", "own": False,
                    "copied": True, "hd": r["HD"], "band": "B",
                }
            )  # fmt: skip
    return out


def hip_to_gaia(get=None) -> dict[int, int]:
    """Gaia's own table of which DR3 source each Hipparcos star is (one answer per star).

    Asked for in slices: the archive cuts an answer at 50,000 rows without saying so, and
    the table has about 99,000. A slice that comes back full is refused, not trusted.
    """
    out: dict[int, int] = {}
    for low in range(0, 125_000, 25_000):
        adql = (
            "SELECT original_ext_source_id, source_id FROM gaiadr3.hipparcos2_best_neighbour "
            f"WHERE number_of_neighbours = 1 AND original_ext_source_id >= {low} "
            f"AND original_ext_source_id < {low + 25_000}"
        )
        body = urllib.parse.urlencode(
            {"REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "csv", "QUERY": adql}
        ).encode()
        if get is not None:
            answer = get(body)
        else:
            answer = fetch(
                gaia.TAP_SYNC, data=body, method="POST", timeout=300, retries=4, backoff_s=30
            )[1]
        rows = list(csv.DictReader(io.StringIO(answer.decode())))
        if len(rows) >= ARCHIVE_ROW_LIMIT:
            raise ValueError("the Gaia archive cut its answer short; ask in smaller slices")
        out |= {int(r["original_ext_source_id"]): int(r["source_id"]) for r in rows}
    return out


def download() -> tuple[list[dict[str, str]], list[dict]]:
    """Fetch every catalogue and return (rows, what was fetched, for the manifest)."""
    everything = {"-out.max": "unlimited"}
    hip_rows, u1 = vizier.query(
        {"-source": "I/239/hip_main", "-out": "HIP,RAICRS,DEICRS,Vmag,B-V,SpType,HD,pmRA,pmDE"}
        | everything
    )
    plx, u2 = vizier.hipparcos_parallaxes()
    near, u3 = vizier.query(
        {
            "-source": "J/A+A/649/A6/table1c",
            "-out": "GaiaEDR3,RA_ICRS,DE_ICRS,Plx,pmRA,pmDE,Gmag,BPmag,RPmag,RV,Dist50",
            "Dist50": f"<{NEAR_PC / 1e3:.6f}",
        }
        | everything
    )
    bsc, u4 = vizier.query(
        {"-source": "V/50/catalog", "-out": "HR,Name,HD,Vmag,SpType,RAJ2000,DEJ2000"} | everything
    )
    census_extra = unlisted(not_in_hipparcos(bsc, hip_rows))
    print("bright stars Hipparcos never listed:", [c["label"] for c in census_extra])
    reyle, cns, census_sources = censuses.download()
    census = [*censuses.reyle_stars(reyle), *censuses.cns5_stars(cns), *census_extra]
    iau = parse_iau_names(fetch(IAU_NAMES_URL, timeout=120, retries=1)[1].decode("utf-8"))
    xmatch = hip_to_gaia()
    rows = assemble(hip_rows, plx, near, xmatch, bsc, iau, cns, census)
    sources = [
        {"name": "Hipparcos main catalogue (I/239/hip_main)", "url": u1, "rows": len(hip_rows)},
        {"name": "Hipparcos parallaxes (I/311/hip2)", "url": u2, "rows": len(plx)},
        {"name": "Gaia Catalogue of Nearby Stars (J/A+A/649/A6)", "url": u3, "rows": len(near)},
        {"name": "Bright Star Catalogue (V/50)", "url": u4, "rows": len(bsc)},
        *census_sources,
        {"name": "IAU Catalog of Star Names", "url": IAU_NAMES_URL, "rows": len(iau)},
        {"name": "gaiadr3.hipparcos2_best_neighbour", "url": gaia.TAP_SYNC, "rows": len(xmatch)},
    ]
    return rows, sources
