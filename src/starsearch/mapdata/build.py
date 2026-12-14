"""Build the map's base catalogue from the live sources.

Study tier: PLUMBING

Usage::

    python -m starsearch.mapdata.build --out data/map [--athyg PATH] [--keep-downloads]

It downloads the AT-HYG v4.0 "m10" subset (27.6 MB) into a temporary folder (or reads
one already on disk), fetches Gaia DR3 parallaxes for the selected stars in batches of
1,000, all Hipparcos parallaxes and the VSX entries brighter than magnitude 9 from
VizieR, TIC rows and TESS coverage from MAST, then writes to ``--out``:
``base_catalogue.csv``, ``manifest.json`` (every source, its release, the exact queries,
counts and the code version), ``NOTICE.txt`` (the licences and credits the sources
require) and ``stars/``, the same catalogue packed for the browser (``pack.py``).
Temporary downloads are deleted unless ``--keep-downloads`` is given. ``/data/`` is ignored by git.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import math
import shutil
import subprocess
import tempfile
import time
from collections import Counter
from dataclasses import fields
from pathlib import Path

from starsearch import __version__
from starsearch.data import athyg, gaia, tess_coverage, tic, vizier
from starsearch.data.http import fetch
from starsearch.mapdata import base_catalogue, crossmatch, pack, spectral_type

VSX_MAX_MAG = 9.0

NOTICE = """Star Search base catalogue: licences and credits

This file and base_catalogue.csv are derived from AT-HYG and are licensed under
Creative Commons Attribution-ShareAlike 4.0 International
(https://creativecommons.org/licenses/by-sa/4.0/). Star Search is non-commercial.

Sources and the credit each asks for:

- AT-HYG v4.0 by astronexus (David Nash), https://codeberg.org/astronexus/athyg,
  CC BY-SA 4.0. Built from Tycho-2, Hipparcos, Gaia DR3, the Yale Bright Star
  Catalogue, the Gliese-Jahreiss catalogue and IAU star names.
- Gaia DR3: "This work has made use of data from the European Space Agency (ESA)
  mission Gaia (https://www.cosmos.esa.int/gaia), processed by the Gaia Data Processing
  and Analysis Consortium (DPAC)." Gaia data are licensed CC BY-NC 3.0 IGO
  (https://www.cosmos.esa.int/web/gaia-users/license).
- TESS Input Catalog (TIC IDs, radius, luminosity, some temperatures): Stassun et al.
  2019, AJ 158, 138, via MAST (STScI). TESS and MAST data: public domain; attribution
  required for refereed papers.
- Temperatures marked as estimates: from the spectral type, using E. Mamajek's mean
  dwarf sequence (version 2022.04.16), Pecaut & Mamajek 2013, ApJS 208, 9.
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


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--athyg", type=Path, help="an AT-HYG CSV(.gz) already on disk")
    parser.add_argument("--keep-downloads", action="store_true")
    args = parser.parse_args(argv)

    started = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    tmp = Path(tempfile.mkdtemp(prefix="starsearch-build-"))
    try:
        if args.athyg:
            athyg_path, athyg_url = args.athyg, f"local file {args.athyg.name}"
        else:
            athyg_path, athyg_url = athyg.download(tmp)
        rows = [r for r in athyg.read_rows(athyg_path) if base_catalogue.is_selected(r)]
        gaia_ids = sorted({int(r["gaia"]) for r in rows if r.get("gaia")})
        print(f"selected {len(rows)} stars; fetching Gaia DR3 for {len(gaia_ids)}")
        gaia_rows, gaia_queries = gaia.dr3_rows(gaia_ids)
        print(f"Gaia DR3 rows: {len(gaia_rows)}; fetching Hipparcos and VSX")
        hip, hip_url = vizier.hipparcos_parallaxes()
        vsx_rows, vsx_url = vizier.vsx_brighter_than(VSX_MAX_MAG)
        hips = sorted({int(r["hip"]) for r in rows if r.get("hip", "").isdigit()})
        print(f"fetching TIC rows for {len(hips)} HIP numbers")
        tic_by_hip: dict[int, list] = {}
        for t in tic.lookup(hips, by="HIP"):
            tic_by_hip.setdefault(t.hip, []).append(t)
        gaia_only = sorted(
            {int(r["gaia"]) for r in rows if r.get("gaia") and not r.get("hip", "").isdigit()}
        )
        print(f"fetching TIC rows for {len(gaia_only)} Gaia IDs")
        tic_by_gaia = {t.gaia_dr2: t for t in tic.lookup(gaia_only, by="GAIA") if t.gaia_dr2}
        unmatched = [
            r
            for r in rows
            if base_catalogue.is_selected(r)
            and float(r.get("mag") or 99) <= base_catalogue.NAKED_EYE_MAG
            and not (r.get("hip", "").isdigit() and int(r["hip"]) in tic_by_hip)
            and not (r.get("gaia") and int(r["gaia"]) in tic_by_gaia)
        ]
        print(f"searching the TIC by position for {len(unmatched)} naked-eye stars")
        tic_by_athyg = {}
        for k, r in enumerate(unmatched):
            if k:
                time.sleep(tic.PAUSE_S)
            ra, dec = float(r["ra"]) * 15.0, float(r["dec"])
            pm = math.hypot(float(r.get("pmra") or 0), float(r.get("pmdec") or 0))
            found = base_catalogue.pick_tic_by_position(
                tic.cone(ra, dec, 0.02), ra, dec, float(r["mag"]), pm
            )
            if found is not None:
                tic_by_athyg[int(r["id"])] = found
        tic_ids = (
            {t.tic_id for ts in tic_by_hip.values() for t in ts}
            | {t.tic_id for t in tic_by_gaia.values()}
            | {t.tic_id for t in tic_by_athyg.values()}
        )
        print(f"asking MAST which of {len(tic_ids)} TIC stars have 2-minute light curves")
        coverage = tess_coverage.observed(tic_ids)
        spt_table = spectral_type.parse_table(
            fetch(spectral_type.TABLE_URL, timeout=120, retries=1)[1].decode("utf-8")
        )
        stars = base_catalogue.build(
            rows, gaia_rows, hip, tic_by_hip, tic_by_gaia, coverage, spt_table, tic_by_athyg
        )
        labelled = crossmatch.match(stars, vsx_rows)
        manifest = {
            "product": "Star Search base catalogue",
            "built_at": started,
            "code": {"package": "starsearch", "version": __version__, **_git_state(Path.cwd())},
            "selection": "AT-HYG stars within 100 light years or brighter than magnitude 6.5",
            "distance_classes": "sure: parallax/error >= 10; rough: 3 to 10; unknown: below 3",
            "sources": [
                {
                    "name": "AT-HYG",
                    "release": athyg.VERSION,
                    "url": athyg_url,
                    "licence": athyg.LICENCE,
                },
                {
                    "name": "Gaia DR3 gaia_source",
                    "release": "DR3",
                    "endpoint": gaia.TAP_SYNC,
                    "query_template": gaia.adql_for([1, 2]).replace("1,2", "<ids>"),
                    "batches": len(gaia_queries),
                    "rows": len(gaia_rows),
                    "licence": "CC BY-NC 3.0 IGO",
                },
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
            ],
            "counts": {
                "stars": len(stars),
                "near_100ly": sum(s.near for s in stars),
                "naked_eye": sum(s.naked_eye for s in stars),
                "dist_class": dict(Counter(s.dist_class for s in stars)),
                "dist_source": dict(Counter(s.dist_source for s in stars)),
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
        print(json.dumps(manifest["counts"], indent=2))
        return 0
    finally:
        if args.keep_downloads:
            print(f"downloads kept in {tmp}")
        else:
            shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    raise SystemExit(main())
