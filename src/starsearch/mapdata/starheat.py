"""How hot, wide and bright our stars are, by what papers measured and not by their colour.

Study tier: SUPPORTING

Usage::

    python -m starsearch.mapdata.starheat --cache DIR

Approach and trade-offs:
    A star's colour gives its heat only up to about 10,000 K. Above that nearly all its light is
    beyond the eye's reach, so a star of 15,000 K and one of 40,000 K look equally blue, and a
    little dust makes both look cooler still. ``build.py`` had only colour for the brightest hot
    stars: it put Naos at 15,500 K, where three papers say about 39,000. So this step goes over the
    packed table once more. Run it last, after ``build.py``.

    Best first: a paper on the star itself (``NAMED``, for stars that beat or are double); the
    middle value of all papers in PASTEL (6,000 of our stars); for hot stars, and for cool ones
    that had only a colour, what papers say about stars of the same type and size class. Left
    out one at a time, stars of type O come within 15% that way and those of type B within 10%,
    against 150% and 77% by colour. For A, F and G colour is as good, so those keep it.

    Papers can be wrong or mean another star. Where two of them are over 20% apart, neither
    counts. Where a paper and our earlier value are, the one nearer to the star's type counts.

    A width that was measured, or worked out from many colours, stays. If the heat moved by more
    than 8%, any other width is worked out anew from brightness and heat. For a hot star the
    dust is taken off first: a star's true colour follows from its heat, and what is redder than
    that is dust. Compared with 32 measured hot stars this comes within 12%, without a lean to
    either side. Light then follows from width and heat, so the three always fit together.

    Running it again gives the same files, since what it wrote counts as unmoved.
"""

from __future__ import annotations

import argparse
import json
import re
from collections import Counter
from pathlib import Path
from typing import NamedTuple

import numpy as np
from scipy.spatial import cKDTree

from starsearch.data import vizier
from starsearch.data.http import fetch
from starsearch.mapdata import spectral_type
from starsearch.mapdata.build import NOTICE, keeper
from starsearch.mapdata.stellar_size import SUN_MBOL, SUN_TEFF_K
from starsearch.mapdata.widths import MEASURED, SUNS_PER_MAS_PC, spread

PAPERS = "Published papers, middle value (PASTEL, Soubiran et al. 2016)"
TYPE = "estimate from spectral type, by published stars of that type (PASTEL)"
FROM_HEAT = "Derived from width and temperature (Stefan-Boltzmann)"
NO_DUST = "Derived (brightness without dust, Mamajek bolometric correction, Stefan-Boltzmann)"
#: How far off each is for two stars in three: papers among themselves, and the two estimates.
PAPERS_FACTOR, TYPE_FACTOR, NO_DUST_FACTOR = 1.03, 1.10, 1.12
#: Two values further apart than this contradict each other.
CLASH = 1.2
#: Heat above which light is mostly out of sight, so that colour tells of dust and not of heat.
HOT_K = 10_000.0
#: Magnitudes of light lost to dust for each magnitude of reddening, as usual in our galaxy.
DUST = 3.1
CLASSES = "OBAFGKM"
PASTEL_URL = "https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=B/pastel"


class Named(NamedTuple):
    """One star's own paper: its heat, and its width in Suns or as an angle on the sky."""

    kelvin: float
    source: str
    suns: float | None = None
    mas: float | None = None


#: By Hipparcos number. Each was read in the paper itself on 27 December 2026.
NAMED = {
    # Mira beats: 3,192 K and 28.9 mas at its brightest, 2,918 K and 34.9 mas later. The middle.
    10826: Named(3055, "Woodruff et al. 2004", mas=31.9),
    21479: Named(2710, "Ohnaka et al. 2019", mas=51.18),
    26221: Named(39000, "Simon-Diaz et al. 2006", suns=9.9),
    # Its own companions share the light, so only the heat is taken.
    26727: Named(29500, "Hummel et al. 2013"),
    # The hot giant beside the Wolf-Rayet star, which gives most of the light we see.
    39953: Named(35000, "North et al. 2007", suns=17.0),
    65474: Named(25300, "Tkachenko et al. 2016", suns=7.47),
    80763: Named(3660, "Ohnaka et al. 2013", mas=37.35),
    86228: Named(6210, "Domiciano de Souza et al. 2018", mas=2.92),
    100044: Named(18700, "de Almeida et al. 2022", suns=75.0),
    113020: Named(3129, "von Braun et al. 2014", suns=0.3761),
    # Another paper has 20,230 K. With 15,000 its brightness asks for 8.0 Suns, and it is 8.2 wide.
    7588: Named(15000, "Levenhagen & Leister 2006"),
}
CHANGED = (
    "teff_k", "teff_source", "teff_is_estimate", "radius_rsun", "radius_factor", "radius_source",
    "lum_lsun", "lum_factor", "lum_source",
)  # fmt: skip


def number(text: str) -> float:
    try:
        return float(text)
    except ValueError:
        return float("nan")


def type_and_size(spect: str) -> tuple[float, int] | None:
    """(type, O0 = 0 to M9 = 69; size class, 0 supergiant to 4 dwarf), or None."""
    m = re.match(
        r"(?:sd|d|g|k)?([OBAFGKM])(\d(?:\.\d)?)?(?:[/-]\w?\d(?:\.\d)?)?\s*:?\s*"
        r"(Iab|Ia|Ib|IV|III|II|I|V)?",
        spect,
    )
    if m is None:
        return None
    sizes = {"Ia": 0, "Iab": 0, "Ib": 0, "I": 0, "II": 1, "III": 2, "IV": 3, "V": 4}
    # why: a type without a size class is most often a dwarf's among hot stars, a giant's below.
    size = sizes[m[3]] if m[3] else 3 if m[1] in "OBAF" else 2
    return CLASSES.index(m[1]) * 10 + float(m[2] or 5), size


class Scale:
    """The heat of a type: the middle of the published stars near it, those alike in size first."""

    def __init__(self, types: list[tuple[float, int]], kelvin: list[float]):
        order = np.argsort(kelvin)
        self.type, self.size = np.array(types, float)[order].T
        self.kelvin = np.array(kelvin)[order]

    def at(self, type_: float, size: int, leave_out: float | None = None) -> float:
        near = np.exp(-0.5 * ((self.type - type_) / 0.7) ** 2)
        near *= np.array([1, 0.2, 0.03, 0.005, 0.001])[np.abs(self.size - size).astype(int)]
        if leave_out is not None:
            near[np.flatnonzero(self.kelvin == leave_out)[:1]] = 0
        total = np.cumsum(near)
        return float(self.kelvin[np.searchsorted(total, total[-1] / 2)])


def published(rows: list[dict[str, str]], ra, dec, mag) -> dict[int, list[float]]:
    """{our row: heats by paper}, for stars at the same spot (20") and as bright."""

    def on_sphere(a, d):
        a, d = np.radians(a), np.radians(d)
        return np.stack([np.cos(d) * np.cos(a), np.cos(d) * np.sin(a), np.sin(d)], axis=1)

    table = np.array([[number(r[k]) for k in ("_RA", "_DE", "Teff", "Vmag")] for r in rows])
    table = table[np.isfinite(table[:, :3]).all(axis=1) & (table[:, 2] > 2000)]
    gap, row = cKDTree(on_sphere(ra, dec)).query(on_sphere(table[:, 0], table[:, 1]))
    same = (np.degrees(gap) * 3600 < 20) & (np.abs(table[:, 3] - mag[row]) < 1.2)
    found: dict[int, list[float]] = {}
    for k in np.flatnonzero(same):
        found.setdefault(int(row[k]), []).append(float(table[k, 2]))
    return found


def middle(heats: list[float]) -> float | None:
    """None where there are only two and they contradict each other."""
    if len(heats) == 2 and max(heats) / min(heats) > CLASH:
        return None
    return float(np.median(heats))


def apart(a: float, b: float) -> float:
    return max(a / b, b / a)


def heat(
    now: float, by_colour: bool, paper: float | None, kind: tuple[float, int] | None, scale: Scale
) -> tuple[float, str] | None:
    """(kelvin, source), or None where the value we have is the best."""
    usual = scale.at(*kind) if kind else None
    known = np.isfinite(now)
    if paper is not None:
        doubtful = known and not by_colour and usual is not None and apart(paper, now) > CLASH
        if not (doubtful and apart(now, usual) < apart(paper, usual)):
            return paper, PAPERS
        return None
    if usual is None:
        return None
    letter = CLASSES[int(kind[0] // 10)]
    if not known or (by_colour and letter in "OBKM"):
        return usual, TYPE
    if letter in "OB" and apart(now, usual) > CLASH:
        return usual, TYPE
    return None


def without_dust(mag, blue_less_visual, dist_pc, kelvin, dwarfs) -> tuple[float, float]:
    """(width, light) in Suns from brightness, distance and heat, the dust before a hot star off."""
    at = np.log(kelvin)
    heats = np.log(dwarfs[:, 0])
    dust = 0.0
    if kelvin > HOT_K and np.isfinite(blue_less_visual):
        dust = DUST * max(0.0, blue_less_visual - np.interp(at, heats, dwarfs[:, 2]))
    absolute = mag - dust - 5 * np.log10(dist_pc / 10) + np.interp(at, heats, dwarfs[:, 1])
    light = 10 ** (0.4 * (SUN_MBOL - absolute))
    return float(np.sqrt(light) * (SUN_TEFF_K / kelvin) ** 2), float(light)


def dwarf_colours(text: str) -> np.ndarray:
    """Mamajek's table: heat, bolometric correction and true B-V, cool to hot."""
    rows = []
    for line in text.splitlines():
        p = line.split()
        if len(p) >= 12 and re.fullmatch(r"[OBAFGKM]\d+(?:\.\d+)?V", p[0]):
            rows.append([number(p[1]), number(p[3]), number(p[8])])
    table = np.array(sorted(r for r in rows if np.isfinite(r).all()))
    if len(table) < 40:
        raise ValueError("the dwarf table did not parse")
    return table


def ask_papers() -> list[dict[str, str]]:
    def get(url: str) -> bytes:
        return fetch(url, timeout=300, retries=2, max_bytes=50_000_000)[1]

    rows = vizier.query(
        {"-source": "B/pastel/pastel", "-out": "ID,Vmag,Teff,bibcode,_RA,_DE",
         "-out.max": "unlimited"}, get,
    )[0]  # fmt: skip
    if len(rows) < 80_000:
        raise ValueError(f"PASTEL gave {len(rows)} rows, not over 80,000")
    return rows


class Table:
    """The packed star table, whose columns can be read, changed and written back."""

    def __init__(self, folder: Path):
        self.folder = folder
        self.index = json.loads((folder / "columns.json").read_text("utf-8"))
        self.entries = {c["name"]: c for c in self.index["columns"]}
        self.text = json.loads((folder / "text.json").read_text("utf-8"))
        self.columns: dict[str, np.ndarray] = {}

    def __getitem__(self, name: str) -> np.ndarray:
        if name not in self.columns:
            entry = self.entries[name]
            raw = np.fromfile(self.folder / entry["file"], entry["dtype"])
            if "categories" in entry:
                raw = np.array([*entry["categories"], *[""] * 256], object)[raw]
            self.columns[name] = raw
        return self.columns[name]

    def write(self, names: tuple[str, ...]) -> None:
        for name in names:
            entry, values = self.entries[name], self[name]
            if "categories" in entry:
                labels = sorted(set(values) - {""})
                code = {label: k for k, label in enumerate(labels)} | {"": 255}
                values = np.array([code[v] for v in values], "u1")
                entry["categories"] = labels
            values.tofile(self.folder / entry["file"])
        text = json.dumps(self.index, indent=1) + "\n"
        (self.folder / "columns.json").write_text(text, encoding="utf-8")


def improve(t: Table, papers: list[dict[str, str]], dwarfs: np.ndarray) -> Counter:
    found = published(papers, t["ra_deg"].astype(float), t["dec_deg"].astype(float), t["mag"])
    heats = {row: m for row, all_ in found.items() if (m := middle(all_)) is not None}
    kinds = [type_and_size(s) for s in t.text["spect"]]
    known = [row for row in heats if kinds[row]]
    scale = Scale([kinds[row] for row in known], [heats[row] for row in known])
    hips = {int(h): row for row, h in enumerate(t["hip"]) if h}
    named = {hips[h]: star for h, star in NAMED.items() if h in hips}
    done: Counter = Counter()
    for row, kind in enumerate(kinds):
        now, source = float(t["teff_k"][row]), t["teff_source"][row]
        star = named.get(row)
        if star:
            best = (star.kelvin, star.source)
        else:
            by_colour = bool(re.match("derived|estimate", source)) and source != TYPE
            best = heat(now, by_colour, heats.get(row), kind, scale)
        if best is None:
            continue
        kelvin, t["teff_source"][row] = best
        t["teff_k"][row] = kelvin
        t["teff_is_estimate"][row] = best[1] == TYPE
        done[best[1] if best[1] in (PAPERS, TYPE) else "a paper of its own"] += 1
        size(t, row, kelvin, apart(now, kelvin) if np.isfinite(now) else np.inf, star, dwarfs)
    return done


def size(t: Table, row: int, kelvin: float, moved: float, star: Named | None, dwarfs) -> None:
    """Width and light to go with a new heat."""
    far = t["dist_pc"][row]
    if t["dist_class"][row] == "unknown" or not far > 0:
        return
    off = 1 + 1 / float(t["plx_over_err"][row])
    width, factor = float(t["radius_rsun"][row]), float(t["radius_factor"][row])
    source = t["radius_source"][row]
    if star and (star.suns or star.mas):
        width = star.suns or star.mas * float(far) * SUNS_PER_MAS_PC
        factor, source = spread(1.1, off), star.source
    elif not width > 0 or (moved > 1.08 and source != MEASURED and "JSDC" not in source):
        colour = float(t["colour_index"][row]) * (
            0.850 if t["colour_system"][row] == "BT-VT" else 1
        )
        width, _ = without_dust(float(t["mag"][row]), colour, float(far), kelvin, dwarfs)
        factor, source = spread(NO_DUST_FACTOR, off), NO_DUST
    elif moved < 1.03:
        return
    t["radius_rsun"][row], t["radius_factor"][row], t["radius_source"][row] = width, factor, source
    sure = TYPE_FACTOR if t["teff_is_estimate"][row] else PAPERS_FACTOR
    t["lum_lsun"][row] = width**2 * (kelvin / SUN_TEFF_K) ** 4
    t["lum_factor"][row] = spread(factor**2, sure**4)
    t["lum_source"][row] = FROM_HEAT


def tell(folder: Path, t: Table, rows: int) -> None:
    """Says in the two manifests and licence files what the table holds now."""
    for place in (folder, folder / "stars"):
        manifest = json.loads((place / "manifest.json").read_text("utf-8"))
        counts = manifest["counts"]
        for name in ("teff_source", "radius_source"):
            counts[name] = dict(sorted(Counter(t[name].tolist()).items()))
        counts["teff_estimates"] = int(t["teff_is_estimate"].sum())
        counts["with_radius"] = int((t["radius_rsun"] > 0).sum())
        counts["with_luminosity"] = int((t["lum_lsun"] > 0).sum())
        source = {"name": "PASTEL (B/pastel/pastel)", "url": PASTEL_URL, "rows": rows}
        others = [s for s in manifest["sources"] if s["name"] != source["name"]]
        manifest["sources"] = [*others, source]
        text = json.dumps(manifest, indent=2) + "\n"
        (place / "manifest.json").write_text(text, encoding="utf-8")
        (place / "NOTICE.txt").write_text(NOTICE, encoding="utf-8")


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--data", type=Path, default=Path("web/public/data"))
    p.add_argument("--cache", type=Path)
    a = p.parse_args(argv)
    keep = keeper(a.cache)
    papers = keep("pastel", ask_papers)
    dwarfs = keep("dwarfs", lambda: fetch(spectral_type.TABLE_URL)[1].decode("utf-8", "replace"))
    table = Table(a.data / "map" / "stars")
    done = improve(table, papers, dwarf_colours(dwarfs))
    table.write(CHANGED)
    tell(a.data / "map", table, len(papers))
    print(f"heat of {done.total()} stars of {table.index['rows']}: {dict(done)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
