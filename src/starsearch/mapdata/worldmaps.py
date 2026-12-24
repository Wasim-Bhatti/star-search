"""Turns spacecraft maps into the pictures the 3D view wraps round a world.

Study tier: SUPPORTING

Approach and trade-offs:
    A map and a photograph of the same world rarely agree on colour. Many maps are grey, or were
    stretched to show geology. So the *shapes* come from the map and the *colour* from a
    natural-colour photograph of the same world: dark, middling and bright ground each get the
    colour they have there (`tinted`), or a colour map is moved to the photograph's average
    (`colours_like`). That is a guess for each single spot and right for the world as a whole,
    and the page says so.

    Clouds have no map, only photographs with the ground mixed in. The ground without clouds is
    known (NASA's Blue Marble), so cloud is whatever is whiter than the ground should be
    (`clouds_over`). The satellite also sees the Sun mirrored in the sea, a pale stripe in every
    orbit near the equator (`stripe_over`). Two satellites on the same path pass 50 minutes
    apart and have their stripes in different places, so each covers for the other.

    Hills are kept as slopes, east and north, because light falls on slopes and not on heights;
    8 bits are enough for a slope and far too few for a height.

    Big maps are cut into tiles, so a phone near the ground loads the four it needs and not the
    planet. Each tile carries a rim of its neighbours, or a thin line would show at every joint.
"""

from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np

TILE = 1024
#: Pixels of the neighbour round each tile. Enough for three halvings of the picture.
RIM = 8


def to_light(image: np.ndarray) -> np.ndarray:
    """Screen numbers (0 to 255) to amounts of light (0 to 1): the sRGB rule."""
    c = np.arange(256) / 255.0
    table = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(np.float32)
    return table[image]


def to_screen(light: np.ndarray) -> np.ndarray:
    c = np.clip(light, 0, 1)
    out = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)
    return (out * 255 + 0.5).astype(np.uint8)


def spread(shape: tuple[int, int]) -> np.ndarray:
    """How much ground each row of a longitude and latitude map stands for."""
    rows = np.cos((np.arange(shape[0]) + 0.5) / shape[0] * np.pi - np.pi / 2)
    return np.repeat(rows[:, None], shape[1], axis=1)


def disc_of(photo: np.ndarray, inner: float = 0.72) -> np.ndarray:
    """The pixels of a world in a photograph on black, away from its edge and its night side."""
    grey = photo.max(axis=2)
    mask = (grey > 24).astype(np.uint8)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(mask)
    if count < 2:
        raise ValueError("no world in this photograph")
    big = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    (x, y), radius = cv2.minEnclosingCircle(np.argwhere(labels == big)[:, ::-1].astype(np.float32))
    yy, xx = np.mgrid[: photo.shape[0], : photo.shape[1]]
    keep = (np.hypot(xx - x, yy - y) < inner * radius) & (labels == big)
    return photo[keep]


def tinted(grey: np.ndarray, bare: np.ndarray, colours: list[tuple[int, int, int]]) -> np.ndarray:
    """A grey map in colour: its dark, middling and bright ground get the three given colours.

    "Dark" is the map's darkest twentieth and "bright" its brightest. The colours are read off a
    natural-colour photograph, blue first. `bare` marks parts nobody has seen; they do not count.
    """
    weight = spread(grey.shape) * ~bare
    share = np.cumsum(np.bincount(grey.ravel(), weights=weight.ravel(), minlength=256))
    marks = np.interp([0.05, 0.5, 0.95], share / share[-1], np.arange(256))
    light = to_light(np.array(colours, np.uint8))
    ends = np.array([marks[0] - (marks[1] - marks[0]), *marks, marks[2] + (marks[2] - marks[1])])
    ladder = np.vstack([light[0] * 0.55, light, light[2] * 1.12])
    table = np.stack([np.interp(np.arange(256), ends, ladder[:, c]) for c in range(3)], axis=1)
    return to_screen(table)[grey]


def colours_like(image: np.ndarray, sample: np.ndarray, share: float = 1.0) -> np.ndarray:
    """A colour map moved to the average colour and contrast of a photograph, channel by channel."""
    out = np.empty_like(image)
    weight = spread(image.shape[:2])
    for c in range(3):
        mine = np.log(to_light(image[..., c]) + 0.004)
        theirs = np.log(to_light(sample[:, c]) + 0.004)
        middle = np.average(mine, weights=weight)
        width = np.sqrt(np.average((mine - middle) ** 2, weights=weight))
        scale = 1 + (theirs.std() / max(width, 1e-6) - 1) * share
        new = (mine - middle) * scale + middle + (theirs.mean() - middle) * share
        out[..., c] = to_screen(np.exp(new) - 0.004)
    return out


def recoloured(
    image: np.ndarray, pairs: list[tuple[tuple[int, ...], tuple[int, ...]]]
) -> np.ndarray:
    """The one mix of red, green and blue that turns three colours into three others."""
    have = to_light(np.array([p[0] for p in pairs], np.uint8))
    want = to_light(np.array([p[1] for p in pairs], np.uint8))
    mix = np.linalg.solve(have, want)
    return to_screen(to_light(image) @ mix.astype(np.float32))


def slopes(height_m: np.ndarray, radius_m: float, steepest: float) -> np.ndarray:
    """Slopes to the east (upper half) and to the north (lower half), 128 for flat ground.

    `steepest` is the slope (rise over run) that reaches the end of the scale.
    """
    rows, cols = height_m.shape
    down = np.pi * radius_m / rows
    across = 2 * np.pi * radius_m / cols * np.maximum(spread(height_m.shape), 0.02)
    east = (np.roll(height_m, -1, axis=1) - np.roll(height_m, 1, axis=1)) / (2 * across)
    padded = np.pad(height_m, ((1, 1), (0, 0)), mode="edge")
    north = (padded[:-2] - padded[2:]) / (2 * down)
    both = np.vstack([east, north]) / steepest
    # The square root keeps gentle slopes, which most ground has, from vanishing in one step.
    bent = np.sign(both) * np.sqrt(np.minimum(np.abs(both), 1))
    return np.clip(np.round(128 + 127 * bent), 0, 255).astype(np.uint8)


def stripe_over(photo: np.ndarray, ground: np.ndarray) -> np.ndarray:
    """The even pale light that is not cloud: haze and the Sun mirrored in the sea.

    Works on a whole map about 2048 wide. Cloud always has gaps within a degree or two; this
    light has none, so the darkest level round each spot is what it adds.
    """
    extra = np.clip(to_light(photo[..., 0]) - to_light(ground[..., 0]), 0, 1)
    size = photo.shape[1] // 200 | 1
    floor = cv2.erode(cv2.GaussianBlur(extra, (3, 3), 0), np.ones((size, size), np.uint8))
    floor = cv2.GaussianBlur(floor, (3 * size, 3 * size), 0)
    # Only the stripe is this even. Whatever is brighter is a solid deck of cloud and stays.
    return np.where(floor < 0.2, floor, np.maximum(0, 0.4 - floor)).astype(np.float32)


def clouds_over(photo: np.ndarray, ground: np.ndarray, floor: np.ndarray) -> np.ndarray:
    """How much cloud covers each spot, 0 to 1."""
    seen = to_light(photo[..., 0])  # why blue: sand is nearly as red as cloud and much less blue
    bare = to_light(ground[..., 0])
    floor = cv2.resize(floor, photo.shape[1::-1], interpolation=cv2.INTER_LINEAR)
    cover = (seen - bare - floor) / np.maximum(0.86 - bare - floor, 0.1)
    return np.clip((cover - 0.015) / 0.985, 0, 1)


def cut(image: np.ndarray, across: int, down: int) -> dict[tuple[int, int], np.ndarray]:
    """A map as `across` by `down` square tiles, each with a rim taken from its neighbours."""
    inner = TILE - 2 * RIM
    want = (across * inner, down * inner)
    if image.shape[1::-1] != want:
        way = cv2.INTER_AREA if image.shape[1] > want[0] else cv2.INTER_CUBIC
        image = cv2.resize(image, want, interpolation=way)
    # Longitude runs round, latitude stops at the poles.
    wide = cv2.copyMakeBorder(image, RIM, RIM, 0, 0, cv2.BORDER_REPLICATE)
    wide = cv2.copyMakeBorder(wide, 0, 0, RIM, RIM, cv2.BORDER_WRAP)
    return {
        (i, j): wide[j * inner : j * inner + TILE, i * inner : i * inner + TILE]
        for i in range(across)
        for j in range(down)
    }


def ring_scan(photo: np.ndarray, marks: list[tuple[float, float]], inner: float, outer: float,
              width: int) -> np.ndarray:  # fmt: skip
    """The colours of Saturn's rings from the middle outwards, one row.

    `marks` pairs places in the photograph (share of its width) with kilometres from Saturn's
    centre: the known sharp edges. Between two edges the scale is even.
    """
    rows = photo.shape[0]
    row = photo[rows // 2 - 3 : rows // 2 + 4].astype(np.float32).mean(axis=0)
    km = inner + (np.arange(width * 4) + 0.5) / (width * 4) * (outer - inner)
    known = np.array(marks)
    at = np.interp(km, known[:, 1], known[:, 0]) * (len(row) - 1)
    fine = np.stack([np.interp(at, np.arange(len(row)), row[:, c]) for c in range(3)], axis=1)
    return fine.reshape(width, 4, 3).mean(axis=1).round().astype(np.uint8)


def save(path: Path, image: np.ndarray, quality: int) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    if not cv2.imwrite(str(path), image, [cv2.IMWRITE_WEBP_QUALITY, quality]):
        raise OSError(f"could not write {path}")
    return path.stat().st_size
