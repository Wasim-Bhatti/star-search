"""Fetch the bright stars of a Gaia release, slice by slice in brightness.

Study tier: PLUMBING

ESA's archive stops a stranger's question after 60 seconds. So the stars are asked for in
narrow slices of brightness; a slice that runs out of time is cut in two and asked for again.
Each finished slice is kept in a folder, so that a broken-off download goes on where it was.
One question at a time: with three at once the archive finished none (seen 2026-12-26).
"""

from __future__ import annotations

import io
from collections.abc import Callable
from pathlib import Path

import numpy as np

from starsearch.data.gaiajobs import ask

COLUMNS = {
    "gaiadr3": "source_id, l, b, parallax, parallax_error, phot_g_mean_mag, bp_rp, ruwe, "
    "nu_eff_used_in_astrometry, pseudocolour, ecl_lat, astrometric_params_solved, "
    "non_single_star",
    "gaiadr4": "source_id, l, b, parallax, parallax_error, phot_g_mean_mag, bp_rp, ruwe, "
    "tentative_parallax_bias, unreliable_astrometry",
}
#: Narrower than this, a slice that fails is not too long: something else is wrong.
NARROWEST = 0.002
#: Bluer than this (BP - RP), a star's heat comes from the method for hot stars.
BLUE = 0.05


def adql(release: str, low: float, high: float, extra: str = "") -> str:
    """The question for one slice. ``extra`` is a condition of our own, never outside text."""
    return (
        f"SELECT {COLUMNS[release]} FROM {release}.gaia_source "
        f"WHERE phot_g_mean_mag >= {low:.4f} AND phot_g_mean_mag < {high:.4f} "
        f"AND parallax > 5 * parallax_error{extra}"
    )


def read(text: bytes) -> np.ndarray:
    """One slice as a table with named columns. Empty fields become NaN, or 0 for numbers."""
    return np.genfromtxt(
        io.BytesIO(text), delimiter=",", names=True, dtype=None, encoding="ascii", ndmin=1
    )


def slices(
    release: str,
    edges: list[float],
    folder: Path,
    *,
    extra: str = "",
    tag: str = "",
    asking: Callable[[str], bytes] = ask,
) -> list[Path]:
    """Every slice between the edges, as CSV files in ``folder``."""
    folder.mkdir(parents=True, exist_ok=True)
    todo = list(zip(edges[:-1], edges[1:], strict=True))[::-1]
    done: list[Path] = []
    while todo:
        low, high = todo.pop()
        file = folder / f"{release}{tag}_{low:07.4f}_{high:07.4f}.csv"
        if not file.exists():
            middle = round((low + high) / 2, 4)
            halves = [(low, middle), (middle, high)]
            if (folder / f"{release}{tag}_{low:07.4f}_{middle:07.4f}.csv").exists():
                todo += halves[::-1]  # it was cut in two last time
                continue
            try:
                text = asking(adql(release, low, high, extra))
            except RuntimeError:
                if high - low < NARROWEST:
                    raise
                todo += halves[::-1]
                continue
            file.write_bytes(text)
            rows = text.count(b"\n") - 1
            print(f"  {file.name}: {rows:,} stars", flush=True)
        done.append(file)
    return done


def usual_heat(keep: Callable, asking: Callable[[str], bytes] = ask) -> tuple[np.ndarray, ...]:
    """Colour and temperature of some 100,000 stars close by, where dust hardly reddens.

    The temperatures are Gaia's own (third release), read from each star's spectrum: by its
    general method (GSP-Phot), and by the one made for hot stars (ESP-HS) at the blue end,
    where hot stars are too rare near us for the first sample. ``random_index`` puts the
    catalogue in random order, so a range of it is a fair sample."""
    most = (
        "SELECT bp_rp, teff_gspphot AS kelvin FROM gaiadr3.gaia_source "
        "WHERE random_index < 200000000 AND parallax > 5 AND parallax > 50 * parallax_error "
        "AND teff_gspphot IS NOT NULL AND phot_g_mean_mag < 17"
    )
    hot = (
        "SELECT g.bp_rp, a.teff_esphs AS kelvin FROM gaiadr3.gaia_source AS g "
        "JOIN gaiadr3.astrophysical_parameters AS a ON a.source_id = g.source_id "
        f"WHERE g.phot_g_mean_mag < 9.5 AND g.bp_rp < {BLUE} "
        "AND g.parallax > 20 * g.parallax_error AND a.teff_esphs IS NOT NULL"
    )
    a = read(keep("usual_heat", lambda: asking(most), most))
    b = read(keep("usual_heat_hot", lambda: asking(hot), hot))
    a = a[a["bp_rp"] >= BLUE]
    return tuple(np.concatenate([a[k], b[k]]).astype(float) for k in ("bp_rp", "kelvin"))
