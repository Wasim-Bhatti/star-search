"""Build the map's base catalogue from the live sources.

Study tier: PLUMBING

Usage::

    python -m starsearch.mapdata.build --out data/map [--athyg PATH] [--keep-downloads]

It downloads the AT-HYG v4.0 "m10" subset (27.6 MB) into a temporary folder (or reads
one already on disk), fetches Gaia DR3 parallaxes for the selected stars in batches of
1,000, all Hipparcos parallaxes and the VSX entries brighter than magnitude 9 from
VizieR, then writes three files to ``--out``: ``base_catalogue.csv``, ``manifest.json``
(every source, its release, the exact queries, counts and the code version) and
``NOTICE.txt`` (the licences and credits the sources require). Temporary downloads are
deleted unless ``--keep-downloads`` is given. ``/data/`` is ignored by git.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import shutil
import subprocess
import tempfile
import time
from collections import Counter
from dataclasses import fields
from pathlib import Path

from starsearch import __version__
from starsearch.data import athyg, gaia, tic, vizier
from starsearch.mapdata import base_catalogue, crossmatch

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
- TESS Input Catalog (temperatures for stars with no colour): Stassun et al. 2019,
  AJ 158, 138, via MAST (STScI). TESS and MAST data: public domain.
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
        no_colour = sorted(
            {
                int(r["hip"])
                for r in rows
                if r.get("hip", "").isdigit()
                and not r.get("ci")
                and not (r.get("gaia") and gaia_rows.get(int(r["gaia"]), {}).get("teff_gspphot"))
            }
        )
        print(f"fetching TIC temperatures for {len(no_colour)} stars with no colour")
        tic_stars = tic.lookup(no_colour, by="HIP") if no_colour else []
        tic_teff = {t.hip: t.teff for t in tic_stars if t.hip and t.teff}
        stars = base_catalogue.build(rows, gaia_rows, hip, tic_teff)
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
                    "name": "TESS Input Catalog, temperatures by HIP",
                    "release": "20190415",
                    "endpoint": tic.MAST_INVOKE,
                    "requested": len(no_colour),
                    "rows": len(tic_stars),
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
            },
        }
        write_outputs(stars, args.out, manifest)
        print(json.dumps(manifest["counts"], indent=2))
        return 0
    finally:
        if args.keep_downloads:
            print(f"downloads kept in {tmp}")
        else:
            shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    raise SystemExit(main())
