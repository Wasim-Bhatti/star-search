"""Score the files the site ships against what other people measured.

Study tier: SUPPORTING

Usage::

    python -m starsearch.truth.score --write     # refresh web/public/data/scorecard.json

Approach and trade-offs:
    Our other tests ask "does the code do what we meant?". This one asks "is what we show
    true?", which is a different question: until 2026-12-24 every test passed while the map
    put Alpha Centauri B at the wrong distance and left ten nearby systems out.

    It reads only the shipped files and the frozen measurements in ``benchmarks/``, so it
    runs offline in a second and judges exactly what a visitor gets. Each check returns its
    score, the words for the public page, and whether it passed. The same numbers feed the
    tests (``tests/test_truth.py``) and the page, so the page cannot be rosier than the tests.
    Checks we do badly on are kept, with a pass mark that is honest about today: a mark may be
    raised, and lowered only with a reason written beside it.

    Two limits, stated on the page. Some of these measurements are also used to build the map
    (the 10 parsec census, the measured widths), so for those the check proves we carried them
    over faithfully, not that they are right; the words say which. And a benchmark covers the
    stars somebody bothered to measure, which are brighter than most.
"""

from __future__ import annotations

import argparse
import csv
import json
import math
from collections import Counter
from dataclasses import asdict, dataclass
from pathlib import Path

import numpy as np

from starsearch.data.primary import moved, separation_arcsec
from starsearch.mapdata import deep
from starsearch.mapdata.check_periods import verdict

ROOT = Path(__file__).resolve().parents[3]
BENCHMARKS = ROOT / "benchmarks"
SHIPPED = ROOT / "web" / "public" / "data"
OUTPUT = SHIPPED / "scorecard.json"


@dataclass(frozen=True)
class Check:
    id: str
    question: str
    answer: str
    against: str
    independent: bool
    score: float
    mark: float
    passed: bool
    note: str = ""
    #: What we would call good. ``mark`` only guards against getting worse; a check may pass its
    #: mark and still fall short of this, and the page then says "not good enough yet".
    goal: float = 0.0

    @property
    def good(self) -> bool:
        return self.passed and self.score >= self.goal


def read(name: str) -> list[dict[str, str]]:
    with (BENCHMARKS / f"{name}.csv").open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def _f(text: str | None) -> float | None:
    return float(text) if text not in (None, "") else None


class Shipped:
    """The star files exactly as the browser gets them, with joins by catalogue number."""

    def __init__(self, folder: Path = SHIPPED) -> None:
        self.folder = Path(folder)
        stars = self.folder / "map" / "stars"
        index = json.loads((stars / "columns.json").read_text(encoding="utf-8"))
        self.columns: dict[str, np.ndarray] = {}
        for c in index["columns"]:
            raw = np.fromfile(stars / c["file"], dtype=c["dtype"])
            if "categories" in c:
                raw = np.array([*c["categories"], ""], dtype=object)[
                    np.where(raw == 255, len(c["categories"]), raw)
                ]
            self.columns[c["name"]] = raw
        self.text = json.loads((stars / "text.json").read_text(encoding="utf-8"))
        self.join()
        self.light = json.loads(
            (self.folder / "map" / "light_features.json").read_text(encoding="utf-8")
        )["stars"]
        self.deep = json.loads((self.folder / "deep" / "deep.json").read_text(encoding="utf-8"))
        self.deep_names = json.loads(
            (self.folder / "deep" / "names.json").read_text(encoding="utf-8")
        )

        self.calibration = json.loads((BENCHMARKS / "calibration.json").read_text(encoding="utf-8"))

    def __getitem__(self, name: str) -> np.ndarray:
        return self.columns[name]

    def join(self) -> None:
        self.by_hip = {int(h): i for i, h in enumerate(self["hip"]) if h}
        self.by_gaia = {g: i for i, g in enumerate(self.text["gaia_dr3"]) if g}
        self.by_hd = {int(h): i for i, h in enumerate(self["hd"]) if h}
        self.cells: dict[tuple[int, int], list[int]] = {}
        for i, (ra, dec) in enumerate(zip(self["ra_deg"], self["dec_deg"], strict=True)):
            self.cells.setdefault((int(ra), int(dec // 1)), []).append(i)

    def star(self, hip: str = "", gaia: str = "") -> int | None:
        found = self.by_hip.get(int(hip)) if hip else None
        return found if found is not None else self.by_gaia.get(gaia)

    def around(self, ra: float, dec: float, arcsec: float) -> list[int]:
        near = [
            i
            for a in (-1, 0, 1)
            for b in (-1, 0, 1)
            for i in self.cells.get(((int(ra) + a) % 360, int(dec // 1) + b), [])
        ]
        here = [
            (separation_arcsec((ra, dec), (float(self["ra_deg"][i]), float(self["dec_deg"][i]))), i)
            for i in near
        ]
        return [i for gap, i in sorted(here) if gap <= arcsec]


def percent(x: float) -> str:
    return f"{100 * x:.0f} in every 100"


# ---- the checks ------------------------------------------------------------------------


def neighbours(s: Shipped) -> Check:
    """Every star system within 10 parsecs must have at least one star on the map."""
    present: dict[str, bool] = {}
    names: dict[str, str] = {}
    for r in read("within_10_parsecs"):
        there = s.star(r["hip"], r["gaia"]) is not None
        if not there:
            here = moved(
                float(r["ra"]), float(r["dec"]), _f(r["pmra"]) or 0, _f(r["pmdec"]) or 0, -16
            )
            there = any(s["dist_pc"][i] < 12 for i in s.around(*here, 10.0))
        present[r["system"]] = present.get(r["system"], False) or there
        names.setdefault(r["system"], r["star"])
    missing = [names[k] for k, ok in present.items() if not ok]
    share = 1 - len(missing) / len(present)
    return Check(
        "neighbours",
        "Is every star system within 33 light years on the map?",
        f"{len(present) - len(missing)} of {len(present)} are.",
        "The 10 parsec census, Reyle et al. 2021",
        False,
        share, 1.0, not missing,
        ("Missing: " + ", ".join(missing[:12])) if missing else
        "Ten were missing until 24 December 2026.",
    )  # fmt: skip


def near_distances(s: Shipped) -> Check:
    """Distances within 10 parsecs against the census's hand-picked best values."""
    off = []
    for r in read("within_10_parsecs"):
        i = s.star(r["hip"], r["gaia"])
        if i is not None and s["dist_class"][i] == "sure":
            off.append((abs(float(s["dist_pc"][i]) * float(r["plx"]) / 1000.0 - 1), r["star"]))
    worst = max(off)
    share = float(np.mean([x < 0.02 for x, _ in off]))
    return Check(
        "near_distances",
        "Are the distances of our nearest neighbours right?",
        f"{sum(x < 0.02 for x, _ in off)} of {len(off)} agree within 2%. The farthest off, "
        f"{worst[1]}, is {100 * worst[0]:.0f}% out.",
        "The 10 parsec census, Reyle et al. 2021",
        False,
        share, 0.99, share >= 0.99 and worst[0] < 0.06,
        "Many are the same Gaia measurement in both lists.",
    )  # fmt: skip


def names(s: Shipped) -> Check:
    """Each approved star name must sit on the star at that place in the sky."""
    wrong, seen = [], 0
    for r in read("star_names"):
        hip = int(r["hip"]) if r["hip"] else None
        i = s.by_hip.get(hip) if hip else None
        if i is None:
            continue
        seen += 1
        here = (float(s["ra_deg"][i]), float(s["dec_deg"][i]))
        gap = separation_arcsec(here, (float(r["ra"]), float(r["dec"])))
        # The list gives some places for 1991 and some for 2000, and a few stars move fast.
        motion = math.hypot(*(np.nan_to_num(s[c][i]) for c in ("pm_ra_mas_yr", "pm_dec_mas_yr")))
        if s.text["proper"][i] != r["name"] or gap > 30.0 + motion / 100.0:
            wrong.append(r["name"])
    share = 1 - len(wrong) / seen
    return Check(
        "names",
        "Are the star names on the right stars?",
        f"{seen - len(wrong)} of {seen} are."
        + (f" Wrong: {', '.join(wrong[:8])}." if wrong else ""),
        "The International Astronomical Union's list of approved names",
        False,
        share, 1.0, not wrong,
    )  # fmt: skip


def naked_eye(s: Shipped) -> Check:
    """Every star of magnitude 6.0 or brighter in the Bright Star Catalogue must be here. Stars
    that reach it only at their brightest are left out of the benchmark (``benchmarks.py``)."""
    missing, total = [], 0
    for r in read("bright_stars"):
        if not r["RAJ2000"] or not r["HD"]:  # a few entries are old novae and clusters
            continue
        total += 1
        h, m, sec = (float(x) for x in r["RAJ2000"].split())
        sign = -1 if r["DEJ2000"].startswith("-") else 1
        d, dm, ds = (abs(float(x)) for x in r["DEJ2000"].split())
        here = (15 * (h + m / 60 + sec / 3600), sign * (d + dm / 60 + ds / 3600))
        if int(r["HD"]) not in s.by_hd and not s.around(*here, 20.0):
            missing.append(f"HD {r['HD']}")
    share = 1 - len(missing) / total
    return Check(
        "naked_eye",
        "Is every star you can see by eye on the map?",
        f"{total - len(missing):,} of {total:,} are.",
        "The Bright Star Catalogue, to magnitude 6.0",
        False,
        share, 0.999, share >= 0.999,
        ("Not here: " + ", ".join(missing[:8])) if missing else
        "Stars that only sometimes grow bright enough to see are not counted.",
    )  # fmt: skip


def _ratios(s: Shipped, column: str, truth: str) -> list[tuple[float, float]]:
    """[(how many times too big, our margin)] against the Gaia FGK benchmark stars."""
    out = []
    factor = {"radius_rsun": "radius_factor", "lum_lsun": "lum_factor"}.get(column)
    for r in read("gaia_fgk_benchmark_stars"):
        i, t = s.star(r["hip"], r["gaia"]), _f(r[truth])
        if i is None or not t or not np.isfinite(s[column][i]):
            continue
        out.append((float(s[column][i]) / t, float(s[factor][i]) if factor else 1.04))
    return out


def _within(pairs: list[tuple[float, float]], limit: float) -> float:
    return float(np.mean([abs(math.log(r)) <= math.log(1 + limit) for r, _ in pairs]))


def temperatures(s: Shipped) -> Check:
    pairs = _ratios(s, "teff_k", "teff")
    share = _within(pairs, 0.05)
    return Check(
        "temperatures",
        "Are the temperatures right?",
        f"Of {len(pairs)} stars, {percent(share)} agree within 5%.",
        "The Gaia FGK benchmark stars, Soubiran et al. 2024",
        True,
        share, 0.85, share >= 0.85,
        "These stars are much like the Sun, or cooler giants. Very hot stars are not in the test.",
    )  # fmt: skip


def brightness(s: Shipped) -> Check:
    pairs = _ratios(s, "lum_lsun", "lum")
    share = _within(pairs, 0.20)
    return Check(
        "brightness",
        "Is the true brightness right?",
        f"Of {len(pairs)} stars, {percent(share)} agree within 20%.",
        "The Gaia FGK benchmark stars, Soubiran et al. 2024",
        True,
        share, 0.88, share >= 0.88,
    )  # fmt: skip


def estimated_widths(s: Shipped) -> Check:
    """The map shows a measured width where there is one, so its estimates cannot be checked on
    those stars from the shipped files. ``calibrate.py`` builds the map without them and looks."""
    found = s.calibration["estimates"]
    share = found["within_20"]
    return Check(
        "estimated_widths",
        "Most widths are estimates. Are the estimates right?",
        f"We estimated {found['stars']} stars whose width has been measured. {percent(share)} "
        "agree within 20%.",
        "Widths measured by joined telescopes, JMDC, Duvert 2016",
        True,
        share, 0.85, share >= 0.85,
    )  # fmt: skip


def margins(s: Shipped) -> Check:
    """Do our stated margins hold the truth as often as they should (about 68 in 100)?

    Brightness only. Nearly all the benchmark's widths are the same direct measurements the map
    shows, so counting them, as this did for a day, made the check agree with itself."""
    pairs = _ratios(s, "lum_lsun", "lum")
    share = float(np.mean([abs(math.log(r)) <= math.log(m) for r, m in pairs]))
    return Check(
        "margins",
        "Are our margins of error honest?",
        f"For true brightness, the truth lies inside the margin for {percent(share)}. "
        "It should be about 68.",
        "The Gaia FGK benchmark stars, Soubiran et al. 2024",
        True,
        share, 0.65, 0.65 <= share <= 0.95,
        "More than 68 means our margins are a little wider than they need to be.",
    )  # fmt: skip


def periods(s: Shipped) -> Check:
    count = Counter()
    for r in read("tess_eclipsing_pairs"):
        ours = s.light.get(r["tic"], {}).get("period_d")
        days = float(r["period_d"])
        if ours and 0.1 <= days <= 13.0:
            count[verdict(ours, days)] += 1
    total = sum(count.values())
    share = count["same"] / total
    return Check(
        "periods",
        "Do we time the pairs that eclipse each other correctly?",
        f"Of {total} pairs, {count['same']} match, {count['half'] + count['double']} are exactly "
        f"half or double, and {count['other']} are wrong.",
        "The TESS eclipsing pair catalogue, Prsa et al. 2022",
        True,
        share, 0.55, share >= 0.55,
        "This is our weakest result. Half happens when the two eclipses look alike.",
        goal=0.90,
    )  # fmt: skip


def far_places(s: Shipped) -> Check:
    """Famous places far away against a distance measured in another way."""
    pc = {m["name"]: m["ly"] / deep.LY_PER_PC for m in s.deep["landmarks"]}
    galaxies = s.deep_names["galaxies"]
    layer = next(x for x in s.deep["layers"] if x["id"] == "galaxies")
    pairs = np.fromfile(s.folder / "deep" / layer["file"], dtype="<u2").reshape(-1, 2)
    off = []
    for r in read("anchors"):
        if r["layer"] == "galaxies":
            ours = deep.decode(pairs[[galaxies.index(r["name"])]])[1][0] / deep.LY_PER_PC
        else:
            ours = pc[r["name"]]
        off.append((abs(ours / float(r["parsecs"]) - 1), r["name"]))
    worst = max(off)
    share = float(np.mean([x <= 0.05 for x, _ in off]))
    return Check(
        "far_places",
        "Are the distances of famous places far away right?",
        f"All {len(off)} agree within {100 * worst[0]:.0f}%. The farthest off is {worst[1]}.",
        "Nine distances, each measured in its own way, by nine teams",
        True,
        share, 1.0, share == 1.0,
        "These are the well-measured galaxies. One ordinary galaxy is off by 15 to 20%.",
    )  # fmt: skip


def surveyed(s: Shipped) -> Check:
    bare = {x["id"]: x["uncovered_deg"] for x in s.deep["layers"] if "uncovered_deg" in x}
    total = sum(len(v) for v in bare.values())
    return Check(
        "surveyed",
        "Is any part of the cosmic web blank because of a gap in our data?",
        "No. Every direction has been looked at." if total == 0 else
        f"Yes, in {total} directions: {bare}",
        "Counting the objects in each direction, from DESI and SDSS together",
        False,
        1.0 if total == 0 and bare else 0.0, 1.0, total == 0 and len(bare) == 3,
        "Until 24 December 2026 two wedges were blank, and we wrongly said nobody had looked.",
    )  # fmt: skip


CHECKS = (
    neighbours, near_distances, names, naked_eye, temperatures, brightness, estimated_widths,
    margins, periods, far_places, surveyed,
)  # fmt: skip


def scorecard(s: Shipped) -> dict:
    made = json.loads((s.folder / "map" / "manifest.json").read_text(encoding="utf-8"))
    return {
        "format": "star-search-scorecard",
        "version": 1,
        "data_built": made["built_at"][:10],
        "checks": [
            {k: round(v, 4) if isinstance(v, float) else v for k, v in asdict(r).items()}
            | {"good": r.good}
            for r in (c(s) for c in CHECKS)
        ],
    }


def as_text(card: dict) -> str:
    return json.dumps(card, indent=1, ensure_ascii=False) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--data", type=Path, default=SHIPPED)
    parser.add_argument("--write", action="store_true", help="save the public scorecard")
    args = parser.parse_args(argv)
    card = scorecard(Shipped(args.data))
    for c in card["checks"]:
        print(f"{'pass' if c['passed'] else 'FAIL'} {c['id']:18} {c['score']:.3f}  {c['answer']}")
        if c["note"]:
            print(f"{'':24}{c['note']}")
    if args.write:
        OUTPUT.write_text(as_text(card), encoding="utf-8")
    return 0 if all(c["passed"] for c in card["checks"]) else 1


if __name__ == "__main__":
    raise SystemExit(main())
