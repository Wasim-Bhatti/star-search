"""Cut the front end's fixtures folder from a real base-catalogue build.

Study tier: PLUMBING

Usage::

    python -m starsearch.mapdata.fixtures --catalogue BUILD_DIR --out fixtures/map

It takes 50 stars from ``BUILD_DIR/base_catalogue.csv`` (the six the design names,
Algol, Sirius, Proxima Centauri, Rigel, Betelgeuse and Deneb, then a spread chosen by a
fixed seed: stars with light curves, rough and unknown distances, estimated
temperatures, faint neighbours), packs them in the browser format, fetches three real
light curves (Algol, Polaris, Proxima Centauri) from the public TESS bucket, writes
their display copies, and writes period, amplitude and matches files that are clearly
labelled **illustrative**, because the real ones come from CORE code not yet run.

The committed fixtures were cut on 2026-12-14. ``--add-columns`` gives them any column added to
the format since, empty except for Alpha Centauri B's note, and leaves every value the browser
tests are written against as it was.
"""

from __future__ import annotations

import argparse
import csv
import json
import random
import shutil
import tempfile
from pathlib import Path

import numpy as np

from starsearch.data import tess
from starsearch.mapdata import lightcurve_files, pack

NAMED = ("Algol", "Sirius", "Proxima Centauri", "Rigel", "Betelgeuse", "Deneb")
EXTRA = ("Vega", "Polaris", "Barnard's Star", "Arcturus", "Canopus", "Toliman")
CURVES = ("Algol", "Polaris", "Proxima Centauri")
SEED = 20261214
ILLUSTRATIVE = "fixture-illustrative: not produced by Star Search's matching code"


def choose(rows: list[dict], n: int = 50) -> list[dict]:
    by_name = {r["name"]: r for r in rows}
    picked = [by_name[x] for x in NAMED + EXTRA if x in by_name]
    rng = random.Random(SEED)
    pools = [
        [r for r in rows if r["dist_class"] == "rough"],
        [r for r in rows if r["dist_class"] == "unknown"],
        [r for r in rows if r["teff_is_estimate"] == "True"],
        [r for r in rows if r["teff_source"] == "unknown"],
        [r for r in rows if r["has_light_curve"] == "True" and r["vsx_type"]],
        [r for r in rows if r["has_light_curve"] == "True" and r["near"] == "True"],
        rows,
    ]
    quotas = (5, 5, 4, 3, 8, 6, 100)
    for pool, quota in zip(pools, quotas, strict=True):
        taken = 0
        for r in rng.sample(pool, len(pool)):
            if len(picked) >= n or taken >= quota:
                break
            if r not in picked:
                picked.append(r)
                taken += 1
    return picked[:n]


def amplitude_provisional(flux_rel: np.ndarray) -> float:
    """95th minus 5th percentile of relative flux. Provisional: the real definition is C5's."""
    return float(np.percentile(flux_rel, 95) - np.percentile(flux_rel, 5))


def add_columns(stars: Path) -> list[str]:
    """Bring an older fixtures folder up to the format; returns the columns it added."""
    index = json.loads((stars / "columns.json").read_text(encoding="utf-8"))
    names = json.loads((stars / "text.json").read_text(encoding="utf-8"))["proper"]
    have = {c["name"] for c in index["columns"]}
    empty = [dict.fromkeys([*pack.COLUMNS, *pack.TEXT]) for _ in names]
    empty[names.index("Toliman")]["dist_note"] = "companion"
    with tempfile.TemporaryDirectory() as tmp:
        fresh = pack.pack(empty, Path(tmp))
        added = [c for c in fresh["columns"] if c["name"] not in have]
        for c in added:
            shutil.copy(Path(tmp) / c["file"], stars / c["file"])
    index["columns"] += added
    (stars / "columns.json").write_text(json.dumps(index, indent=1) + "\n", encoding="utf-8")
    return [c["name"] for c in added]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--catalogue", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--add-columns", action="store_true")
    args = parser.parse_args(argv)
    if args.add_columns:
        print("added", add_columns(args.out / "stars"))
        return 0
    rows = list(csv.DictReader((args.catalogue / "base_catalogue.csv").open(encoding="utf-8")))
    stars = choose(rows)
    manifest = json.loads((args.catalogue / "manifest.json").read_text(encoding="utf-8"))
    manifest["fixture"] = {"rows": len(stars), "seed": SEED, "cut_from_build": manifest["built_at"]}
    notice = (args.catalogue / "NOTICE.txt").read_text(encoding="utf-8")
    pack.pack(stars, args.out / "stars", manifest, notice)

    lc_dir = args.out / "lightcurves"
    lc_dir.mkdir(parents=True, exist_ok=True)
    entries, features = [], {}
    by_name = {r["name"]: r for r in stars}
    for name in CURVES:
        r = by_name[name]
        tic_id, sector = int(r["tic_id"]), int(r["tess_sectors"].split(";")[0])
        lc = tess.load_light_curve(sector, tic_id)
        t, f = lightcurve_files.downsample(lc.time, lc.flux)
        key = tess.light_curve_prefix(sector, tic_id)
        entries.append(
            lightcurve_files.write(
                lc_dir,
                tic_id,
                sector,
                t,
                f,
                {
                    "t0_btjd": float(lc.time[0]),
                    "source": f"s3://{tess.BUCKET}/{key}",
                    "points_before_downsampling": int(len(lc.time)),
                },
            )
        )
        period = float(r["vsx_period_d"]) if r["vsx_period_d"] else None
        features[str(tic_id)] = {
            "period_d": period,
            "amplitude": round(amplitude_provisional(f), 5),
            "sector": sector,
        }
    lightcurve_files.write_index(lc_dir, entries)
    (args.out / "light_features.json").write_text(
        json.dumps(
            {
                "method_version": ILLUSTRATIVE,
                "period_source": "VSX period where listed (not Star Search's period search)",
                "amplitude_definition": "95th minus 5th percentile of flux_rel (provisional)",
                "stars": features,
            },
            indent=1,
        )
        + "\n",
        encoding="utf-8",
    )
    with_lc = [int(r["tic_id"]) for r in stars if r["has_light_curve"] == "True"]
    matches = {}
    for tic_id in features:
        others = [t for t in with_lc if t != int(tic_id)][:10]
        matches[tic_id] = {
            "matches": others,
            "distances": [round(0.1 * (k + 1), 2) for k in range(len(others))],
        }
    (args.out / "matches.json").write_text(
        json.dumps(
            {"method_version": ILLUSTRATIVE, "built_at": manifest["built_at"], "stars": matches},
            indent=1,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"wrote {len(stars)} stars and {len(entries)} light curves to {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
