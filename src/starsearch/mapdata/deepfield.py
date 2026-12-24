"""The Hubble Ultra Deep Field taken apart, so that you can fly into it.

Study tier: SUPPORTING

Approach and trade-offs:
    In 2003 and 2004 the Hubble telescope stared at one dark spot of sky, a tenth as wide as the
    full Moon, for eleven days. The picture shows thousands of galaxies, and astronomers have
    since worked out how far away each one is (Rafelski et al. 2015). So the flat picture can be
    given its depth back: we cut every galaxy out of it and put it at its own distance.

    First the picture and the list must agree on where things are. The list gives angles on the
    sky and the picture has none written on it, so we look for the one turn, shift and scale that
    puts the listed galaxies on bright spots (`line_up`). It ends good to about one pixel, and
    the scale it finds (0.030 seconds of arc) is the camera's own, which nobody told it.

    Then each bright pixel goes to one listed galaxy (`share_out`, a watershed: water poured in at
    every galaxy's middle rises until it meets its neighbour's). The cut-outs have soft edges
    whose shares add up to one, so laid back over each other they give the photograph again. The
    dark sky between them is left out.

    About one distance in fifty is measured from lines in the galaxy's light. The others are
    judged from its colours, which is right to a few percent for most and badly wrong for a few.
"""

from __future__ import annotations

import argparse
import heapq
import json
from pathlib import Path

import cv2
import numpy as np
from astropy.coordinates import SkyCoord
from astropy.cosmology import Planck18

from starsearch.data import vizier
from starsearch.mapdata import deep
from starsearch.mapdata.pictures import Source
from starsearch.mapdata.space import direction
from starsearch.mapdata.worldmaps import save

PICTURE = "https://esahubble.org/media/archives/images/large/heic0406a.jpg"
LISTED = "J/AJ/150/31/table5"
COLUMNS = "UDF,RAJ2000,DEJ2000,F775W,zph1,Pzph1,zph2,Pzph2,zsp,Star"
#: The middle of the picture on the sky (degrees): a flat map of the sky is drawn round it.
CENTRE = (53.1625, -27.7914)
#: The first guess for the turn, in degrees; the search round it finds the rest.
TURN = 314.0
ATLAS = 4096
RIM = 3
#: Stars of our own galaxy in the picture. Nobody has measured how far they are.
STAR_LY = 30_000.0


def flat_sky(ra_deg: np.ndarray, dec_deg: np.ndarray) -> np.ndarray:
    """Seconds of arc east and north of the middle of the picture."""
    ra0, dec0 = np.radians(CENTRE)
    ra, dec = np.radians(ra_deg) - ra0, np.radians(dec_deg)
    down = np.sin(dec0) * np.sin(dec) + np.cos(dec0) * np.cos(dec) * np.cos(ra)
    east = np.cos(dec) * np.sin(ra) / down
    north = (np.cos(dec0) * np.sin(dec) - np.sin(dec0) * np.cos(dec) * np.cos(ra)) / down
    return np.degrees(np.stack([east, north], axis=1)) * 3600


def sky_level(channel: np.ndarray) -> np.ndarray:
    """The brightness of empty sky at each place. It is not quite black, and not quite even."""
    from scipy.ndimage import percentile_filter

    side = channel.shape[0] // 20
    small = cv2.resize(channel.astype(np.float32), (side, side), interpolation=cv2.INTER_AREA)
    low = cv2.GaussianBlur(percentile_filter(small, 35, size=21), (0, 0), 6)
    return cv2.resize(low, channel.shape[::-1], interpolation=cv2.INTER_LINEAR)


def middles(light: np.ndarray, level: float) -> np.ndarray:
    count, _, stats, centres = cv2.connectedComponentsWithStats((light > level).astype(np.uint8))
    return centres[1:][stats[1:, cv2.CC_STAT_AREA] > 25]


def line_up(sky: np.ndarray, spots: np.ndarray, start: np.ndarray) -> tuple[np.ndarray, float]:
    """The 2 x 3 matrix from sky (seconds of arc) to picture (pixels), and its error (pixels).

    Pairs each listed galaxy with the nearest bright spot, fits, and repeats with a smaller reach.
    """
    from scipy.spatial import cKDTree

    tree, fit = cKDTree(spots), start
    off = np.inf
    for reach in (18, 12, 8, 5, 3.5, 2.5, 2, 2):
        gap, which = tree.query(sky @ fit[:, :2].T + fit[:, 2], distance_upper_bound=reach)
        near = np.isfinite(gap)
        if near.sum() < 30:
            raise ValueError("the list and the picture do not fit together")
        known = np.column_stack([sky[near], np.ones(near.sum())])
        fit = np.linalg.lstsq(known, spots[which[near]], rcond=None)[0].T
        off = float(np.sqrt(np.mean(gap[near] ** 2)))
    return fit, off


def share_out(light: np.ndarray, seeds: np.ndarray, level: float) -> np.ndarray:
    """Which galaxy each pixel belongs to: 0 for dark sky, else 1 + its row in `seeds`.

    The brightest pixel on any galaxy's shore is taken next, and joins that galaxy. So each one
    grows downhill from its middle, and two that touch meet along the dimmest line between them.
    """
    # Faint outskirts stand out only when the noise is averaged over a wider patch.
    lit = (light > level) | (cv2.GaussianBlur(light, (0, 0), 5) > level - 1.2)
    lit[[0, -1]] = lit[:, [0, -1]] = False  # so that no pixel has a neighbour outside
    wide, flat = light.shape[1], light.ravel()
    label = np.where(lit, 0, -1).ravel().astype(np.int32)
    shore: list[tuple[float, int, int]] = []
    for i in np.argsort(-light[seeds[:, 1], seeds[:, 0]]):
        spot = int(seeds[i, 1]) * wide + int(seeds[i, 0])
        if label[spot] == 0:
            label[spot] = i + 1
            heapq.heappush(shore, (-float(flat[spot]), spot, int(i) + 1))
    while shore:
        _, spot, mine = heapq.heappop(shore)
        for near in (spot - 1, spot + 1, spot - wide, spot + wide):
            if label[near] == 0:
                label[near] = mine
                heapq.heappush(shore, (-float(flat[near]), near, mine))
    return np.maximum(label, 0).reshape(light.shape)


def packed(sizes: np.ndarray, width: int) -> tuple[np.ndarray, int]:
    """Places for boxes (width, height) in rows, tallest first; the corners and the height used."""
    at = np.zeros_like(sizes)
    x = y = row = 0
    for i in np.argsort(-sizes[:, 1], kind="stable"):
        w, h = sizes[i]
        if x + w > width:
            x, y, row = 0, y + row, 0
        at[i] = (x, y)
        x, row = x + w, max(row, h)
    return at, y + row


def distance(row: dict[str, str]) -> tuple[float, bool]:
    """Redshift (not a number when unknown), and whether it was read from lines in the light."""

    def number(key: str) -> float:
        text = row.get(key, "").strip()
        return float(text) if text else np.nan

    if number("zsp") > 0:
        return number("zsp"), True
    a, b = (number("zph1"), number("Pzph1")), (number("zph2"), number("Pzph2"))
    best = max(
        (x for x in (a, b) if x[0] > 0), key=lambda x: np.nan_to_num(x[1]), default=(np.nan, 0)
    )
    return best[0], False


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--pictures", type=Path, required=True)
    parser.add_argument("--space", type=Path, required=True)
    parser.add_argument("--cache", type=Path, required=True)
    args = parser.parse_args(argv)
    source = Source(args.cache)
    picture = source.image("hudf.jpg", PICTURE)
    kept = args.cache / "udf_list.json"
    if not kept.exists():
        kept.write_text(
            json.dumps(
                vizier.query({"-source": LISTED, "-out": COLUMNS, "-out.max": "unlimited"})[0]
            ),
            "utf-8",
        )
    rows = json.loads(kept.read_text("utf-8"))

    clean = np.stack([picture[..., c] - sky_level(picture[..., c]) for c in range(3)], axis=2)
    light = cv2.GaussianBlur(clean.mean(axis=2), (0, 0), 1.6)
    sky = flat_sky(*(np.array([float(r[k]) for r in rows]) for k in ("RAJ2000", "DEJ2000")))
    bright = np.array([float(r["F775W"] or 99) for r in rows]) < 27
    size = picture.shape[0]
    t, scale = np.radians(TURN), 1 / 0.03
    turn = np.array([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]]) @ np.diag([-scale, -scale])
    spots = middles(light, 14)
    fit, off = best_start(sky[bright], spots, turn, size)
    pixel = 1 / np.sqrt(abs(np.linalg.det(fit[:, :2])))
    print(f"lined up to {off:.2f} pixels; one pixel is {pixel:.4f} seconds of arc")

    at = np.round(sky @ fit[:, :2].T + fit[:, 2]).astype(int)
    z, measured = zip(*(distance(r) for r in rows), strict=True)
    z, star = np.array(z), np.array([r.get("Star", "").strip() == "1" for r in rows])
    inside = ((at > 4) & (at < size - 5)).all(axis=1) & (np.isfinite(z) | star)
    keep = np.flatnonzero(inside)
    keep = keep[light[at[keep, 1], at[keep, 0]] > 3.5]
    label = share_out(light, at[keep], 4.2)

    boxes = cv2_boxes(label, len(keep))
    good = boxes[:, 4] > 12
    keep, boxes, remap = (
        keep[good],
        boxes[good],
        np.concatenate([[0], np.where(good, np.cumsum(good), 0)]),
    )
    label = remap[label]
    clean = np.clip(clean, 0, 255)
    sizes = np.column_stack([boxes[:, 2] + 2 * RIM, boxes[:, 3] + 2 * RIM])
    corners, height = packed(sizes, ATLAS)
    print(f"{len(keep)} galaxies in {ATLAS} x {height}")
    atlas = np.zeros((height, ATLAS, 3), np.uint8)
    padded = cv2.copyMakeBorder(label.astype(np.float32), RIM, RIM, RIM, RIM, cv2.BORDER_CONSTANT)
    framed = cv2.copyMakeBorder(clean, RIM, RIM, RIM, RIM, cv2.BORDER_REPLICATE)
    for i, ((x, y, w, h, _), (u, v)) in enumerate(zip(boxes, corners, strict=True), start=1):
        part = (slice(y, y + h + 2 * RIM), slice(x, x + w + 2 * RIM))
        mine = cv2.GaussianBlur((padded[part] == i).astype(np.float32), (5, 5), 0)
        every = cv2.GaussianBlur((padded[part] > 0).astype(np.float32), (5, 5), 0)
        # Towards a neighbour the shares add up to one; towards dark sky the edge fades out.
        share = np.where(every > 0.5, mine / np.maximum(every, 1e-6), mine * 2 * (mine > 0.01))
        atlas[v : v + h + 2 * RIM, u : u + w + 2 * RIM] = (
            framed[part] * np.clip(share, 0, 1)[..., None]
        )
    print(f"picture: {save(args.pictures / 'deepfield.webp', atlas, 84) // 1000} kB")

    ly = np.where(star[keep], STAR_LY, deep.comoving_ly(np.nan_to_num(z[keep], nan=1.0)))
    middle = boxes[:, :2] + boxes[:, 2:4] / 2
    table = np.column_stack([
        np.round(middle[:, 0] / size * 65535), np.round(middle[:, 1] / size * 65535),
        corners, sizes, np.round(np.log10(ly) / 11 * 65535),
        [int(rows[k]["UDF"]) for k in keep], np.array(measured)[keep] + 2 * star[keep],
    ]).astype("<u2")  # fmt: skip
    (args.space / "field.bin").write_bytes(table.tobytes())

    centre = SkyCoord(*CENTRE, unit="deg")
    # Which way is right and up in the picture, as directions in our axes.
    back = np.linalg.inv(fit[:, :2])

    def sideways(dx: float, dy: float) -> list[float]:
        east, north = back @ np.array([dx, dy])
        there = centre.spherical_offsets_by(
            east * 200 * u_arcsec(), north * 200 * u_arcsec()
        ).galactic
        step = direction(there.l.deg, there.b.deg) - direction(
            centre.galactic.l.deg, centre.galactic.b.deg
        )
        return (step / np.linalg.norm(step)).round(9).tolist()

    ages = np.array([0, 0.05, 0.1, 0.2, 0.35, 0.5, 0.7, 1, 1.4, 2, 3, 4.5, 6.5, 9])
    (args.space / "field.json").write_text(json.dumps({
        "format": "star-search-field", "version": 1, "count": len(keep), "size": int(size),
        "atlas": [ATLAS, int(height)], "half_width_arcsec": round(size * pixel / 2, 3),
        "ahead": direction(centre.galactic.l.deg, centre.galactic.b.deg).round(9).tolist(),
        "right": sideways(1, 0), "up": sideways(0, -1),
        "measured": int(np.array(measured)[keep].sum()), "stars": int(star[keep].sum()),
        "lined_up_px": round(off, 2),
        "light_took": {"ly": deep.comoving_ly(ages).round(-5).tolist(),
                       "years": (Planck18.lookback_time(ages).to("yr").value).round(-5).tolist()},
        "source": "Hubble Ultra Deep Field: NASA, ESA, S. Beckwith (STScI) and the HUDF Team. "
                  "Distances: Rafelski et al. 2015.",
    }, indent=1) + "\n", "utf-8")  # fmt: skip
    return 0


def u_arcsec():
    from astropy import units

    return units.arcsec


def best_start(
    sky: np.ndarray, spots: np.ndarray, turn: np.ndarray, size: int
) -> tuple[np.ndarray, float]:
    """Tries shifts round the middle until the fit takes hold."""
    from scipy.spatial import cKDTree

    tree = cKDTree(spots)
    guess = sky[:400] @ turn.T
    reach = np.arange(-160, 161, 8)

    def fits(x: int, y: int) -> int:
        gap, _ = tree.query(guess + (size / 2 + x, size / 2 + y), distance_upper_bound=9)
        return int(np.isfinite(gap).sum())

    tries = [(fits(x, y), x, y)
             for x in reach for y in reach]  # fmt: skip
    _, x, y = max(tries)
    return line_up(sky, spots, np.column_stack([turn, [size / 2 + x, size / 2 + y]]))


def cv2_boxes(label: np.ndarray, count: int) -> np.ndarray:
    """For each galaxy: left, top, width, height and number of pixels."""
    from scipy.ndimage import find_objects

    area = np.bincount(label.ravel(), minlength=count + 1)
    out = np.zeros((count, 5), int)
    for i, found in enumerate(find_objects(label, count)):
        if found is not None:
            rows, cols = found
            out[i] = (
                cols.start,
                rows.start,
                cols.stop - cols.start,
                rows.stop - rows.start,
                area[i + 1],
            )
    return out


if __name__ == "__main__":
    raise SystemExit(main())
