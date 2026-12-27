"""Build the map's base catalogue from the live sources.

Study tier: PLUMBING

Usage::

    python -m starsearch.mapdata.build --out data/map [--athyg PATH] [--cache DIR]

It asks the catalogues themselves for the stars (``data/primary.py``: Gaia's nearby stars,
Hipparcos, the Bright Star Catalogue, the star names) and for what is known about each one:
Gaia DR3 and Hipparcos parallaxes, VSX entries brighter than magnitude 9, TIC rows, TESS
coverage and known planets. ``--athyg`` builds from an AT-HYG file already on disk instead.
Then it writes to ``--out``: ``base_catalogue.csv``, ``manifest.json`` (every source, its
release, the exact queries, counts and the code version), ``NOTICE.txt`` (the licences and
credits the sources require), ``planets.json`` and ``stars/``, the same catalogue packed for
the browser (``pack.py``). ``/data/`` is ignored by git.
``--cache DIR`` keeps every answer in DIR and reads it from there next time, so a change to a
rule does not cost an hour of downloads; leave it out, or empty DIR, to ask the archives again.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import math
import pickle
import subprocess
import time
from collections import Counter
from collections.abc import Callable
from dataclasses import fields
from pathlib import Path
from typing import Any

from starsearch import __version__
from starsearch.data import (
    angular,
    athyg,
    gaia,
    planets,
    primary,
    tess_coverage,
    tic,
    vizier,
)
from starsearch.data.http import fetch
from starsearch.mapdata import base_catalogue, crossmatch, pack, spectral_type, stellar_size

VSX_MAX_MAG = 9.0

NOTICE = """Star Search base catalogue: licences and credits

This file and base_catalogue.csv are worked out from the catalogues below and may be used
for non-commercial purposes, with the credits they ask for. Star Search is non-commercial.

Sources and the credit each asks for:

- Gaia Catalogue of Nearby Stars: Gaia Collaboration, Smart et al. 2021, A&A 649, A6
  (VizieR J/A+A/649/A6). Which stars are within 100 light years.
- The 10 parsec sample: Reyle et al. 2021, A&A 650, A201 (VizieR J/A+A/650/A201). Nearby
  stars Gaia could not measure, and the best distance to some that it could.
- Measured star widths: JMDC, Duvert 2016 (VizieR II/345), and widths from colours: JSDC
  version 2, Bourges et al. 2017 (VizieR II/346). "This research has made use of the Jean-Marie
  Mariotti Center JMDC and JSDC catalogues."
- Bright Star Catalogue, 5th edition: Hoffleit and Warren 1991 (VizieR V/50), and the
  Fifth Catalogue of Nearby Stars: Golovin et al. 2023, A&A 670, A19. Names and numbers.
- Star names approved by the International Astronomical Union: IAU Catalog of Star Names,
  Working Group on Star Names, compiled by E. Mamajek.
- Known planets: "This research has made use of the NASA Exoplanet Archive, which is
  operated by the California Institute of Technology, under contract with the National
  Aeronautics and Space Administration under the Exoplanet Exploration Program."
- Gaia DR3: "This work has made use of data from the European Space Agency (ESA)
  mission Gaia (https://www.cosmos.esa.int/gaia), processed by the Gaia Data Processing
  and Analysis Consortium (DPAC)." Gaia data are licensed CC BY-NC 3.0 IGO
  (https://www.cosmos.esa.int/web/gaia-users/license).
- TESS Input Catalog (TIC IDs, radius, luminosity, some temperatures): Stassun et al.
  2019, AJ 158, 138, via MAST (STScI). TESS and MAST data: public domain; attribution
  required for refereed papers.
- Temperatures marked as estimates: from the spectral type, using E. Mamajek's mean
  dwarf sequence (version 2022.04.16), Pecaut & Mamajek 2013, ApJS 208, 9.
- Temperatures from published papers: PASTEL, Soubiran et al. 2016, A&A 591, A118, read from
  VizieR B/pastel. Eleven stars have a paper of their own, named beside the value.
- Orbits of double stars: Sixth Catalog of Orbits of Visual Binary Stars. "This research has
  made use of the Washington Double Star Catalog maintained at the U.S. Naval Observatory."
- Hipparcos, new reduction: van Leeuwen 2007, A&A 474, 653, read from VizieR I/311
  (CDS, Strasbourg; mirror at CfA).
- AAVSO International Variable Star Index (VSX): Watson, Henden and Price 2006,
  Society for Astronomical Sciences Annual Symposium 25, 47, read from VizieR B/vsx.
- VizieR: "This research has made use of the VizieR catalogue access tool, CDS,
  Strasbourg, France."
"""


def _git_state(repo: Path) -> dict:
    def run(*args: str) -> str:
        try:
            return subprocess.run(
                ["git", *args], cwd=repo, capture_output=True, text=True, timeout=30, check=True
            ).stdout.strip()
        except (OSError, subprocess.SubprocessError):
            return ""

    return {
        "commit": run("rev-parse", "HEAD") or "unknown",
        "dirty": bool(run("status", "--porcelain")),
    }


def write_outputs(stars, out: Path, manifest: dict) -> None:
    out.mkdir(parents=True, exist_ok=True)
    names = [f.name for f in fields(base_catalogue.BaseStar)]
    csv_path = out / "base_catalogue.csv"
    with csv_path.open("w", encoding="utf-8", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=names)
        writer.writeheader()
        for s in stars:
            row = s.as_row()
            writer.writerow({k: ("" if v is None else v) for k, v in row.items()})
    manifest["outputs"] = {
        "base_catalogue.csv": {
            "rows": len(stars),
            "bytes": csv_path.stat().st_size,
            "sha256": hashlib.sha256(csv_path.read_bytes()).hexdigest(),
        }
    }
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    (out / "NOTICE.txt").write_text(NOTICE, encoding="utf-8")


def keeper(folder: Path | None) -> Callable[..., Any]:
    """``keep(name, ask, about)`` runs ``ask`` once and remembers its answer in ``folder``.

    ``about`` is what was asked for (a list of ids). An answer kept for another list is refused:
    used silently, it would leave new stars without their data and nobody would know."""

    def keep(name: str, ask: Callable[[], Any], about: Any = None) -> Any:
        if folder is None:
            return ask()
        file = folder / f"{name}.pickle"
        mark = hashlib.sha256(repr(about).encode()).hexdigest()
        if file.exists():
            # why: pickle runs code when read, so this is only ever a folder this program wrote.
            kept_mark, answer = pickle.loads(file.read_bytes())
            if kept_mark != mark:
                raise ValueError(f"{file} answers another question; delete it to ask again")
            print(f"  from the cache: {name}")
            return answer
        answer = ask()
        folder.mkdir(parents=True, exist_ok=True)
        file.write_bytes(pickle.dumps((mark, answer)))
        return answer

    return keep


def tic_by_position(rows: list[dict[str, str]]) -> dict[int, Any]:
    """{our star id: TIC row} for stars the TIC lists without a number we can join by."""
    found = {}
    for k, r in enumerate(rows):
        if k:
            time.sleep(tic.PAUSE_S)
        ra, dec = float(r["ra"]) * 15.0, float(r["dec"])
        pm = math.hypot(float(r.get("pmra") or 0), float(r.get("pmdec") or 0))
        hit = base_catalogue.pick_tic_by_position(
            tic.cone(ra, dec, 0.02), ra, dec, float(r["mag"]), pm
        )
        if hit is not None:
            found[int(r["id"])] = hit
    return found


def gather(keep: Callable[[str, Callable[[], Any]], Any], athyg_file: Path | None = None):
    """Ask every archive. Returns (what ``base_catalogue.build`` needs, the VSX rows, the
    planet rows, and a note of every source for the manifest)."""
    if athyg_file:
        rows = list(athyg.read_rows(athyg_file))
        star_sources = [
            {
                "name": f"AT-HYG {athyg.VERSION}",
                "file": athyg_file.name,
                "licence": athyg.LICENCE,
                "credit": athyg.CREDIT,
            }
        ]
    else:
        rows, star_sources = keep("primary", primary.download)
    rows = [r for r in rows if base_catalogue.is_selected(r)]
    gaia_ids = sorted({int(r["gaia"]) for r in rows if r.get("gaia")})
    print(f"selected {len(rows)} stars; fetching Gaia DR3 for {len(gaia_ids)}")
    gaia_rows, gaia_queries = keep("gaia", lambda: gaia.dr3_rows(gaia_ids), gaia_ids)
    sizes, _ = keep("flame", lambda: gaia.dr3_sizes(gaia_ids), gaia_ids)
    print(f"Gaia DR3 rows: {len(gaia_rows)}; FLAME sizes: {len(sizes)}")
    hip, hip_url = keep("hipparcos", vizier.hipparcos_parallaxes)
    vsx_rows, vsx_url = keep("vsx", lambda: vizier.vsx_brighter_than(VSX_MAX_MAG))
    jmdc, jsdc, size_sources = keep("angular", angular.download)
    where = [(int(r["id"]), float(r["ra"]) * 15, float(r["dec"]), float(r["mag"])) for r in rows]
    colour_sizes = angular.estimated(jsdc, where)
    print(f"widths from colours for {len(colour_sizes)} stars")
    hips = sorted({int(r["hip"]) for r in rows if r.get("hip", "").isdigit()})
    print(f"TIC rows for {len(hips)} HIP numbers")
    tic_by_hip: dict[int, list] = {}
    for t in keep("tic_hip", lambda: list(tic.lookup(hips, by="HIP")), hips):
        tic_by_hip.setdefault(t.hip, []).append(t)
    gaia_only = sorted(
        {int(r["gaia"]) for r in rows if r.get("gaia") and not r.get("hip", "").isdigit()}
    )
    print(f"TIC rows for {len(gaia_only)} Gaia IDs")
    by_gaia_id = keep("tic_gaia", lambda: list(tic.lookup(gaia_only, by="GAIA")), gaia_only)
    tic_by_gaia = {t.gaia_dr2: t for t in by_gaia_id if t.gaia_dr2}
    unmatched = [
        r
        for r in rows
        if float(r.get("mag") or 99) <= base_catalogue.NAKED_EYE_MAG
        and not (r.get("hip", "").isdigit() and int(r["hip"]) in tic_by_hip)
        and not (r.get("gaia") and int(r["gaia"]) in tic_by_gaia)
    ]
    print(f"searching the TIC by position for {len(unmatched)} naked-eye stars")
    tic_by_athyg = keep(
        "tic_position", lambda: tic_by_position(unmatched), [r["id"] for r in unmatched]
    )
    tic_ids = (
        {t.tic_id for ts in tic_by_hip.values() for t in ts}
        | {t.tic_id for t in tic_by_gaia.values()}
        | {t.tic_id for t in tic_by_athyg.values()}
    )
    print(f"asking MAST which of {len(tic_ids)} TIC stars have 2-minute light curves")
    coverage = keep("coverage", lambda: tess_coverage.observed(tic_ids), sorted(tic_ids))
    dwarf_text = keep(
        "dwarfs", lambda: fetch(spectral_type.TABLE_URL, timeout=120, retries=1)[1].decode("utf-8")
    )
    spt_table = spectral_type.parse_table(dwarf_text)
    inputs = {
        "rows": rows,
        "gaia": gaia_rows,
        "hipparcos": hip,
        "tic_by_hip": tic_by_hip,
        "tic_by_gaia": tic_by_gaia,
        "coverage": coverage,
        "spt_table": spt_table,
        "tic_by_athyg": tic_by_athyg,
        "sizes": sizes,
        "dwarf_table": stellar_size.parse_dwarf_table(dwarf_text),
        "measured": angular.measured(jmdc),
        "colour_sizes": colour_sizes,
    }
    planet_rows = keep("planets", planets.download)
    sources = [
        *star_sources,
        {
            "name": "Gaia DR3 gaia_source",
            "release": "DR3",
            "endpoint": gaia.TAP_SYNC,
            "query_template": gaia.adql_for([1, 2]).replace("1,2", "<ids>"),
            "batches": len(gaia_queries),
            "rows": len(gaia_rows),
            "licence": "CC BY-NC 3.0 IGO",
        },
        *size_sources,
        {"name": "Hipparcos new reduction (I/311/hip2)", "url": hip_url, "rows": len(hip)},
        {"name": "AAVSO VSX (B/vsx/vsx)", "url": vsx_url, "rows": len(vsx_rows)},
        {
            "name": "TESS Input Catalog, by HIP number and by Gaia ID",
            "release": "20190415",
            "endpoint": tic.MAST_INVOKE,
            "requested": {
                "hip": len(hips),
                "gaia": len(gaia_only),
                "position": len(unmatched),
            },
            "rows": {
                "hip": sum(len(v) for v in tic_by_hip.values()),
                "gaia": len(tic_by_gaia),
                "position": len(tic_by_athyg),
            },
        },
        {
            "name": "MAST TESS observations (Mast.Caom.Filtered), SPOC 120 s",
            "endpoint": tess_coverage.MAST_INVOKE,
            "requested": len(tic_ids),
            "stars_with_light_curves": len(coverage),
        },
        {
            "name": "Mamajek dwarf sequence (spectral type to temperature)",
            "release": "2022.04.16",
            "url": spectral_type.TABLE_URL,
            "rows": len(spt_table),
        },
        {
            "name": "NASA Exoplanet Archive (pscomppars)",
            "url": planets.TAP,
            "rows": len(planet_rows),
        },
    ]
    return inputs, vsx_rows, planet_rows, sources


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--athyg", type=Path, help="an AT-HYG CSV(.gz) already on disk")
    parser.add_argument("--cache", type=Path, help="keep and reuse downloads in this folder")
    args = parser.parse_args(argv)

    started = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    inputs, vsx_rows, planet_rows, sources = gather(keeper(args.cache), args.athyg)
    stars = base_catalogue.build(**inputs)
    labelled = crossmatch.match(stars, vsx_rows)
    found = planets.by_star(planet_rows, stars)
    planets.name_hosts(found, stars)
    manifest = {
        "product": "Star Search base catalogue",
        "built_at": started,
        "code": {"package": "starsearch", "version": __version__, **_git_state(Path.cwd())},
        "selection": "stars within 100 light years or brighter than magnitude 6.5",
        "distance_classes": "sure: parallax over realistic error >= 10; rough: 3 to 10; "
        "unknown: below 3 (see distance.py for the realistic error)",
        "sources": sources,
        "counts": {
            "stars": len(stars),
            "near_100ly": sum(s.near for s in stars),
            "naked_eye": sum(s.naked_eye for s in stars),
            "dist_class": dict(Counter(s.dist_class for s in stars)),
            "dist_source": dict(Counter(s.dist_source for s in stars)),
            "dist_note": dict(Counter(s.dist_note for s in stars)),
            "radius_source": dict(Counter(s.radius_source for s in stars)),
            "teff_source": dict(Counter(s.teff_source for s in stars)),
            "vsx_labelled": labelled,
            "tic_matched": sum(s.tic_id is not None for s in stars),
            "with_light_curve": sum(s.has_light_curve for s in stars),
            "with_radius": sum(s.radius_rsun is not None for s in stars),
            "with_luminosity": sum(s.lum_lsun is not None for s in stars),
            "teff_estimates": sum(s.teff_is_estimate for s in stars),
        },
    }
    write_outputs(stars, args.out, manifest)
    pack.pack(stars, args.out / "stars", manifest, NOTICE)
    (args.out / "planets.json").write_text(planets.to_json(found), encoding="utf-8")
    print(f"stars with known planets: {len(found)}")
    print(json.dumps(manifest["counts"], indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
