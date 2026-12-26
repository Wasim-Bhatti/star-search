"""How crowded with galaxies every place around us is, beside what is usual, and where nobody knows.

Study tier: SUPPORTING

Approach and trade-offs:
    A map of galaxies thins out with distance because faint ones drop out of sight, and stops at
    the edges of what a survey looked at. Drawn as it is, both look like empty space. So here
    the galaxies in each place are divided by how many the survey should have found there if
    they were spread evenly. Three in ten of what was expected is a void; none where none was
    expected is not a fact about space at all, and is kept apart as "not looked at".

    What was expected comes from the surveys themselves. How many are seen at each distance is
    fitted with the usual smooth curve for a survey with a limit in brightness, d^a *
    exp(-(d/b)^c), so that no single wall or void is taken for the survey's doing. How well each
    patch of sky was looked at is the number of its galaxies beside the usual patch's.

    A cube with one galaxy expected and none found says nothing. So both numbers are gathered
    over a round neighbourhood, just wide enough for ``ENOUGH`` to be expected, and never wider
    than four cubes: beyond that a place counts as not looked at. The answer is drawn a little
    towards "usual", by ``PRIOR`` galaxies, or a small sample would shout.

    Two blocks: a fine one near us from the 2MASS Redshift Survey, which saw the whole sky but
    for the band our own galaxy hides, and a coarse one to 2.7 billion light years from
    the galaxies drawn in the view. There each part of the sky is judged by the deepest survey
    that looked at it: DESI and SDSS in the north and middle, and 6dFGS in the south,
    where the count ends at 2 billion light years.

    What is wrong with it: distances come from redshifts, so a cluster is stretched along our
    line of sight; and galaxies are not all there is. Dark matter follows them, but more evenly.

Command line::

    python -m starsearch.mapdata.density --space web/public/data/space --cache DIR
"""

from __future__ import annotations

import argparse
import gzip
import json
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.optimize import minimize

from starsearch.data import vizier
from starsearch.mapdata import deep, space
from starsearch.mapdata.galaxylist import CODE
from starsearch.mapdata.galaxytiles import POINT, WHO

CREDIT = (
    "How crowded with galaxies space is: worked out here from "
    "Huchra et al. 2012 (2MRS), SDSS, DESI and 6dFGS."
)
CUBES = 128
#: Half the side of each block, in millions of light years.
NEAR, FAR = 660.0, 2720.0
#: Neighbourhoods to try, as the width of a bell in cubes.
WIDTHS = (0.8, 1.2, 1.8, 2.7, 4.0)
ENOUGH = 5.0
PRIOR = 1.0
#: A byte of ratio: 0 to 255 for a thirtieth to thirty times the usual, along its logarithm, in
#: steps of ``COARSE``: 11% each, which is finer than the counts are good for and presses to half
#: the size.
LEAST, MOST, COARSE = 1 / 30, 30.0, 4
#: Patches of sky, all of one size: so many round and so many up. About 2 by 2 degrees.
ROUND, UP = 180, 90
#: Whose galaxies say where the sky was looked at, the deepest first: the lists, from how many
#: millions of light years on they are counted for that, how wide the picture is blurred (the 6dF
#: survey has few galaxies to a patch), and how far the count goes. Beyond 2 billion light years
#: 6dF has only some hundred galaxies, many chosen for being odd.
#: Not here: 2dFGRS. It has single fields strewn about, so patches are half looked at, and a third
#: of its far part came out as void. 6dF looked at the same sky.
REGIONS = ((("desi", "sdss", "gama"), 700, 1.0, 2700.0), (("6df",), 200, 2.0, 2000.0))
#: These saw every part of the sky alike, so they count in each. A deep little field of another
#: survey must not: it would raise what is expected in all of its region, and make it look empty.
EVERYWHERE = ("measured", "2mrs", "6df")
#: The Local Group's motion against the Sun's: km/s and towards which l, b
#: (Karachentsev & Makarov 1996).
GROUP_MOTION = (316.0, 93.0, -4.0)


def patches(l_deg, b_deg) -> np.ndarray:
    """The number of the patch of sky each direction is in."""
    x = np.floor(np.asarray(l_deg) % 360.0 / 360.0 * ROUND).astype(int) % ROUND
    y = np.clip(np.floor((np.sin(np.radians(b_deg)) + 1) / 2 * UP).astype(int), 0, UP - 1)
    return y * ROUND + x


def even_out(sky: np.ndarray, width: float) -> np.ndarray:
    """A picture of the sky, blurred. Rough round the poles, which a bell of 2 patches hides."""
    return gaussian_filter(sky.reshape(UP, ROUND), width, mode=("nearest", "wrap")).ravel()


def usual(mly: np.ndarray, weight: float, nearest: float, farthest: float):
    """How many galaxies a survey finds in a cube of a million light years a side, by distance,
    if they are spread evenly. ``weight`` is the share of the whole sky it looked at.

    The curve is the likeliest one of its form (a Poisson process), given where the galaxies are."""
    mly = mly[(mly > nearest) & (mly < farthest)]
    grid = np.linspace(nearest, farthest, 600)

    def shape(d, p):
        return np.exp(p[0] * np.log(d / 300.0) - (d / np.exp(p[1])) ** np.exp(p[2]))

    def unlikely(p):
        whole = np.trapezoid(shape(grid, p) * 4 * np.pi * weight * grid**2, grid)
        return -np.log(shape(mly, p) / whole).sum() if np.isfinite(whole) and whole > 0 else 1e12

    best = minimize(unlikely, [-0.5, np.log(farthest / 2), 0.5], method="Nelder-Mead").x
    whole = np.trapezoid(shape(grid, best) * 4 * np.pi * weight * grid**2, grid)
    return lambda d: (
        len(mly) / whole * shape(np.clip(d, nearest, None), best) * (d < farthest * 1.02)
    )


def middles(half: float) -> np.ndarray:
    return (np.arange(CUBES) + 0.5) / CUBES * 2 * half - half


def crowding(
    places: np.ndarray, expected: np.ndarray, half: float
) -> tuple[np.ndarray, np.ndarray]:
    """For each cube: galaxies beside the usual number, and how far to trust it (0 to 1)."""
    found = np.histogramdd(places, bins=CUBES, range=[(-half, half)] * 3)[0].astype(np.float32)
    ratio = np.ones_like(found)
    trust = np.zeros_like(found)
    for width in WIDTHS[::-1]:  # the finest that has enough wins, so go from wide to narrow
        volume = (2 * np.sqrt(np.pi) * width) ** 3  # how many cubes such a bell is worth
        n = gaussian_filter(found, width, mode="constant") * volume
        e = gaussian_filter(expected, width, mode="constant") * volume
        here = np.clip((e - 0.6 * ENOUGH) / (0.4 * ENOUGH), 0, 1)
        ratio = ratio * (1 - here) + here * (n + PRIOR) / (e + PRIOR)
        trust = np.maximum(trust, here)
    # A wide neighbourhood reaches over the edge of what was looked at. The answer must not.
    inside = gaussian_filter((expected > 0).astype(np.float32), 0.7, mode="constant")
    return ratio, trust * np.clip((inside - 0.35) / 0.3, 0, 1)


def near_block(table: list[dict[str, str]]) -> tuple[np.ndarray, np.ndarray]:
    rows = np.array(
        [[float(r["GLON"]), float(r["GLAT"]), float(r["cz"])] for r in table if r["cz"]]
    )
    l_deg, b_deg, cz = rows.T
    # Close to us everything streams along with us, so distances come out better against our own
    # group of galaxies; far off, against the oldest light.
    speed, apex_l, apex_b = GROUP_MOTION
    group = cz + speed * (space.direction(l_deg, b_deg) @ space.direction(apex_l, apex_b))
    rest = space.without_our_motion(l_deg, b_deg, cz / space.SPEED_OF_LIGHT) * space.SPEED_OF_LIGHT
    far = np.clip((cz - 3000) / 3000, 0, 1)
    z = (group * (1 - far) + rest * far) / space.SPEED_OF_LIGHT
    ok = z > 2e-4
    mly = deep.comoving_ly(z[ok]) / 1e6
    places = space.direction(l_deg[ok], b_deg[ok]) * mly[:, None]
    away = middles(NEAR)
    x, y, w = np.meshgrid(away, away, away, indexing="ij")
    d = np.sqrt(x**2 + y**2 + w**2)
    lon, lat = np.degrees(np.arctan2(y, x)), np.degrees(np.arcsin(w / d))
    # The survey left out the band of the Milky Way: 5 degrees each side, 8 towards its middle.
    band = np.where(np.abs(lon) < 30, 8.0, 5.0)
    looked = 1 - (np.sin(np.radians(5.0)) * 5 / 6 + np.sin(np.radians(8.0)) / 6)
    expected = (
        usual(mly, looked, 20.0, NEAR * 1.5)(d) * (2 * NEAR / CUBES) ** 3 * (np.abs(lat) > band)
    )
    return crowding(places, expected.astype(np.float32), NEAR)


def looked_at(sky: np.ndarray, taken: np.ndarray, blur: float) -> tuple[np.ndarray, np.ndarray]:
    """Which patches a survey covered, and how well each beside the usual one, from the patch of
    each of its galaxies. ``taken``: patches that a deeper survey answers for."""
    size = ROUND * UP
    count = np.bincount(sky, minlength=size).astype(float)
    rough = even_out(count, 0.6 * blur)
    seen = (rough > 0.4 * np.median(rough[rough > 0.3 * rough.mean()])) & ~taken
    # why divided by the same for the patches themselves: at an edge half the neighbours are empty.
    smooth = even_out(count * seen, 1.2 * blur)
    return seen, smooth / np.maximum(even_out(seen.astype(float), 1.2 * blur), 1e-3)


def far_block(
    l_deg: np.ndarray, b_deg: np.ndarray, mly: np.ndarray, by: np.ndarray
) -> tuple[np.ndarray, np.ndarray]:
    sky = patches(l_deg, b_deg)
    size = ROUND * UP
    kinds = []  # patches that share a curve, how well each was looked at, who counts, how far
    taken = np.zeros(size, bool)
    for names, beyond, blur, farthest in REGIONS:
        own = np.isin(by, [CODE[n] for n in names]) & (mly > beyond)
        seen, smooth = looked_at(sky[own], taken, blur)
        taken |= seen
        groups = [seen]
        if "desi" in names:
            # Surveys that go deeper show more far galaxies for each near one. Patches alike in
            # that share a curve.
            far_, mid = (
                even_out(np.bincount(sky[own & among], minlength=size).astype(float), 2.5)
                for among in (mly > 1700, mly < 1500)
            )
            depth = np.where(seen, far_ / np.maximum(mid, 1e-3), np.nan)
            step = np.digitize(depth, np.nanquantile(depth, [0.2, 0.5]))
            groups = [seen & (step == k) for k in range(3)]
        for mine in groups:
            full = np.median(smooth[mine])
            share = np.where(mine, np.minimum(smooth / full, 1.3), 0.0)
            counted = np.isin(by, [CODE[n] for n in (*names, *EVERYWHERE)]) & (mly < farthest)
            kinds.append((mine, share, counted, farthest))
    away = middles(FAR)
    x, y, w = np.meshgrid(away, away, away, indexing="ij")
    d = np.sqrt(x**2 + y**2 + w**2)
    where = patches(np.degrees(np.arctan2(y, x)), np.degrees(np.arcsin(w / d)))
    expected = np.zeros_like(d)
    keep = np.zeros(len(mly), bool)
    for mine, share, counted, farthest in kinds:
        inside = mine[sky] & counted
        keep |= inside
        curve = usual(mly[inside], share.sum() / size, 200.0, farthest)
        expected += curve(d) * share[where]
        edges = np.arange(200, farthest + 1, 250)
        shell = np.histogram(mly[inside], edges)[0]
        middle = (edges[1:] + edges[:-1]) / 2
        due = curve(middle) * share.sum() / size * 4 * np.pi / 3 * np.diff(edges.astype(float) ** 3)
        print(f"{mine.sum():,} patches, {inside.sum():,} galaxies; by shell beside the curve:",
              np.round(shell / due, 2))  # fmt: skip
    places = space.direction(l_deg[keep], b_deg[keep]) * mly[keep, None]
    return crowding(places, (expected * (2 * FAR / CUBES) ** 3).astype(np.float32), FAR)


def drawn(folder: Path) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Longitude, latitude, distance and whose distance it is, of every galaxy in the cubes.
    Quasars are left out: they shine from much farther, so they say little about any one place."""
    index = json.loads((folder / "galaxies.json").read_text("utf-8"))
    names = [n[0] for n in index["nodes"] if not n[0].startswith(index["quasar_root"])]
    p, who = (
        np.concatenate([np.fromfile(folder / f"{n}{ending}.bin", kind) for n in names])
        for ending, kind in (("", POINT), (".who", WHO))
    )
    low, high = index["log10_ly"]
    ly = 10 ** (low + p["d"] / 65535 * (high - low))
    return (p["l"] + 0.5) / 65536 * 360, p["b"] / 65535 * 180 - 90, ly / 1e6, who["lists"] >> 4


def encode(ratio: np.ndarray, trust: np.ndarray) -> bytes:
    """Two bytes a cube, x running fastest: the ratio, and the trust in it."""
    span = np.log10(MOST / LEAST)
    r = np.clip(np.log10(np.maximum(ratio, 1e-9) / LEAST) / span, 0, 1) * 255
    t = np.round(np.clip(trust, 0, 1) * 5)  # few steps: it only says where the edge is
    r = np.where(t < 0.5, 127.5, r)  # "usual", so that the edge of the known is no cliff
    both = np.stack([np.round(r / COARSE) * COARSE, t * 51], axis=-1).clip(0, 255).astype(np.uint8)
    return both.transpose(2, 1, 0, 3).tobytes()


def at(block: tuple[np.ndarray, np.ndarray], half: float, place) -> tuple[float, float]:
    """The ratio and the trust at a place given in millions of light years."""
    i = [[(p + half) / (2 * half) * CUBES - 0.5] for p in place]
    return tuple(float(map_coordinates(b, i, order=1, mode="nearest")[0]) for b in block)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--space", type=Path, required=True)
    parser.add_argument("--cache", type=Path, required=True)
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    kept = args.cache / "2mrs.json"
    if not kept.exists():
        rows, _ = vizier.query(
            {"-source": "J/ApJS/199/26/table3", "-out": "GLON,GLAT,cz", "-out.max": "unlimited"}
        )
        if len(rows) < 43_000:
            raise SystemExit(f"2MRS has 43,533 galaxies with a speed; VizieR sent {len(rows)}")
        kept.write_text(json.dumps(rows))
    near = near_block(json.loads(kept.read_text()))
    far = far_block(*drawn(args.space / "galaxies"))
    body = encode(*near) + encode(*far)
    (args.space / "density.bin").write_bytes(gzip.compress(body, 9, mtime=0))
    np.savez_compressed(args.cache / "density.npz", near=near, far=far)
    for name, block in (("near", near), ("far", far)):
        known = block[1] > 0.5
        print(
            name,
            f"known {known.mean():.0%}, ratio 5/50/95%:",
            np.percentile(block[0][known], [5, 50, 95]).round(2),
        )
    print("density.bin", (args.space / "density.bin").stat().st_size)


if __name__ == "__main__":
    main()
