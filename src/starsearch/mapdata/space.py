"""Everything beyond the stars again, but in three dimensions: the files behind the 3D view.

Study tier: SUPPORTING

Approach and trade-offs:
    The flat map folds height away. Here every object keeps both of its angles, so its place is
    a true point in space. Each is three 16-bit numbers: galactic longitude (steps of 20
    seconds of arc), galactic latitude (steps of 10) and the logarithm of its distance (steps
    of 0.035 percent, for 10 to 100 billion light years). Six bytes each, and the graphics card
    does the unpacking, so a million objects cost 6 MB and no work for the processor.

    Redshifts are first corrected for our own motion. The Sun moves at 370 km/s against the
    oldest light (Planck 2018), which by itself makes galaxies on one side of the sky look
    nearer and on the other farther. At 1 percent redshift that is a 12 percent error in
    distance, so it matters most for the nearest galaxies. What stays in is each galaxy's own
    motion (some 300 km/s, up to 1,000 inside a big cluster): it stretches clusters into
    "fingers" that point at us. We leave them, because taking them out means guessing.

    The galaxies come from three surveys joined, each counted once: 2MRS sees the whole sky but
    only its brightest galaxies, SDSS and DESI go far deeper but over part of it. Where the
    crowd suddenly thins at a straight edge, that is where a survey stopped looking. Nobody
    can fly round that, and the page says so. How many are kept depends on redshift alone and
    changes smoothly, for the reason given in ``deep.py``: a cut of ours must not look real.

    Galaxies have measured sizes, tilts and types in HyperLEDA. The tilt comes from how
    squashed the disc looks (Hubble's formula, with a disc one fifth as thick as it is wide).
    A photograph cannot tell which edge of a tilted disc is the nearer one, so of the two
    possible tilts we always take the same one: half of them are mirror images of the truth.
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

import numpy as np
from astropy import units as u
from astropy.coordinates import SkyCoord

from starsearch.data import surveys, vizier
from starsearch.data.http import fetch
from starsearch.mapdata import deep
from starsearch.mapdata.build import keeper

LOG_MIN, LOG_MAX = 1.0, 11.0
SEED = 20261224
SPEED_OF_LIGHT = 299_792.458  # km/s
#: The Sun's motion against the oldest light: km/s, and towards which galactic l, b (Planck 2018).
OUR_MOTION = (369.82, 264.021, 48.253)
#: How far out the galaxies go (redshift 0.2 is 2.7 billion light years) and the slices asked for.
GALAXY_SLICES = (0.003, 0.05, 0.08, 0.1, 0.12, 0.15, 0.2)
QUASAR_SLICES = (0.1, 1.2, 1.7, 2.1, 2.5, 7)
GALAXIES_KEPT = 500_000
QUASARS_KEPT = 160_000
#: A disc seen exactly edge-on still looks this fraction as thick as it is wide.
DISC_THICKNESS = 0.2
CONSTELLATIONS = "https://raw.githubusercontent.com/ofrohn/d3-celestial/7e720a3de062059d4c5400a379146a601d9010e0/data/"

CREDITS = [
    "Galaxies and quasars: Sloan Digital Sky Survey, Data Release 18 (Almeida et al. 2023, ApJS "
    "267, 44), www.sdss.org.",
    "Galaxies: DESI Data Release 1, Bright Galaxy Survey catalogues (DESI Collaboration 2026), "
    "CC BY 4.0.",
    "Galaxies over the whole sky: Huchra et al. 2012, 2MASS Redshift Survey, ApJS 199, 26.",
    "Galaxy sizes, tilts and types: Paturel et al. 2003, HyperLEDA (VizieR VII/237).",
    "Galaxy types, where HyperLEDA has none: de Vaucouleurs et al. 1991, RC3 (VizieR VII/155).",
    "Hot stars: Zari et al. 2021, A&A 650, A112 (the filtered sample), from Gaia EDR3.",
    "Our motion through space: Planck Collaboration 2020, A&A 641, A1.",
    "Constellation figures: d3-celestial by Olaf Frohn, BSD 3-Clause licence.",
    # why written out and not taken from dust.py and density.py: density.py imports this file
    "Dust between the stars: Vergely, Lallement & Cox 2022, A&A 664, A174 (VizieR J/A+A/664/A174).",
    "How crowded with galaxies space is: worked out here from Huchra et al. 2012 (2MRS), SDSS, "
    "DESI and 6dFGS.",
]


def encode(l_deg, b_deg, ly) -> np.ndarray:
    """Three 16-bit numbers per object: longitude, latitude, log distance."""
    l_deg, b_deg, ly = (np.asarray(x, float) for x in (l_deg, b_deg, ly))
    log = np.log10(ly)
    if not (np.isfinite(l_deg).all() and np.isfinite(b_deg).all() and np.isfinite(log).all()):
        raise ValueError("every object needs two angles and a distance")
    if len(log) and (log.min() < LOG_MIN or log.max() > LOG_MAX or np.abs(b_deg).max() > 90):
        raise ValueError("an object is outside the range the file can hold")
    lon = np.floor((l_deg % 360.0) / 360.0 * 65536.0).astype(np.int64) % 65536
    lat = np.round((b_deg + 90.0) / 180.0 * 65535.0).astype(np.int64)
    far = np.round((log - LOG_MIN) / (LOG_MAX - LOG_MIN) * 65535.0).astype(np.int64)
    return np.column_stack([lon, lat, far]).astype("<u2")


def decode(rows: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    lon = (rows[:, 0] + 0.5) / 65536.0 * 360.0
    lat = rows[:, 1] / 65535.0 * 180.0 - 90.0
    return lon, lat, 10 ** (LOG_MIN + rows[:, 2] / 65535.0 * (LOG_MAX - LOG_MIN))


def direction(l_deg, b_deg) -> np.ndarray:
    """Unit vectors: x to the Milky Way's centre, y to l = 90 degrees, z to its north pole."""
    lon, lat = np.radians(l_deg), np.radians(b_deg)
    return np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)], axis=-1)


def without_our_motion(l_deg, b_deg, z) -> np.ndarray:
    """The redshift that somebody at rest against the oldest light would measure."""
    speed, apex_l, apex_b = OUR_MOTION
    towards = direction(l_deg, b_deg) @ direction(apex_l, apex_b)
    # why multiply: redshifts combine as (1 + a)(1 + b), not a + b. Moving towards a galaxy
    # takes some of its redshift away, so we give that part back.
    return (1.0 + np.asarray(z, float)) * (1.0 + speed / SPEED_OF_LIGHT * towards) - 1.0


def in_our_axes(rows: np.ndarray) -> np.ndarray:
    """(ra, dec, z) to (galactic l, galactic b, z)."""
    sky = SkyCoord(rows[:, 0] * u.deg, rows[:, 1] * u.deg).galactic
    return np.column_stack([sky.l.deg, sky.b.deg, rows[:, 2]])


def smooth_sample(z: np.ndarray, keep: int, bins: int = 60) -> np.ndarray:
    """Which rows to keep so that about ``keep`` remain: a chance that depends on redshift
    only, all of the nearest and fewer of the plentiful, with no step anywhere."""
    if len(z) <= keep:
        return np.ones(len(z), dtype=bool)
    order = np.argsort(z)
    rank = np.empty(len(z))
    rank[order] = np.arange(len(z))
    edges = np.linspace(z.min(), z.max(), bins + 1)
    count = np.interp(edges, z[order], rank[order])
    density = np.gradient(count, edges)
    density = np.convolve(np.pad(density, 4, mode="edge"), np.ones(9) / 9, mode="valid")
    low, high = 0.0, float(density.max())
    for _ in range(60):  # find the level at which the capped total is what we want
        level = (low + high) / 2
        share = np.minimum(1.0, level / np.maximum(density, 1e-9))
        total = np.interp(z, edges, share).sum()
        low, high = (level, high) if total < keep else (low, level)
    chance = np.random.default_rng(SEED).random(len(z))
    return chance < np.interp(z, edges, share)


def disc_normal(ra_deg, dec_deg, pa_deg, log_r25) -> np.ndarray:
    """Which way each disc's axis points, in galactic x, y, z, from how squashed it looks.

    ``pa_deg`` is the long axis on the sky, from north towards east; ``log_r25`` is the log of
    long over short axis."""
    q = 10.0 ** -np.abs(np.asarray(log_r25, float))
    cos_i = np.sqrt(np.clip((q**2 - DISC_THICKNESS**2) / (1 - DISC_THICKNESS**2), 0.0, 1.0))
    return disc_axis(ra_deg, dec_deg, pa_deg, cos_i)


def disc_axis(ra_deg, dec_deg, pa_deg, cos_i) -> np.ndarray:
    """The axis on the side we see. The edge at ``pa_deg`` less 90 degrees is the nearer one."""
    ra, dec, pa = (np.radians(np.asarray(x, float)) for x in (ra_deg, dec_deg, pa_deg))
    cos_i = np.asarray(cos_i, float)
    sin_i = np.sqrt(1.0 - cos_i**2)
    away = np.stack([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)], -1)
    north = np.stack([-np.sin(dec) * np.cos(ra), -np.sin(dec) * np.sin(ra), np.cos(dec)], -1)
    east = np.stack([-np.sin(ra), np.cos(ra), np.zeros_like(ra)], -1)
    # The short axis on the sky is at right angles to the long one.
    across = -np.sin(pa)[..., None] * north + np.cos(pa)[..., None] * east
    normal = -cos_i[..., None] * away + sin_i[..., None] * across
    return normal @ ICRS_TO_GALACTIC.T


def _icrs_to_galactic() -> np.ndarray:
    axes = SkyCoord(np.eye(3) * u.one, representation_type="cartesian", frame="icrs")
    return axes.galactic.cartesian.xyz.value


ICRS_TO_GALACTIC = _icrs_to_galactic()


def kind_of(mtype: str) -> int:
    """HyperLEDA's type as a code: 1 round, 2 lens-shaped, 3 spiral, 4 barred spiral,
    5 without a clear shape, 0 not known.

    Capitals carry meaning: "Sb" is a spiral of kind b and "SB" is a spiral with a bar. Reading
    them alike once made Andromeda barred, and thousands of others."""
    t = mtype.strip()
    if t.startswith(("S0", "SB0", "E-S")):
        return 2
    if t.startswith("E"):
        return 1
    if t.startswith("I") or t in ("Sm", "SBm"):
        return 5
    if t.startswith("SB"):
        return 4
    return 3 if t.startswith("S") else 0


def rc3_kind(code: str) -> int:
    """The same from the older RC3 catalogue's seven letters: ".SBS4.." is a barred spiral."""
    family, bar = code[1:2], code[2:3]
    if family == "E":
        return 1
    if family == "L":
        return 2
    if family == "I" or code[4:5] in ("9", "0"):
        return 5
    return 0 if family != "S" else 4 if bar == "B" else 3


def stage_of(mtype: str, rc3_code: str) -> int:
    """How far along a spiral is: Sa 1, Sb 3, Sc 5, Sd 7, halves between; 4 where not said."""
    letters = re.sub(r"^SA?B?", "", mtype.strip())
    if letters[:1] in "abcd" and letters:
        stages = [2 * "abcd".index(c) + 1 for c in letters if c in "abcd"]
        return round(sum(stages) / len(stages))
    return int(rc3_code[4]) if rc3_code[4:5].isdigit() and rc3_code[4] in "1234567" else 4


def shapes(cf4_rows, ly, leda, rc3) -> np.ndarray:
    """Five bytes per named galaxy: axis x, y, z (-127 to 127), log radius, type.

    Radius is stored as 20 x log10(light years / 100), 0 where no size is listed. The last byte
    is ten times the type plus, for spirals, the stage: 1 for a tightly wound "Sa", 7 for "Sd".
    ``neighbours.py`` adds one more, 11: a round dwarf without a bright middle."""
    by_pgc = {int(r["PGC"]): r for r in leda}
    older = {int(m[0]): r["type"] for r in rc3 if (m := re.findall(r"\d+", r["PGC"]))}
    out = np.zeros((len(cf4_rows), 5), dtype=np.int16)
    for i, (r, dist) in enumerate(zip(cf4_rows, ly, strict=True)):
        hit = by_pgc.get(int(r["PGC"]))
        if hit is None or not hit["logD25"]:
            continue
        width_rad = np.radians(10 ** float(hit["logD25"]) * 0.1 / 60.0)
        radius = float(dist) * width_rad / 2.0
        ratio = float(hit["logR25"] or 0.0)
        angle = float(hit["PA"] or 0.0)
        axis = disc_normal(float(r["RAJ2000"]), float(r["DEJ2000"]), angle, ratio)
        out[i, :3] = np.round(axis * 127)
        out[i, 3] = int(np.clip(round(20 * np.log10(max(radius, 100.0) / 100.0)), 1, 127))
        old = older.get(int(r["PGC"]), "")
        kind = kind_of(hit["MType"]) or rc3_kind(old)
        out[i, 4] = 10 * kind + (stage_of(hit["MType"], old) if kind in (3, 4) else 0)
    return out.astype(np.int8)


def constellation_lines(lines: dict, names: dict, stars: list[dict]) -> list[dict]:
    """The stick figures, as runs of our own star numbers, so they are drawn between true stars
    in space. A corner with no naked-eye star of ours within a third of a degree breaks the run."""
    bright = [s for s in stars if s["mag"] < 6.6]
    sky = SkyCoord([s["ra"] for s in bright] * u.deg, [s["dec"] for s in bright] * u.deg)
    label = {f["id"]: f["properties"]["name"] for f in names["features"]}
    out = []
    for f in lines["features"]:
        runs = []
        for corner in f["geometry"]["coordinates"]:
            pts = np.array(corner, float)
            idx, gap, _ = SkyCoord(pts[:, 0] % 360 * u.deg, pts[:, 1] * u.deg).match_to_catalog_sky(
                sky
            )
            run: list[int] = []
            for i, far in zip(idx, gap.deg, strict=True):
                if far < 0.34:
                    run.append(bright[i]["id"])
                else:
                    runs.append(run)
                    run = []
            runs.append(run)
        runs = [r for r in runs if len(r) > 1]
        if runs:
            out.append({"id": f["id"], "name": label.get(f["id"], f["id"]), "runs": runs})
    return out


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--stars", type=Path, required=True, help="the built star folder")
    parser.add_argument("--cache", type=Path, required=True, help="where downloads are kept")
    args = parser.parse_args(argv)
    keep = keeper(args.cache)

    def table(name: str, source: str, columns: str, **where: str) -> list[dict[str, str]]:
        ask = {"-source": source, "-out": columns, "-out.max": "unlimited", **where}
        return keep(name, lambda: vizier.query(ask))[0]

    clusters = deep.open_clusters(
        table("clusters", "J/A+A/673/A114/clusters", deep.CLUSTER_COLUMNS)
    )
    globs = keep("globulars", lambda: fetch(deep.GLOBULARS_URL, timeout=120, retries=1)[1])
    globulars = deep.globular_clusters(json.loads(globs.decode("utf-8")))
    cf4 = table("cf4", "J/ApJ/944/94/table2", deep.CF4_COLUMNS)
    survey = table("survey", "J/ApJS/199/26/table3", "RAJ2000,DEJ2000,Kcmag,CAT")
    named = deep.galaxies(cf4, survey)
    leda = table("leda", "VII/237/pgc", "PGC,MType,logD25,logR25,PA", logD25=">0.55")
    rc3 = table("rc3_types", "VII/155/rc3", "PGC,type")
    cf4_kept = [r for r in cf4 if deep._f(r.get("DM")) and deep._f(r.get("GLON")) is not None]

    def slices(kind: str, edges) -> np.ndarray:
        parts = [
            keep(f"sdss_{kind}_{a}_{b}", lambda a=a, b=b: surveys.sdss_slice(kind, a, b))
            for a, b in zip(edges, edges[1:], strict=False)
        ]
        return in_our_axes(np.vstack(parts))

    sdss = slices("GALAXY", GALAXY_SLICES)
    desi = in_our_axes(surveys.desi_bright(args.cache, GALAXY_SLICES[0], GALAXY_SLICES[-1]))
    near = table("survey_cz", "J/ApJS/199/26/table3", "GLON,GLAT,cz")
    twomass = np.array(
        [[float(r["GLON"]), float(r["GLAT"]), float(r["cz"]) / SPEED_OF_LIGHT]
         for r in near if r["cz"] and r["GLON"]]
    )  # fmt: skip
    twomass = twomass[twomass[:, 2] > GALAXY_SLICES[0]]
    all_galaxies = deep.join(deep.join(desi, sdss), twomass)
    quasars = slices("QSO", QUASAR_SLICES)
    print("2MRS", len(twomass), "SDSS", len(sdss), "DESI", len(desi), "joined", len(all_galaxies))

    def placed(rows: np.ndarray, count: int) -> np.ndarray:
        rows = rows[np.lexsort(rows.T)]
        z = without_our_motion(rows[:, 0], rows[:, 1], rows[:, 2])
        ok = z > 0.002
        rows, z = rows[ok], z[ok]
        chosen = smooth_sample(z, count)
        return encode(rows[chosen, 0], rows[chosen, 1], deep.comoving_ly(z[chosen]))

    hot = table("hot", "J/A+A/650/A112/filtered", "GLON,GLAT,d50kin,d16kin,d84kin", Gmag="<13.5")
    h = np.array(
        [[float(r[k]) for k in ("GLON", "GLAT", "d50kin", "d16kin", "d84kin")]
         for r in hot if r["d50kin"] and r["d16kin"] and r["d84kin"]]
    )  # fmt: skip
    # Only distances good to about one part in ten: a poor one smears the arms along our line
    # of sight.
    h = h[(h[:, 4] - h[:, 3]) / 2 < 0.1 * h[:, 2]]

    layers = {
        "hot": encode(h[:, 0], h[:, 1], h[:, 2] * 1000 * deep.LY_PER_PC),
        "cosmos": placed(all_galaxies, GALAXIES_KEPT),
        "quasars": placed(quasars, QUASARS_KEPT),
    }
    for name, rows in (("clusters", clusters), ("globulars", globulars), ("galaxies", named)):
        layers[name] = encode(*([r[k] for r in rows] for k in ("l", "b", "ly")))

    args.out.mkdir(parents=True, exist_ok=True)
    index: dict = {
        "format": "star-search-space", "version": 1,
        "log10_min_ly": LOG_MIN, "log10_max_ly": LOG_MAX,
        "oldest_light_ly": float(deep.comoving_ly_exact(deep.OLDEST_LIGHT_Z)),
        "credits": CREDITS + deep.CREDITS, "layers": [],
    }  # fmt: skip
    for name, rows in layers.items():
        rows.tofile(args.out / f"{name}.bin")
        index["layers"].append({"id": name, "count": len(rows), "bytes": rows.nbytes})
        print(name, len(rows), rows.nbytes)
    shape = shapes(cf4_kept, [r["ly"] for r in named], leda, rc3)
    shape.tofile(args.out / "shapes.bin")
    print("shapes", (shape[:, 3] > 0).sum(), "of", len(shape))
    layer_rows = {"clusters": clusters, "globulars": globulars, "galaxies": named}
    index["landmarks"] = [
        {**m, "l": round(m["l"], 4), "b": round(m["b"], 4), "ly": float(f"{m['ly']:.4g}")}
        for m in deep.landmarks(layer_rows)
    ]
    text = [
        json.loads(keep(f, lambda f=f: fetch(CONSTELLATIONS + f, timeout=120, retries=1)[1]))
        for f in ("constellations.lines.json", "constellations.json")
    ]
    index["constellations"] = constellation_lines(*text, _stars(args.stars))
    print("constellations", len(index["constellations"]))
    (args.out / "space.json").write_text(
        json.dumps(index, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8"
    )
    return 0


def _stars(folder: Path) -> list[dict]:
    """Number, place and brightness of every star, from the files the page itself reads."""
    kinds = ("star_id", "ra_deg", "dec_deg", "mag")
    index = json.loads((folder / "columns.json").read_text(encoding="utf-8"))
    entries = {c["name"]: c for c in index["columns"]}
    cols = {k: np.fromfile(folder / entries[k]["file"], dtype=entries[k]["dtype"]) for k in kinds}
    return [
        {"id": int(i), "ra": float(r), "dec": float(d), "mag": float(m)}
        for i, r, d, m in zip(*(cols[k] for k in kinds), strict=True)
    ]


if __name__ == "__main__":
    raise SystemExit(main())
