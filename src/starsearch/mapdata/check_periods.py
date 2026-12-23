"""Compare our measured periods with the ones astronomers have published (VSX).

Study tier: PLUMBING

Usage::

    python -m starsearch.mapdata.check_periods --catalogue DIR/base_catalogue.csv --light DIR

Reads ``light.jsonl`` and prints how often a convincing period agrees with the published one,
for stars that repeat steadily (pairs, spinning stars, Cepheids) and for all types. The two
are kept apart because a star that rings at many periods at once has no single right answer:
its published period is one of several. The figures on the public page come from here.
"""

from __future__ import annotations

import argparse
import csv
import json
from collections import Counter
from pathlib import Path

from starsearch.algorithms.period import LONGEST_D, SHORTEST_D

#: VSX types whose light repeats at one steady period.
STEADY = {"EA", "EB", "EW", "E", "ELL", "ACV", "SXARI", "DCEP", "DCEPS", "CEP", "RR", "ROT",
          "BY", "RS"}  # fmt: skip
PAIRS = {"EA", "EB", "EW", "E"}
WITHIN = 0.02


def verdict(ours: float, published: float) -> str:
    for name, factor in (("same", 1.0), ("half", 0.5), ("double", 2.0)):
        if abs(ours / (published * factor) - 1) <= WITHIN:
            return name
    return "other"


def main_type(code: str) -> str:
    for mark in "+|/:":
        code = code.split(mark)[0]
    return code


def compare(records: list[dict], published: dict[int, tuple[str, float]]) -> dict[str, Counter]:
    """{group: how many of each verdict} over the convincing periods that have one published."""
    out = {"steady": Counter(), "pairs": Counter(), "all": Counter()}
    for r in records:
        code, days = published.get(r["tic_id"], ("", 0.0))
        if not r.get("convincing") or not SHORTEST_D <= days <= LONGEST_D:
            continue
        said = verdict(r["period_d"], days)
        out["all"][said] += 1
        if main_type(code) in STEADY:
            out["steady"][said] += 1
        if main_type(code) in PAIRS:
            out["pairs"][said] += 1
    return out


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--catalogue", type=Path, required=True)
    parser.add_argument("--light", type=Path, required=True)
    args = parser.parse_args(argv)
    with args.catalogue.open(encoding="utf-8", newline="") as fh:
        published = {
            int(r["tic_id"]): (r["vsx_type"], float(r["vsx_period_d"]))
            for r in csv.DictReader(fh)
            if r["tic_id"] and r["vsx_period_d"]
        }
    lines = (args.light / "light.jsonl").read_text(encoding="utf-8").splitlines()
    records = [json.loads(line) for line in lines]
    print(f"measured {len(records)}, convincing {sum(bool(r.get('convincing')) for r in records)}")
    for group, counts in compare(records, published).items():
        total = sum(counts.values())
        shares = ", ".join(f"{k} {n} ({n / total:.0%})" for k, n in counts.most_common())
        print(f"{group}: {total} stars: {shares}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
