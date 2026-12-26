"""Photographs of galaxies for the 3D view: 64 typical ones to lend, and eight famous ones.

Study tier: SUPPORTING

Approach and trade-offs:
    Nobody has a good picture of each of the 29,000 named galaxies whose tilt we know, and
    drawing their arms by formula made them all look like cousins. So each borrows the picture of
    a real galaxy of its own type: 64 of them, chosen by eye from the Sloan survey among those
    that face us squarely, so that they can be laid on a tilted disc. The page says "borrowed".

    Eight famous galaxies wear their own photographs. Those were taken at a slant, so the 3D view
    spreads each photograph over the galaxy's true plane: from the Earth it looks exactly as in
    the picture, and from elsewhere it turns as a disc should.

    Stars of our own galaxy stand in front of every photograph. They are sharp points and mostly
    away from the middle, which is how they are found and painted over.
"""

from __future__ import annotations

import argparse
import urllib.parse
from pathlib import Path

import cv2
import numpy as np

from starsearch.mapdata.pictures import HIPS, Source
from starsearch.mapdata.worldmaps import save

SDSS = "https://skyserver.sdss.org/dr18/SkyServerWS/ImgCutout/getjpeg?"
SIDE = 256
#: Right ascension, declination (degrees) and the radius that holds 90% of the light (seconds of
#: arc). The order is the shader's: round, lens-shaped, spirals from tightly wound to ragged,
#: barred, and those with no clear shape.
TYPICAL = [
    (188.05921, 10.25144, 39.2), (186.66871, 8.43571, 35.5), (188.09745, 11.26297, 22.6),
    (190.73471, 3.67657, 22.4), (160.37998, 37.31285, 44.4), (181.03923, 20.34795, 39.6),
    (179.7597, 21.80822, 33.2), (203.2052, 7.17009, 37.5), (196.51846, 55.65609, 38.4),
    (141.97012, 29.98575, 36.2), (146.28737, 68.59458, 35.8), (174.81197, 17.14367, 35.1),
    (184.71208, 7.86197, 32.4), (186.02303, 7.04128, 36.3), (237.59468, 18.93928, 41.6),
    (226.13188, 17.31508, 25.1), (180.55086, 62.13722, 40.6), (182.65628, 16.03292, 29.1),
    (203.88282, 13.67617, 36.9), (195.65713, 50.43842, 31.8), (200.79384, 43.08626, 29.6),
    (235.02817, 20.68061, 30.9), (10.15772, -0.33066, 23.5), (165.64548, 50.58228, 26.7),
    (38.70184, -7.68358, 25.5), (5.99747, 15.77045, 24.4), (248.67341, 46.3921, 27.1),
    (124.75785, 21.18586, 29.7), (235.34411, 28.22975, 22.6), (127.86269, 60.9952, 32.2),
    (171.32929, 63.72924, 43.1), (128.01458, 24.01092, 39.6), (230.96517, 58.05291, 34.8),
    (174.2579, 15.57061, 26.9), (133.58999, 32.68086, 44.6), (225.67503, 23.33362, 35.4),
    (212.46642, 14.87241, 21.0), (186.05803, 7.95298, 26.1), (160.47247, 0.79318, 25.3),
    (165.66203, 51.17543, 23.6), (148.32646, 36.08579, 21.1), (209.51959, 15.31483, 21.3),
    (210.28946, 7.70227, 22.6), (155.89942, 37.63778, 20.3), (186.45578, 50.09592, 22.7),
    (204.10161, 7.79989, 17.6), (212.52879, 17.61576, 20.6), (131.5035, 12.61576, 27.5),
    (173.41881, 61.88803, 35.2), (186.65031, 3.96469, 36.6), (247.61184, 41.48395, 24.3),
    (143.84067, 13.54883, 26.4), (177.41898, 48.42607, 38.9), (172.43833, 22.12655, 21.3),
    (138.25535, 20.36528, 25.8), (122.8562, 8.89393, 16.8), (243.6373, 0.82164, 37.9),
    (195.77466, 3.99188, 30.9), (169.45464, 58.35207, 31.4), (232.69707, 23.06609, 35.2),
    (179.35712, 39.76087, 35.2), (182.82182, 39.40354, 24.7), (224.21274, 14.39242, 15.7),
    (210.8, 34.6846, 14.5),
]  # fmt: skip
#: Name as in our list of landmarks, place, half-width of the photograph (degrees), survey.
FAMOUS = [
    ("Andromeda Galaxy", 10.6847, 41.2688, 1.55, "CDS/P/DSS2/color"),
    ("Triangulum Galaxy", 23.4621, 30.6602, 0.52, "CDS/P/DSS2/color"),
    # The middle is the place on our map: the photograph is laid round it, and its stars too.
    ("Large Magellanic Cloud", 80.89, -69.76, 4.2, "CDS/P/DSS2/color"),
    ("Small Magellanic Cloud", 13.2, -72.8, 2.4, "CDS/P/DSS2/color"),
    ("Whirlpool Galaxy", 202.4696, 47.1953, 0.115, "CDS/P/SDSS9/color"),
    ("Pinwheel Galaxy", 210.8024, 54.3488, 0.22, "CDS/P/SDSS9/color"),
    ("Sombrero Galaxy", 189.9976, -11.6231, 0.09, "CDS/P/SDSS9/color"),
    ("Centaurus A", 201.3651, -43.0191, 0.2, "CDS/P/DSS2/color"),
]


def without_stars(image: np.ndarray, middle: float) -> np.ndarray:
    """Paints over sharp points farther out than `middle` (a share of the half-width)."""
    half = image.shape[0] / 2
    yy, xx = np.mgrid[: image.shape[0], : image.shape[1]]
    away = np.hypot(xx - half, yy - half) / half
    smooth = cv2.medianBlur(image, 13)
    sharp = (image.astype(np.int16) - smooth).max(axis=2)
    # Blue knots along the arms are young stars of the galaxy itself, and stay.
    own = (image[..., 0] > image[..., 2] + 6) & (away < 0.7)
    mask = ((sharp > 26) & (away > middle) & ~own).astype(np.uint8)
    mask = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    return cv2.inpaint(image, mask, 4, cv2.INPAINT_TELEA)


def on_black(image: np.ndarray, start: float) -> np.ndarray:
    """Takes off the brightness of the sky and fades out towards a round edge."""
    half = image.shape[0] / 2
    yy, xx = np.mgrid[: image.shape[0], : image.shape[1]]
    away = np.hypot(xx - half + 0.5, yy - half + 0.5) / half
    sky = np.median(image[away > 0.93], axis=0)
    fade = np.clip((0.99 - away) / (0.99 - start), 0, 1)
    fade = fade * fade * (3 - 2 * fade)
    return (np.clip(image - sky * 1.05, 0, 255) * fade[..., None]).astype(np.uint8)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--cache", type=Path, required=True)
    args = parser.parse_args(argv)
    source = Source(args.cache)

    tiles = []
    for i, (ra, dec, r90) in enumerate(TYPICAL):
        half = r90 * (2.1 if i < 16 else 1.75)
        ask = {
            "ra": ra,
            "dec": dec,
            "scale": round(half * 2 / SIDE, 4),
            "width": SIDE,
            "height": SIDE,
        }
        photo = source.image(f"galaxy_{i:02d}.jpg", SDSS + urllib.parse.urlencode(ask))
        tiles.append(on_black(without_stars(photo, 0.12), 0.72))
    sheet = np.vstack([np.hstack(tiles[k : k + 8]) for k in range(0, 64, 8)])
    print(f"galaxies {save(args.out / 'galaxies.webp', sheet, 82) // 1000} kB")

    famous = []
    for name, ra, dec, half, survey in FAMOUS:
        ask = {"hips": survey, "width": 512, "height": 512, "fov": 2 * half, "projection": "TAN",
               "coordsys": "icrs", "ra": ra, "dec": dec, "format": "jpg"}  # fmt: skip
        photo = source.image(
            f"famous_{name.split()[0].lower()}_{name.split()[1].lower()}.jpg",
            HIPS + urllib.parse.urlencode(ask),
        )
        cloud = "Cloud" in name
        famous.append(
            on_black(photo if cloud else without_stars(photo, 0.3), 0.55 if cloud else 0.75)
        )
    sheet = np.vstack([np.hstack(famous[k : k + 4]) for k in range(0, 8, 4)])
    print(f"famous {save(args.out / 'famous.webp', sheet, 84) // 1000} kB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
