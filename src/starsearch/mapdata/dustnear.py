"""The dust near us in finer steps: 5 parsecs instead of 20, out to 1,240 parsecs.

Study tier: SUPPORTING

Approach and trade-offs:
    Edenhofer and others (2024, A&A 685, A82) worked out where the dust is from the light of 54
    million stars. Their map is a set of 516 shells round the Sun, each cut into 786,432 patches
    of sky, so it is finest near us: 1 parsec at a distance of 250, and 5 at its edge. We need a
    block of even steps, which a picture can be drawn from. Every number of ours is the average
    of 27 places in its cube of 5 parsecs, so a thin cloud is made paler and never lost.

    The block is cut into bricks of 32 numbers a side, because most of it is nearly empty: a
    brick with next to nothing in it is not sent, and light passes through it without a look-up.
    Neighbours share one layer, so that a brick can be drawn without asking the next one.

    The map says nothing within 69 parsecs of the Sun, and ends at 1,250. At both rims, and at the
    top and bottom of our block, it goes over into the coarser map (``dust.py``), so that neither
    a hole nor a wall shows where one ends and the other begins.

Command line::

    python -m starsearch.mapdata.dustnear --space web/public/data/space --cache DIR
"""

from __future__ import annotations

import argparse
import gzip
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from scipy.ndimage import map_coordinates

from starsearch.mapdata import dust

SOURCE = "https://zenodo.org/api/records/10658339/files/mean_and_std_healpix.fits/content"
FILE_BYTES = 3_252_715_200
CREDIT = "Dust near us: Edenhofer and others 2024, A&A 685, A82 (Zenodo 10658339), CC BY 4.0."
#: From their unit (Zhang, Green and Rix 2023) to magnitudes of green light, by section 7 of
#: their paper.
TO_GREEN = 2.8
STEP_PC = 5
#: Numbers along a side of a brick; it shares its last layer with the next one.
SIDE = 32
BRICKS = (16, 16, 5)  # x, y, z
#: Bricks along a side of one file.
TOGETHER = 4
HALF_PC = tuple(n * (SIDE - 1) * STEP_PC / 2 for n in BRICKS)
#: Where the map begins and is wholly trusted, and where it goes over into the coarse one again.
INNER, OUTER = (69.0, 90.0), (1110.0, 1235.0)
#: How far from the top and bottom of the block it goes over, in parsecs.
LID = 40.0
#: A brick whose densest number is below this many magnitudes per parsec is not sent.
NOTHING = 2e-4
#: What the largest byte stands for. The 60 or so denser places of 38 million are cut to it: with
#: their densest one as the top, thin dust would get fewer steps.
MOST = 0.1


def axis(k: int) -> np.ndarray:
    """The places of the numbers along x, y or z, in parsecs from the Sun."""
    return np.arange(BRICKS[k] * (SIDE - 1) + 1) * STEP_PC - HALF_PC[k]


def smooth(low: float, high: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def trusted(x: np.ndarray, y: np.ndarray, z: np.ndarray) -> np.ndarray:
    """How much the fine map counts at a place, 0 to 1. The rest is the coarse one."""
    r = np.sqrt(x**2 + y**2 + z**2)
    lid = 1 - smooth(HALF_PC[2] - LID, HALF_PC[2], np.abs(z))
    return smooth(*INNER, r) * (1 - smooth(*OUTER, r)) * lid


class Shells:
    """Their map: ``density[shell, patch]`` in their unit, and where the shells begin and end."""

    def __init__(self, density: np.ndarray, edges: np.ndarray, order: str):
        from astropy_healpix import HEALPix

        self.density, self.edges = density, edges
        self.sky = HEALPix(nside=int(np.sqrt(density.shape[1] / 12)), order=order)
        if len(edges) != len(density) + 1 or (np.diff(edges) <= 0).any():
            raise ValueError("the shells do not fit the map")

    def at(self, x: np.ndarray, y: np.ndarray, z: np.ndarray) -> np.ndarray:
        """Magnitudes per parsec. 0 outside the shells."""
        from astropy import units

        r = np.sqrt(x**2 + y**2 + z**2)
        shell = np.searchsorted(self.edges, r, side="right") - 1
        inside = (shell >= 0) & (shell < len(self.density))
        out = np.zeros(r.shape, np.float32)
        lon = np.arctan2(y[inside], x[inside]) * units.rad
        lat = np.arcsin(z[inside] / r[inside]) * units.rad
        patch = self.sky.lonlat_to_healpix(lon, lat)
        out[inside] = self.density[shell[inside], patch] * TO_GREEN
        return out


def read(file: Path) -> Shells:
    from astropy.io import fits

    if file.stat().st_size != FILE_BYTES:
        raise ValueError(f"{file} is not whole: {file.stat().st_size:,} bytes of {FILE_BYTES:,}")
    hdus = fits.open(file, memmap=True)
    edges = next(
        h.data["radial pixel boundaries"]
        for h in hdus
        if getattr(h, "columns", None) and h.columns.names == ["radial pixel boundaries"]
    )
    mean = next(h for h in hdus if h.name.lower() == "mean")
    order = "nested" if mean.header["ORDERING"].lower().startswith("nest") else "ring"
    return Shells(np.asarray(mean.data, np.float32), np.asarray(edges, float), order)


def coarse(packed: np.ndarray, x: np.ndarray, y: np.ndarray, z: np.ndarray) -> np.ndarray:
    """The wide map between its numbers, worked out as the page does it."""
    halves = (400, 3000, 3000)
    i = [(v + h) / dust.STEP_PC for v, h in zip((z, y, x), halves, strict=True)]
    return dust.decode(map_coordinates(packed.astype(np.float32), i, order=1, mode="nearest"))


def layer(shells: Shells, wide: np.ndarray, height: float) -> np.ndarray:
    """One flat sheet of the block, a row for each y."""
    y, x = np.meshgrid(axis(1), axis(0), indexing="ij")
    z = np.full_like(x, height)
    share = trusted(x, y, z)
    use = share > 0
    fine = np.zeros(int(use.sum()))
    third = STEP_PC / 3
    for dz in (-third, 0, third):
        for dy in (-third, 0, third):
            for dx in (-third, 0, third):
                fine += shells.at(x[use] + dx, y[use] + dy, z[use] + dz) / 27
    out = coarse(wide, x, y, z) * (1 - share)
    out[use] += fine * share[use]
    return out.astype(np.float32)


def bricks(packed: np.ndarray, least: int) -> list[tuple[tuple[int, int, int], np.ndarray]]:
    """The block of bytes (z, y, x) in bricks that hold something, each with its place (x, y, z)."""
    out = []
    n = SIDE - 1
    for z in range(BRICKS[2]):
        for y in range(BRICKS[1]):
            for x in range(BRICKS[0]):
                part = packed[tuple(slice(k * n, k * n + SIDE) for k in (z, y, x))]
                if part.max() >= least:
                    out.append(((x, y, z), part))
    return out


def write(block: np.ndarray, out: Path) -> dict:
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.bin"):
        old.unlink()
    packed = np.round(np.sqrt(np.clip(block / MOST, 0, 1)) * 255).astype(np.uint8)
    across = BRICKS[0] // TOGETHER
    files: list[list[bytes]] = [[] for _ in range(across * (BRICKS[1] // TOGETHER))]
    rows = []
    for (x, y, z), part in bricks(packed, int(np.sqrt(NOTHING / MOST) * 255)):
        file = y // TOGETHER * across + x // TOGETHER
        rows.append([x, y, z, file, len(files[file]), int(part.max())])
        files[file].append(part.tobytes())
    for i, held in enumerate(files):
        # why mtime=0: the same numbers must give the same file
        (out / f"{i}.bin").write_bytes(gzip.compress(b"".join(held), 9, mtime=0))
    index = {
        "format": "star-search-dust", "version": 1, "step_pc": STEP_PC, "side": SIDE,
        "bricks_each_way": list(BRICKS), "half_pc": list(HALF_PC), "top_mag_per_pc": MOST,
        "files": [len(f) for f in files],
        "brick": ["x", "y", "z", "file", "place", "densest"], "credits": [CREDIT], "bricks": rows,
    }  # fmt: skip
    (out / "index.json").write_text(json.dumps(index, separators=(",", ":")) + "\n")
    return index


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--space", type=Path, required=True)
    parser.add_argument("--cache", type=Path, required=True)
    args = parser.parse_args()
    file = args.cache / "mean_and_std_healpix.fits"
    if not file.exists():
        raise SystemExit(f"fetch {SOURCE} (3.3 GB) to {file} first")
    shells = read(file)
    shape = (len(dust.TALL), len(dust.WIDE), len(dust.WIDE))
    raw = gzip.decompress((args.space / "dust.bin").read_bytes())
    wide = np.frombuffer(raw, np.uint8).reshape(shape)
    # why threads and not processes: they share the 1.6 GB of the map, and numpy lets go of the lock
    with ThreadPoolExecutor() as pool:
        block = np.stack(list(pool.map(lambda z: layer(shells, wide, z), axis(2))))
    np.save(args.cache / "dustnear.npy", block)
    index = write(block, args.space / "dust")
    size = sum(f.stat().st_size for f in (args.space / "dust").iterdir())
    print(f"densest {block.max():.4f} mag/pc, {(block > MOST).sum()} places cut")
    print(f"{len(index['bricks']):,} bricks of {np.prod(BRICKS):,}; {size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
