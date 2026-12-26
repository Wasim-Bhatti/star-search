"""Stars of four other galaxies, from the member lists of Gaia's fourth release.

Study tier: PLUMBING

ESA's archive has a list of stars for the Magellanic Clouds and one for Andromeda and Triangulum,
each star with the probability that it belongs there (Gaia Collaboration, Jimenez-Arranz and
others 2026). Two traps: a missing probability counts as larger than every number, so each
question names an upper bound too; and brightness and place are in another table, to be joined.

Questions go in one at a time and each finished answer is kept. The archive stops a question after
a minute, and one about a whole Cloud takes longer. Gaia's star numbers begin with the patch of
sky, so we ask patch by patch, which it answers in about 20 seconds.
"""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path

import numpy as np

from starsearch.data.gaiajobs import ask
from starsearch.data.gaiastars import read

#: A star's number divided by this is its patch of sky (HEALPix, 3,072 to the sky).
PATCH = 2**51


def quarters(*eighths: tuple[int, int]) -> tuple[tuple[int, int], ...]:
    return tuple((4 * first, 4 * last + 3) for first, last in eighths)


#: Each galaxy: the table, the column with its probability, the faintest G, and the patches from
#: first to last. The ranges take in every member; the crowded middle of the Large Cloud is cut up.
LISTS = {
    "m31": ("m31_m33_members", "probability_m31", 22.0, ((0, 3071),)),
    "m33": ("m31_m33_members", "probability_m33", 22.0, ((0, 3071),)),
    "lmc": ("lmc_smc_members", "probability_lmc", 17.0,
            (*quarters((512, 515)), *((n, n) for n in range(4 * 516, 4 * 518)),
             *quarters((518, 531), (576, 587), (608, 611)))),
    "smc": ("lmc_smc_members", "probability_smc", 17.0,
            quarters((512, 515), (520, 520), (521, 523), (544, 544), (705, 709))),
}  # fmt: skip
#: The makers' own cut. why not a half: the program that gave the chances goes by place and motion
#: too, so a half cuts whole sides off a galaxy that turns. They warn of it in their section 2.2.
LEAST_PROBABLE = 0.01


def adql(galaxy: str, first: int, last: int) -> str:
    table, likely, faintest, _ = LISTS[galaxy]
    low, high = first * PATCH, (last + 1) * PATCH - 1
    return (
        f"SELECT m.source_id, m.{likely} AS likely, m.x_prime, m.y_prime, g.l, g.b, "
        "g.parallax, g.parallax_error, g.phot_g_mean_mag, g.bp_rp, g.ruwe "
        f"FROM gaiadr4.{table} AS m JOIN gaiadr4.gaia_source AS g ON g.source_id = m.source_id "
        f"WHERE m.{likely} > {LEAST_PROBABLE} AND m.{likely} <= 1 "
        f"AND g.phot_g_mean_mag < {faintest} "
        f"AND m.source_id BETWEEN {low} AND {high} AND g.source_id BETWEEN {low} AND {high}"
    )


def members(galaxy: str, folder: Path, asking: Callable[[str], bytes] = ask) -> np.ndarray:
    folder.mkdir(parents=True, exist_ok=True)
    parts = []
    for first, last in LISTS[galaxy][3]:
        file = folder / f"{galaxy}_{first}_{last}.csv"
        if not file.exists():
            text = asking(adql(galaxy, first, last))
            if not text.startswith(b"source_id,"):
                raise OSError(f"not a table: {text[:200]!r}")
            file.write_bytes(text)
        parts.append(read(file.read_bytes()))
    return np.concatenate(parts)


#: A Cloud's Cepheids are in the patches of both lists; which Cloud, their place says.
CEPHEIDS = (
    "SELECT c.source_id, g.l, g.b, g.parallax, g.parallax_error, g.phot_g_mean_mag, g.bp_rp, "
    "g.ruwe, c.mode_best_classification, c.pf, c.p1_o, c.int_average_g, c.int_average_bp, "
    "c.int_average_rp FROM gaiadr4.vari_cepheid AS c "
    "JOIN gaiadr4.gaia_source AS g ON g.source_id = c.source_id "
    "WHERE c.type_best_classification = 'DCEP' "
    f"AND c.source_id BETWEEN {4 * 512 * PATCH} AND {4 * 710 * PATCH - 1}"
)


def cepheids(folder: Path, asking: Callable[[str], bytes] = ask) -> np.ndarray:
    folder.mkdir(parents=True, exist_ok=True)
    file = folder / "cepheids.csv"
    if not file.exists():
        file.write_bytes(asking(CEPHEIDS))
    return read(file.read_bytes())


def by_number(numbers: list[int], folder: Path, asking: Callable[[str], bytes] = ask) -> np.ndarray:
    """Gaia's measurements of a few stars, asked for by their numbers."""
    file = folder / "named.csv"
    if not file.exists():
        file.write_bytes(asking(
            "SELECT source_id, l, b, phot_g_mean_mag, bp_rp FROM gaiadr4.gaia_source "
            f"WHERE source_id IN ({', '.join(str(int(n)) for n in numbers)})"
        ))  # fmt: skip
    rows = read(file.read_bytes())
    if set(rows["source_id"].tolist()) != set(numbers):
        raise ValueError(f"other stars than those asked for: take {file} away and ask again")
    return rows
