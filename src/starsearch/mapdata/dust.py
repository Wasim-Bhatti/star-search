"""The dust between the stars near us, as a block of numbers the 3D view can walk through.

Study tier: SUPPORTING

Approach and trade-offs:
    Vergely, Lallement and Cox (2022, A&A 664, A174) measured how much redder 40 million stars look
    than they should, and worked out from that where the dust is: extinction in magnitudes per
    parsec on a grid of 5 parsecs, 6,000 by 6,000 by 800 parsecs round the Sun. Their map cannot
    tell apart what is closer together than about 25 parsecs (10 near the Sun), so every fourth
    step, 20 parsecs, loses little and makes the file 64 times smaller.

    Most of that space holds almost nothing and a few clouds a hundred times more. One byte for each
    number would drown the thin part if it held the density itself, so it holds the square root.
    The error is then under half a step of the root everywhere: 2% of the usual density in the
    plane, and at most 0.4% for a thick cloud.

    VizieR serves the grid as a table of 232 million rows. It is asked for one plane of equal height
    at a time, only the rows we keep. Each answer is counted: a plane with a row missing is refused.

Command line::

    python -m starsearch.mapdata.dust --out web/public/data/space/dust.bin --cache DIR
"""

from __future__ import annotations

import argparse
import gzip
import math
import urllib.parse
from pathlib import Path

import numpy as np

from starsearch.data.http import fetch
from starsearch.data.vizier import MIRRORS

TABLE = "J/A+A/664/A174/cube_ext"
CREDIT = (
    "Dust between the stars: Vergely, Lallement & Cox 2022, A&A 664, A174 (VizieR J/A+A/664/A174)."
)
STEP_PC = 20
WIDE = range(-3000, 3001, STEP_PC)
TALL = range(-400, 401, STEP_PC)
#: What the largest byte stands for, in magnitudes per parsec. Denser places are cut to it.
MOST = 0.032


def ask(height: int) -> bytes:
    """One plane of the grid, as the text VizieR answers with."""
    steps = ",".join(map(str, WIDE))
    wanted = {"-source": TABLE, "-out": "X,Y,Exti", "-out.max": "100000"}
    body = urllib.parse.urlencode({**wanted, "X": steps, "Y": steps, "Z": str(height)}).encode()
    # why not vizier.query: the list of steps is too long for an address, so it is sent as a form
    return fetch(f"{MIRRORS[1]}/viz-bin/asu-tsv", body, "POST", timeout=400, retries=3)[1]


def plane(text: str) -> np.ndarray:
    """Magnitudes per parsec for one height, a row for each y. Refuses an answer with gaps."""
    n = len(WIDE)
    out = np.full((n, n), np.nan)
    for line in text.splitlines():
        cells = line.split("\t")
        try:
            x, y, value = (int(c) for c in cells)
        except ValueError:
            continue  # the header, and the lines of dashes under it
        out[(y - WIDE.start) // STEP_PC, (x - WIDE.start) // STEP_PC] = value * 1e-9
    if np.isnan(out).any():
        raise ValueError(f"{int(np.isnan(out).sum())} of {n * n} places have no number")
    return out


def encode(density: np.ndarray) -> np.ndarray:
    return np.round(np.sqrt(np.clip(density / MOST, 0, 1)) * 255).astype(np.uint8)


def decode(packed: np.ndarray) -> np.ndarray:
    return (packed / 255.0) ** 2 * MOST


def magnitudes(
    packed: np.ndarray, l_deg: float, b_deg: float, pc: float, steps: int = 400
) -> float:
    """How much dimmer dust makes a star at this place, as seen from the Sun. Used by the tests."""
    lon, lat = math.radians(l_deg), math.radians(b_deg)
    way = np.array([math.cos(lat) * math.cos(lon), math.cos(lat) * math.sin(lon), math.sin(lat)])
    far = (np.arange(steps) + 0.5) / steps * pc
    cells = np.round((far[:, None] * way + [3000, 3000, 400]) / STEP_PC).astype(int)
    size = np.array(packed.shape)[::-1]
    inside = ((cells >= 0) & (cells < size)).all(axis=1)
    x, y, z = cells[inside].T
    return float(decode(packed[z, y, x]).sum() * pc / steps)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--cache", type=Path, required=True)
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    planes = []
    for z in TALL:
        kept = args.cache / f"z{z}.tsv"
        body = kept.read_bytes() if kept.exists() else ask(z)
        planes.append(plane(body.decode("utf-8", errors="replace")))
        kept.write_bytes(body)  # after the check, so that a bad answer is asked for again
    block = np.stack(planes)
    print(f"densest {block.max():.4f} mag/pc; {(block > MOST).sum()} places are cut to {MOST}")
    # why mtime=0: the same numbers must give the same file
    args.out.write_bytes(gzip.compress(encode(block).tobytes(), 9, mtime=0))
    print(f"{args.out}: {args.out.stat().st_size:,} bytes, {block.shape}")


if __name__ == "__main__":
    main()
