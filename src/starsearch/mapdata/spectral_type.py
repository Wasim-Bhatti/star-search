"""An estimated temperature from a star's spectral type, for stars with no measured one.

Study tier: SUPPORTING

Approach and trade-offs:
    Some stars, Sirius first among them, have no temperature in Gaia, the TIC or a
    usable colour index. Every one has a spectral type such as "A0m..." or "K1.5III".
    We read the letter and number (A0, K1.5) and look the temperature up in Mamajek's
    mean dwarf sequence (version 2022.04.16, based on Pecaut and Mamajek 2013, ApJS 208,
    9), interpolating between listed subtypes. It is an **estimate**: the sequence is for
    main-sequence dwarfs, so for giants and supergiants (luminosity classes I to III) it
    can be off by a few hundred kelvin, and peculiar types ("m", "p") are read by their
    letter and number only. Every value from here is marked as an estimate wherever it
    is shown. Types we cannot read give no temperature rather than a guess.
"""

from __future__ import annotations

import re

TABLE_URL = "https://www.pas.rochester.edu/~emamajek/EEM_dwarf_UBVIJHK_colors_Teff.txt"
SOURCE = "estimate from spectral type (Mamajek dwarf sequence 2022.04.16; Pecaut & Mamajek 2013)"
_CLASSES = "OBAFGKM"
_SPT = re.compile(r"^\s*([OBAFGKM])\s*(\d+(?:\.\d+)?)?")


def _numeric(letter: str, number: float) -> float:
    """Spectral type as one number: O0 = 0, B0 = 10, ..., M0 = 60."""
    return _CLASSES.index(letter) * 10 + number


def parse_table(text: str) -> list[tuple[float, float]]:
    """(numeric type, temperature in K) for every dwarf row O to M, in order."""
    rows = []
    for line in text.splitlines():
        if line.startswith("#"):
            continue
        parts = line.split()
        if len(parts) < 2:
            continue
        m = re.fullmatch(r"([OBAFGKM])(\d+(?:\.\d+)?)V", parts[0])
        if not m or not parts[1].replace(".", "", 1).isdigit():
            continue
        rows.append((_numeric(m.group(1), float(m.group(2))), float(parts[1])))
    rows = sorted(set(rows))
    if len(rows) < 10:
        raise ValueError("the spectral type table did not parse")
    return rows


def parse_spectral_type(spect: str) -> float | None:
    """Numeric type for strings like 'A0m...', 'K1.5III', 'G8 IV'; None if unreadable.

    A type with no number (for example 'K') is read as the middle of its class (5).
    Gliese-style prefixes are read as dwarfs: 'dM3' as M3, 'sdK7' as K7, and a lower-case
    class letter ('m', 'k-') as the capital one. White dwarfs ('DA2') and anything else
    give None.
    """
    text = (spect or "").strip()
    if text.startswith("sd"):
        text = text[2:]
    elif text[:1] == "d" and text[1:2].upper() in _CLASSES and text[1:2]:
        text = text[1:]
    if text[:1] in _CLASSES.lower():
        text = text[:1].upper() + text[1:]
    m = _SPT.match(text)
    if not m:
        return None
    number = float(m.group(2)) if m.group(2) else 5.0
    if number >= 10:
        return None
    return _numeric(m.group(1), number)


def teff_estimate(spect: str, table: list[tuple[float, float]]) -> float | None:
    """Temperature in K interpolated in the table, or None outside it or if unreadable."""
    x = parse_spectral_type(spect)
    if x is None or not table or x < table[0][0] or x > table[-1][0]:
        return None
    for (x0, t0), (x1, t1) in zip(table, table[1:], strict=False):
        if x0 <= x <= x1:
            return t0 if x1 == x0 else t0 + (t1 - t0) * (x - x0) / (x1 - x0)
    return table[-1][1]
