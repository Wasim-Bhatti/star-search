"""Which Gaia star stands at a place on the sky.

Study tier: PLUMBING

Hands VizieR a list of places and reads its copy of Gaia's third release within a few seconds of
arc of each. That takes about two seconds a place, so three lists are asked at once and every
answer is kept as it comes. The places are for the year 2000, and VizieR moves its stars back to
that year, so a host stands within a second of its place. The brightest star that close is the
one meant; only if there is none do we take the brightest a little farther out.
"""

from __future__ import annotations

from collections.abc import Callable, Sequence
from concurrent.futures import ThreadPoolExecutor

from starsearch.data.http import fetch
from starsearch.data.vizier import MIRRORS

TOGETHER = 20
AT_ONCE = 3
CLOSE = 2.5
WIDE = 8.0
COLUMNS = ("Source", "GLON", "GLAT", "Plx", "e_Plx", "Gmag", "BP-RP", "RUWE")


def _post(body: bytes) -> bytes:
    # why the last mirror: on 26 December 2026 the first cut long lists short.
    return fetch(f"{MIRRORS[-1]}/viz-bin/asu-tsv", body, "POST", timeout=300, retries=4)[1]


def question(places: Sequence[tuple[float, float]]) -> bytes:
    """VizieR's own form for a list: one setting to a line, the places between two marks."""
    for ra, dec in places:
        if not (0 <= ra < 360 and -90 <= dec <= 90):
            raise ValueError("a place must be a right ascension and a declination in degrees")
    lines = [
        "-source=I/355/gaiadr3", "-out=_1 _r " + " ".join(COLUMNS), f"-c.rs={WIDE}",
        "-out.max=99999", "-c=<<====places",
        *(f"{ra:.5f} {dec:+.5f}" for ra, dec in places), "====places", "",
    ]  # fmt: skip
    return "\n".join(lines).encode()


def read(text: str) -> dict[tuple[float, float], list[dict[str, float]]]:
    """All stars near each place. The answer names the place in its first column."""
    near: dict[tuple[float, float], list[dict[str, float]]] = {}
    names: list[str] = []
    for line in text.splitlines():
        cells = [c.strip() for c in line.split("\t")]
        if cells[0] == "_1":
            names = cells
        elif names and len(cells) == len(names) and cells[0][:1].isdigit():
            row = dict(zip(names, cells, strict=True))
            ra, dec = row.pop("_1").split()
            star = {k: float(v) if v else float("nan") for k, v in row.items()}
            star["Source"] = int(row["Source"])
            near.setdefault((float(ra), float(dec)), []).append(star)
    return near


def chosen(stars: list[dict[str, float]]) -> dict[str, float] | None:
    known = [s for s in stars if s["Gmag"] == s["Gmag"]]
    close = [s for s in known if s["_r"] < CLOSE]
    return min(close or known, key=lambda s: s["Gmag"], default=None)


def stars_at(
    places: Sequence[tuple[float, float]],
    keep: Callable = lambda _name, ask, _about: ask(),
    post: Callable[[bytes], bytes] = _post,
) -> list[dict[str, float] | None]:
    """For each place, Gaia's row of the star meant, or None."""

    def some(start: int) -> list[dict[str, float] | None]:
        part = list(places[start : start + TOGETHER])

        def ask() -> list[dict[str, float] | None]:
            near = read(post(question(part)).decode("utf-8", errors="replace"))
            if not near:
                raise RuntimeError("VizieR answered without a single star")
            return [chosen(near.get((round(ra, 5), round(dec, 5)), [])) for ra, dec in part]

        return keep(f"host_stars_{start:05}", ask, part)

    with ThreadPoolExecutor(AT_ONCE) as pool:
        return [s for part in pool.map(some, range(0, len(places), TOGETHER)) for s in part]
