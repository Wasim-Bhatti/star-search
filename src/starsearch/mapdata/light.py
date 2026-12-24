"""Measure how every star's light changes: one TESS sector each, stored, searched, compared.

Study tier: PLUMBING

Usage::

    python -m starsearch.mapdata.light --catalogue DIR/base_catalogue.csv --out DIR

Two steps, so a change to the mathematics never means downloading 30 GB again:

1. Fetch. About 2 MB a star from the public bucket. What is kept is a copy in 5-minute steps
   (``copies/``), the very grid ``find_period`` works on. A star already there is skipped, so
   a run that stops carries on when it is started again.
2. Measure, from the copies alone: a period for each star, given only when ``find_period``
   calls it convincing (the others are listed with none, which is a finding too), then a
   fingerprint and the ten nearest others. Writes ``light.jsonl`` (every number),
   ``light_features.json``, ``matches.json``, ``folds.bin`` (50 bytes for each star that has a
   period, in the order of their TIC numbers) and ``lightcurves/`` (what the map reads).
"""

from __future__ import annotations

import argparse
import csv
import json
import time
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor, as_completed
from pathlib import Path

import numpy as np

from starsearch.algorithms.fingerprint import fingerprint, nearest, same_footing
from starsearch.algorithms.period import STEP_D, find_period, folded, to_grid
from starsearch.data.tess import load_light_curve
from starsearch.mapdata import lightcurve_files

METHOD = "period-2 (C4, 2026-12-23): Fourier shortlist, decided by folding; one TESS sector"
MATCH_METHOD = "match-1 (C5 and C6, 2026-12-23): six numbers from the period, size and shape"
MATCHES = 10
SHARED_LIGHT_RAD = np.radians(120 / 3600)
AMPLITUDE = "highest minus lowest point of the folded light curve, as a share of the usual light"


#: Middle nine tenths of the light spread over more than this many times the star's usual light.
LOST_IN_GLARE = 1.5


def lost_in_glare(relative: np.ndarray) -> bool:
    """True where the curve cannot be this star's own light.

    TESS takes the sky's glow away. For a faint star beside a bright one what is left can be near
    nothing, and noise divided by nearly nothing swings wildly: GJ 896 B once "changed by 322%"
    on the site, and Upsilon Carinae's partner by a million times. The largest honest swing here
    is U Cephei's, 0.8."""
    low, high = np.nanpercentile(relative, [5, 95])
    return bool(high - low > LOST_IN_GLARE)


def fetch_copy(tic_id: int, sector: int, path: Path) -> str | None:
    """Stores one star's copy; returns what went wrong, or None."""
    try:
        curve = load_light_curve(sector, tic_id)
        t, flux = np.asarray(curve.time, float), np.asarray(curve.flux, float)
        good = np.isfinite(t) & np.isfinite(flux)
        t, flux = t[good], flux[good]
        usual = float(np.median(flux)) if len(flux) else 0.0
        if usual <= 0:
            return "the usual brightness is not above zero"
        values, seen = to_grid(t, flux / usual, STEP_D)
        whole = path.with_suffix(".part")
        with whole.open("wb") as fh:
            np.savez_compressed(fh, t0_btjd=t[0], flux=np.where(seen, values, np.nan).astype("<f4"))
        whole.replace(path)  # why: a copy is there whole or not at all, even if the run is stopped
        return None
    except Exception as exc:  # why: one bad file among ten thousand must not end the run
        return f"{type(exc).__name__}: {str(exc)[:200]}"


def read_copy(path: Path) -> tuple[float, np.ndarray, np.ndarray]:
    """(start in BTJD, days since then, light relative to usual) with the gaps left out."""
    with np.load(path) as f:
        t0, flux = float(f["t0_btjd"]), f["flux"].astype(float)
    seen = np.isfinite(flux)
    return t0, np.flatnonzero(seen) * STEP_D, flux[seen]


def measure(tic_id: int, sector: int, path: Path) -> dict:
    t0, t, rel = read_copy(path)
    record = {"tic_id": tic_id, "sector": sector, "points": len(t), "t0_btjd": t0}
    found = find_period(t, rel)
    if found is None:
        return record | {"period_d": None}
    return record | {
        "period_d": found.period_d,
        "amplitude": found.amplitude,
        "explained": found.explained,
        "stands_above": found.stands_above,
        "convincing": found.convincing,
        "fingerprint": fingerprint(t, rel, found.period_d) if found.convincing else None,
        "fold": one_repeat(t, rel, found.period_d) if found.convincing else None,
    }


def one_repeat(t: np.ndarray, rel: np.ndarray, period_d: float) -> list[int]:
    """The folded light in 50 steps, dimmest first, each 0 (dimmest) to 255 (brightest)."""
    shape = folded(t, rel - rel.mean(), period_d)
    level = np.round((shape - shape.min()) / np.ptp(shape) * 255).astype(int)
    return np.roll(level, -int(level.argmin())).tolist()


def thinned(record: dict, path: Path) -> dict:
    """One star's curve as the page shows it: a point each half hour, or each hour if quiet."""
    with np.load(path) as f:
        flux = f["flux"].astype(float)
    group = 6 if record.get("convincing") else 12
    keep = {k: record[k] for k in ("tic_id", "sector", "t0_btjd")}
    return keep | {"step_s": group * 300, "flux": lightcurve_files.thin(flux, group)}


def features(records: list[dict]) -> dict:
    """What the map reads (``light_features.json``)."""
    stars = {}
    for r in sorted(records, key=lambda r: r["tic_id"]):
        if "error" in r:
            continue
        sure = r.get("convincing", False)
        stars[str(r["tic_id"])] = {
            "period_d": float(f"{r['period_d']:.5g}") if sure else None,
            "amplitude": float(f"{r['amplitude']:.4g}") if sure else None,
            "sector": r["sector"],
        }
    return {
        "method_version": METHOD,
        "period_source": "Star Search, measured from TESS 2-minute light curves (SPOC PDCSAP)",
        "amplitude_definition": AMPLITUDE,
        "stars": stars,
    }


def matches(records: list[dict], places: dict[int, tuple[float, float]]) -> dict:
    """The ten stars whose light is most like each star's (``matches.json``).

    ``places`` is each star's (right ascension, declination) in degrees. Only stars with a
    convincing period have a fingerprint, so only they have matches or can be one.
    """
    known = sorted((r for r in records if r.get("fingerprint")), key=lambda r: r["tic_id"])
    tics = [r["tic_id"] for r in known]
    who, how_far = nearest(same_footing(np.array([r["fingerprint"] for r in known])), 20)
    ra, dec = np.radians(np.array([places[t] for t in tics])).T
    spot = np.column_stack([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)])
    stars = {}
    for i, tic in enumerate(tics):
        # why: TESS sees about 21 arcseconds a pixel, so stars this close share their light. They
        # would match perfectly, and it would say nothing about either.
        apart = np.linalg.norm(spot[who[i]] - spot[i], axis=1) > SHARED_LIGHT_RAD
        stars[str(tic)] = {
            "matches": [tics[j] for j in who[i][apart][:MATCHES]],
            "distances": [round(float(d), 3) for d in how_far[i][apart][:MATCHES]],
        }
    return {
        "method_version": MATCH_METHOD,
        "built_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "stars": stars,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--catalogue", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--limit", type=int, default=0, help="only the first N stars (a trial)")
    parser.add_argument("--fetch-only", action="store_true")
    parser.add_argument("--workers", type=int, default=16)
    args = parser.parse_args(argv)
    copies = args.out / "copies"
    copies.mkdir(parents=True, exist_ok=True)
    with args.catalogue.open(encoding="utf-8", newline="") as fh:
        rows = [r for r in csv.DictReader(fh) if r["tess_sectors"] and r["tic_id"]]
    jobs = [
        (tic, sector, copies / f"{tic}_s{sector:04d}.npz")
        for tic, sector in {
            int(r["tic_id"]): int(r["tess_sectors"].split(";")[0]) for r in rows
        }.items()
    ]
    jobs = jobs[: args.limit] if args.limit else jobs
    todo = [j for j in jobs if not j[2].exists()]
    print(f"{len(jobs)} stars with a light curve, {len(todo)} to fetch", flush=True)
    started, failed = time.time(), {}
    with ThreadPoolExecutor(args.workers) as pool:
        running = {pool.submit(fetch_copy, *j): j[0] for j in todo}
        for k, future in enumerate(as_completed(running), 1):
            if (problem := future.result()) is not None:
                failed[running[future]] = problem
            if k % 250 == 0:
                print(f"{k} in {time.time() - started:.0f} s", flush=True)
    (args.out / "failed.json").write_text(json.dumps(failed, indent=1), encoding="utf-8")
    print(f"could not fetch {len(failed)}", flush=True)
    if args.fetch_only:
        return 0
    copied = [j for j in jobs if j[2].exists()]
    glare = {j[0] for j in copied if lost_in_glare(read_copy(j[2])[2])}
    failed |= {tic: "its own light is lost in the glare of its neighbours" for tic in glare}
    (args.out / "failed.json").write_text(json.dumps(failed, indent=1), encoding="utf-8")
    print(f"lost in glare: {len(glare)}")
    ready = [j for j in copied if j[0] not in glare]
    with ProcessPoolExecutor() as pool:
        records = list(pool.map(measure, *zip(*ready, strict=True), chunksize=32))
    lines = "".join(json.dumps(r) + "\n" for r in records)
    (args.out / "light.jsonl").write_text(lines, encoding="utf-8")
    data = features(records)
    path = args.out / "light_features.json"
    path.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    shapes = [r["fold"] for r in sorted(records, key=lambda r: r["tic_id"]) if r.get("fold")]
    (args.out / "folds.bin").write_bytes(np.array(shapes, dtype=np.uint8).tobytes())
    by_tic = sorted(zip(records, (j[2] for j in ready), strict=True), key=lambda x: x[0]["tic_id"])
    lightcurve_files.write_packed(args.out / "lightcurves", (thinned(*x) for x in by_tic))
    places = {int(r["tic_id"]): (float(r["ra_deg"]), float(r["dec_deg"])) for r in rows}
    alike = json.dumps(matches(records, places), separators=(",", ":"))
    (args.out / "matches.json").write_text(alike, encoding="utf-8")
    sure = sum(s["period_d"] is not None for s in data["stars"].values())
    print(f"measured {len(data['stars'])}, with a period {sure}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
