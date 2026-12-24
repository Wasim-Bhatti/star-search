"""Measure how wrong each source is, so the margins we state are found and not invented.

Study tier: SUPPORTING

Usage::

    python -m starsearch.mapdata.calibrate --cache DIR --out benchmarks/calibration.json

Approach and trade-offs:
    Two questions, each answered by comparing with something better.

    Hipparcos against Gaia. Both measured some 98,000 stars. Where Gaia's fit is good it is
    about twenty times sharper, so the difference is Hipparcos's real error. We look for the
    amount which, added in quadrature to the published error, makes 68 in 100 differences
    fall within one error; if errors behave, 95 in 100 then fall within two, which is the
    check that a single number is enough. It found 0.56 mas for ordinary solutions.

    Widths and brightness by source. The catalogue is built four times, each time with the
    better sources taken away, and each source's widths are compared with directly measured
    ones, by size as we state it (the only size a visitor sees). The margin is what 68 in 100
    fall within. It includes the error of the measurements themselves (about 4%), which makes
    it a little generous. The tails are longer than a bell curve's: see ``p95``.

    The result is committed; ``tests/test_calibration.py`` fails if the constants in
    ``distance.py`` and ``widths.py`` drift from it.
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import urllib.parse
from dataclasses import replace
from pathlib import Path
from statistics import median

import numpy as np

from starsearch.data import angular, gaia
from starsearch.data.http import fetch
from starsearch.mapdata import base_catalogue, build, distance, widths
from starsearch.truth.score import read


def both_surveys() -> list[dict[str, str]]:
    """Gaia's parallax for every star Hipparcos measured, in slices the archive answers whole."""
    out = []
    for low in range(0, 125_000, 25_000):
        adql = (
            "SELECT h.original_ext_source_id AS hip, g.parallax, g.parallax_error, g.ruwe "
            "FROM gaiadr3.hipparcos2_best_neighbour AS h JOIN gaiadr3.gaia_source AS g "
            "ON g.source_id = h.source_id WHERE h.number_of_neighbours = 1 AND "
            f"h.original_ext_source_id >= {low} AND h.original_ext_source_id < {low + 25_000}"
        )
        body = urllib.parse.urlencode(
            {"REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "csv", "QUERY": adql}
        ).encode()
        text = fetch(gaia.TAP_SYNC, data=body, method="POST", timeout=300, retries=4, backoff_s=30)
        out += csv.DictReader(io.StringIO(text[1].decode()))
    return out


def extra_error(diff: np.ndarray, known: np.ndarray) -> float:
    """The amount to add in quadrature so that 68.3% of ``diff`` lie within one error."""
    low, high = 0.0, 10.0
    for _ in range(40):
        middle = (low + high) / 2
        inside = np.percentile(np.abs(diff) / np.hypot(known, middle), 68.3) < 1
        low, high = (low, middle) if inside else (middle, high)
    return (low + high) / 2


def hipparcos(hip: dict[int, tuple], pairs: list[dict[str, str]]) -> dict:
    kept = []
    for r in pairs:
        h = hip.get(int(r["hip"]))
        if h is None or not r["parallax"] or not r["ruwe"] or float(r["ruwe"]) > 1.4:
            continue
        kept.append((h[0] - float(r["parallax"]), h[1], 1.3 * float(r["parallax_error"]),
                     distance.hipparcos_disturbed(h[2], h[3])))  # fmt: skip
    diff, own, theirs, disturbed = np.array(kept).T
    plain = disturbed == 0
    extra = extra_error(diff[plain], np.hypot(own, theirs)[plain])
    out = {"extra_mas": round(extra, 3)}
    for label, chosen, factor in (
        ("ordinary", plain, 1.0), ("disturbed", ~plain, distance.HIP_DISTURBED_FACTOR),
    ):  # fmt: skip
        real = np.sqrt((factor * own) ** 2 + extra**2 + theirs**2)[chosen]
        off = np.abs(diff[chosen])
        out[label] = {
            "stars": int(chosen.sum()),
            "within_1_published": round(float(np.mean(off < np.hypot(own, theirs)[chosen])), 3),
            "within_1": round(float(np.mean(off < real)), 3),
            "within_2": round(float(np.mean(off < 2 * real)), 3),
        }
    return out


def one_source_at_a_time(inputs: dict) -> dict[str, list]:
    """The catalogue built from each source alone, best first."""
    bare = {
        k: {n: ([replace(t, radius=None, lum=None) for t in v] if isinstance(v, list)
                else replace(v, radius=None, lum=None)) for n, v in inputs[k].items()}
        for k in ("tic_by_hip", "tic_by_gaia", "tic_by_athyg")
    }  # fmt: skip
    take = inputs | {"measured": None}
    made = {widths.FLAME: base_catalogue.build(**take)}
    take = take | {"sizes": {}}
    made[widths.JSDC] = base_catalogue.build(**take)
    take = take | {"colour_sizes": {}}
    made[widths.TIC] = base_catalogue.build(**take)
    made[widths.DERIVED] = base_catalogue.build(**(take | bare))
    return made


def spread_of(ratios: list[float]) -> dict:
    logs = np.log(ratios)
    return {
        "stars": len(ratios),
        "middle": round(float(np.exp(np.median(logs))), 3),
        "p68": round(float(np.exp(np.percentile(np.abs(logs), 68.3))), 3),
        "p95": round(float(np.exp(np.percentile(np.abs(logs), 95.4))), 3),
    }


def sizes(inputs: dict) -> dict:
    truth = {(r["hip"], r["gaia"]): r for r in read("gaia_fgk_benchmark_stars")}
    by_hip = {h: r for (h, _), r in truth.items() if h}
    by_gaia = {g: r for (_, g), r in truth.items() if g}
    out: dict = {"radius": {}, "luminosity": {}, "luminosity_cool": {}}
    best: list[float] = []  # our estimate, from whichever source comes first, in the first build
    for source, stars in one_source_at_a_time(inputs).items():
        bands: list[list[float]] = [[], [], []]
        lum: list[float] = []
        cool: list[float] = []
        for s in stars:
            found = inputs["measured"].get(s.hd)
            known = found and s.dist_class == "sure" and s.radius_rsun
            if known and source == widths.FLAME:
                best.append(s.radius_rsun / widths.angular_radius(median(angular.by_paper(found)),
                                                                  s.dist_pc))  # fmt: skip
            if known and s.radius_source == source:
                # why: not vetted against the colours, as the map does, because one of the
                # sources under test is made from those same colours and would be flattered.
                true = median(angular.by_paper(found))
                ratio = s.radius_rsun / widths.angular_radius(true, s.dist_pc)
                bands[widths._band(s.radius_rsun)].append(ratio)
            b = by_hip.get(str(s.hip)) or by_gaia.get(str(s.gaia_dr3))
            if s.lum_source == source and b and b["lum"]:
                is_cool = s.teff_k is not None and s.teff_k < widths.COOL_K
                (cool if is_cool else lum).append(s.lum_lsun / float(b["lum"]))
        out["radius"][source] = [spread_of(b) if len(b) > 7 else None for b in bands]
        out["luminosity"][source] = spread_of(lum) if len(lum) > 7 else None
        out["luminosity_cool"][source] = spread_of(cool) if len(cool) > 7 else None
    within = float(np.mean(np.abs(np.log(best)) <= np.log(1.2)))
    out["estimates"] = spread_of(best) | {"within_20": round(within, 3)}
    return out


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--cache", type=Path, required=True, help="the folder build.py kept")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args(argv)
    keep = build.keeper(args.cache)
    inputs, *_ = build.gather(keep)
    result = {
        "hipparcos": hipparcos(inputs["hipparcos"], keep("both_surveys", both_surveys)),
        **sizes(inputs),
    }
    text = json.dumps(result, indent=1, ensure_ascii=False)
    args.out.write_text(text + "\n", encoding="utf-8")
    print(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
