"""Fetch the outside measurements we check ourselves against, and freeze them in the repo.

Study tier: PLUMBING

Usage::

    python -m starsearch.truth.benchmarks --out benchmarks

Each file is a small extract of a published catalogue: only the columns the checks need. They
are committed, so the checks run offline and always against the same numbers; run this again
only on purpose, and read the difference. ``anchors.csv`` is not fetched: it is typed from the
papers it names, and lives beside the others.
"""

from __future__ import annotations

import argparse
import csv
from pathlib import Path

from starsearch.data import angular, censuses, primary, vizier
from starsearch.data.http import fetch

WHOLE = {"-out.max": "unlimited"}


def save(out: Path, name: str, rows: list[dict], columns: list[str]) -> None:
    with (out / f"{name}.csv").open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, columns, extrasaction="ignore", lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    print(f"{name}: {len(rows)} rows")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, required=True)
    out = parser.parse_args(argv).out
    out.mkdir(parents=True, exist_ok=True)

    reyle, _, _ = censuses.download()
    near = [
        {"system": r["Sys"], "star": r["ObjName"], "hip": r["HIP"].replace("HIP", "").strip(),
         "gaia": r["GaiaEDR3"], "ra": r["RAICRS"], "dec": r["DEICRS"], "pmra": r["pmRA"],
         "pmdec": r["pmDE"], "plx": r["plx"], "e_plx": r["e_plx"], "v": r["Vmag"], "g": r["Gmag"]}
        for r in reyle
        if r["ObjType"] in censuses.STAR_TYPES and (r["Vmag"] or r["Gmag"])
    ]  # fmt: skip
    save(out, "within_10_parsecs", near, list(near[0]))

    gbs, _ = vizier.query({"-source": "J/A+A/682/A145", "-out": "**"} | WHOLE)
    rows = [
        {"hip": r["HIP"].replace("HIP", ""), "gaia": r["GaiaDR3"], "teff": r["Teff"],
         "e_teff": r["e_Teff"], "lum": r["Lum"], "e_lum": r["e_Lum"], "radius": r["Rad"],
         "e_radius": r["e_Rad"]}
        for r in gbs
    ]  # fmt: skip
    save(out, "gaia_fgk_benchmark_stars", rows, list(rows[0]))

    jmdc, _, _ = angular.download()
    rows = [
        {"hd": hd, "mas": d, "e_mas": e, "paper": paper}
        for hd, found in sorted(angular.measured(jmdc).items())
        for d, e, paper in found
    ]
    save(out, "measured_diameters", rows, list(rows[0]))

    pairs, _ = vizier.query({"-source": "J/ApJS/258/16/tess-ebs", "-out": "TIC,Per,Morph"} | WHOLE)
    rows = [{"tic": int(r["TIC"]), "period_d": r["Per"]} for r in pairs if r["Per"]]
    save(out, "tess_eclipsing_pairs", rows, ["tic", "period_d"])

    bright, _ = vizier.query(
        {"-source": "V/50/catalog", "-out": "HR,HD,Vmag,RAJ2000,DEJ2000", "Vmag": "<6.0"} | WHOLE
    )
    # why: a star that is only sometimes this bright is no gap in the map; Hipparcos, which
    # watched for three years, gives such a star a fainter usual magnitude.
    hips, _ = vizier.query({"-source": "I/239/hip_main", "-out": "HD,Vmag"} | WHOLE)
    usual = {r["HD"]: float(r["Vmag"]) for r in hips if r["HD"] and r["Vmag"]}
    bright = [r for r in bright if usual.get(r["HD"], 0.0) <= primary.BRIGHT_V]
    save(out, "bright_stars", bright, ["HR", "HD", "Vmag", "RAJ2000", "DEJ2000"])

    text = fetch(primary.IAU_NAMES_URL, timeout=120, retries=1)[1].decode("utf-8")
    save(out, "star_names", primary.parse_iau_names(text), ["name", "hip", "ra", "dec"])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
