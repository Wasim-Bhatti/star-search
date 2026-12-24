"""The pictures wrapped round things in the 3D view: worlds, the whole sky, the oldest light.

Study tier: SUPPORTING

Approach and trade-offs:
    Every world here is a map made from spacecraft photographs, served by the US Geological
    Survey, not an artist's texture. They come in one layout (longitude across, latitude down,
    0 degrees in the middle), which is what the shader expects. We change as little as we can:
    the size, the file format (WebP, about a tenth of the bytes), and the parts nobody has
    photographed. Those arrive as pure white or black, which on a globe looks like snow or a
    hole, so they are filled with the map's own average colour and softened at the edge, and
    the share filled is written down so the page can say it.

    The sky is Gaia's: the colour and brightness of 1.8 billion stars added up in each
    direction. It is only true for somebody near the Sun, so the view fades it out as you
    leave. The oldest light is Planck's temperature map, stored as plain grey numbers (128 is
    the average, one step is 300/127 millionths of a degree); the shader gives it colour.

    Venus and Titan are left out on purpose: seen by eye both are wrapped in cloud, so the
    radar and infra-red maps of their ground would show something nobody could see.
"""

from __future__ import annotations

import argparse
import json
import urllib.parse
from pathlib import Path

import cv2
import numpy as np

from starsearch.data.http import fetch
from starsearch.mapdata.build import keeper

USGS = "https://planetarymaps.usgs.gov/cgi-bin/mapserv?map=/maps/"
HIPS = "https://alasky.cds.unistra.fr/hips-image-services/hips2fits?"
GLOBE = "https://raw.githubusercontent.com/vasturiano/three-globe/v2.45.7/example/"
CMB = (
    "https://irsa.ipac.caltech.edu/data/Planck/release_3/all-sky-maps/maps/component-maps/cmb/"
    "COM_CMB_IQU-commander_2048_R3.00_full.fits"
)
#: name: (map file, layer, width kept, how "nobody has looked" is marked in it)
WORLDS = {
    "mercury": ("mercury/mercury_simp_cyl.map", "MESSENGER", 2048, None),
    "moon": ("earth/moon_simp_cyl.map", "LROC_WAC", 2048, None),
    "mars": ("mars/mars_simp_cyl.map", "MDIM21_color", 2048, None),
    "jupiter": ("jupiter/jupiter_simp_cyl.map", "CASSINI", 2048, None),
    "saturn": ("saturn/saturn_simp_cyl.map", "CASSINI", 1024, None),
    "io": ("jupiter/io_simp_cyl.map", "SSI_VGR_color", 1024, None),
    "europa": ("jupiter/europa_simp_cyl.map", "GALILEO_VOYAGER", 1024, "black"),
    "ganymede": ("jupiter/ganymede_simp_cyl.map", "GALILEO_VOYAGER", 1024, "black"),
    "callisto": ("jupiter/callisto_simp_cyl.map", "GALILEO_VOYAGER", 1024, "black"),
    "enceladus": ("saturn/enceladus_simp_cyl.map", "CASSINI", 1024, None),
    "triton": ("neptune/triton_simp_cyl.map", "TRITON_VOYAGER2", 1024, "white"),
    "pluto": ("pluto/pluto_simp_cyl.map", "NEWHORIZONS_PLUTO_MOSAIC", 1024, "white"),
}
#: The oldest light: half the range shown, in kelvin (300 millionths of a degree).
CMB_RANGE_K = 300e-6
CREDITS = [
    "Maps of Mercury, the Moon, Mars, Jupiter, Saturn, Pluto and the moons: US Geological Survey "
    "Astrogeology Science Center, from NASA's MESSENGER, Lunar Reconnaissance Orbiter, Viking, "
    "Cassini, Galileo, Voyager and New Horizons missions.",
    "Earth: NASA Visible Earth (Blue Marble, city lights, clouds), copies from three-globe.",
    "The whole sky: colour map of Gaia DR3 (ESA/Gaia/DPAC) made by CDS, CNRS and the University "
    "of Strasbourg, Open Database Licence 1.0.",
    "The oldest light: Planck 2018 Commander map (ESA and the Planck Collaboration), from "
    "NASA/IPAC Infrared Science Archive.",
]


def usgs_url(map_file: str, layer: str, width: int) -> str:
    ask = {
        "SERVICE": "WMS", "VERSION": "1.1.1", "REQUEST": "GetMap", "LAYERS": layer, "STYLES": "",
        "SRS": "EPSG:4326", "BBOX": "-180,-90,180,90", "WIDTH": width, "HEIGHT": width // 2,
        "FORMAT": "image/png",
    }  # fmt: skip
    return f"{USGS}{map_file}&{urllib.parse.urlencode(ask)}"


def gaia_url(width: int) -> str:
    """The sky with the Milky Way's centre in the middle and longitude growing to the left."""
    step = 360.0 / width
    wcs = {
        "NAXIS": 2, "NAXIS1": width, "NAXIS2": width // 2, "WCSAXES": 2,
        "CRPIX1": width / 2 + 0.5, "CRPIX2": width / 4 + 0.5, "CDELT1": -step, "CDELT2": step,
        "CUNIT1": "deg", "CUNIT2": "deg", "CTYPE1": "GLON-CAR", "CTYPE2": "GLAT-CAR",
        "CRVAL1": 0.0, "CRVAL2": 0.0,
    }  # fmt: skip
    ask = {
        "hips": "CDS/P/DM/flux-color-Rp-G-Bp/I/355/gaiadr3", "wcs": json.dumps(wcs), "format": "png"
    }  # fmt: skip
    return HIPS + urllib.parse.urlencode(ask)


def picture(data: bytes) -> np.ndarray:
    image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError("the server did not send a picture")
    return image


def unseen(image: np.ndarray, mark: str | None) -> np.ndarray:
    """Where nobody has looked: big patches of pure white or black, not small bright spots."""
    if mark is None:
        return np.zeros(image.shape[:2], bool)
    bare = (image.min(axis=2) > 250) if mark == "white" else (image.max(axis=2) < 6)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(bare.astype(np.uint8))
    big = [i for i in range(1, count) if stats[i, cv2.CC_STAT_AREA] > bare.size / 1500]
    return np.isin(labels, big)


def filled(image: np.ndarray, bare: np.ndarray) -> np.ndarray:
    """The bare parts in the map's own average colour, meeting the rest softly."""
    if not bare.any():
        return image
    average = image[~bare].mean(axis=0)
    size = image.shape[1] // 40 | 1
    grown = cv2.dilate(bare.astype(np.float32), np.ones((size // 3 | 1, size // 3 | 1)))
    soft = np.maximum(cv2.GaussianBlur(grown, (size, size), 0), bare)[..., None]
    return (image * (1 - soft) + average * soft).round().astype(np.uint8)


def oldest_light(path: Path, width: int) -> np.ndarray:
    """Planck's map in our layout, as grey numbers. Averaged down first, so no pixel is lost."""
    from astropy.io import fits  # why here: only this picture needs these two
    from astropy_healpix import HEALPix

    with fits.open(path, memmap=True) as hdus:
        table = hdus[1]
        side, order = table.header["NSIDE"], table.header["ORDERING"]
        if order != "NESTED":
            raise ValueError("expected the pixels in nested order")
        kelvin = np.asarray(table.data.field(0), dtype=np.float32).ravel()
    small = 256
    # In nested order the pixels of one coarse pixel sit side by side, so averaging is a reshape.
    kelvin = kelvin.reshape(-1, (side // small) ** 2).mean(axis=1)
    lon = 180.0 - (np.arange(width) + 0.5) * 360.0 / width
    lat = 90.0 - (np.arange(width // 2) + 0.5) * 360.0 / width
    from astropy import units as u

    grid_l, grid_b = np.meshgrid(lon % 360.0, lat)
    values = HEALPix(small, order="nested").interpolate_bilinear_lonlat(
        grid_l.ravel() * u.deg, grid_b.ravel() * u.deg, kelvin
    )
    return (
        np.clip(np.round(128 + values / CMB_RANGE_K * 127), 0, 255)
        .astype(np.uint8)
        .reshape(width // 2, width)
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--cache", type=Path, required=True)
    args = parser.parse_args(argv)
    keep = keeper(args.cache)
    args.out.mkdir(parents=True, exist_ok=True)

    def get(name: str, url: str) -> np.ndarray:
        return picture(keep(name, lambda: fetch(url, timeout=300, retries=2)[1]))

    def save(name: str, image: np.ndarray, quality: int) -> None:
        file = args.out / f"{name}.webp"
        cv2.imwrite(str(file), image, [cv2.IMWRITE_WEBP_QUALITY, quality])
        print(f"{name:12} {image.shape[1]}x{image.shape[0]} {file.stat().st_size // 1000} kB")

    notes = {}
    for name, (map_file, layer, width, mark) in WORLDS.items():
        full = get(name, usgs_url(map_file, layer, 2048))
        bare = unseen(full, mark)
        notes[name] = {"unseen_share": round(float(bare.mean()), 3)}
        image = filled(full, bare)
        if width != 2048:
            image = cv2.resize(image, (width, width // 2), interpolation=cv2.INTER_AREA)
        save(name, image, 78)

    day = get("earth_day", GLOBE + "img/earth-blue-marble.jpg")
    save("earth", cv2.resize(day, (2048, 1024), interpolation=cv2.INTER_AREA), 80)
    night = get("earth_night", GLOBE + "img/earth-night.jpg").astype(np.float32)
    # why: the night picture has a blue wash over land; city light is where red outshines it.
    lights = np.clip((night[..., 2] - 0.35 * night[..., 0]) * 2.2, 0, 255)
    raw = keep(
        "earth_clouds", lambda: fetch(GLOBE + "clouds/clouds.png", timeout=300, retries=2)[1]
    )
    clouds = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_UNCHANGED)
    cover = clouds[..., 3] if clouds.shape[2] == 4 else clouds[..., 0]
    water = get("earth_water", GLOBE + "img/earth-water.png")[..., 0]
    parts = [cv2.resize(x.astype(np.uint8), (2048, 1024), interpolation=cv2.INTER_AREA)
             for x in (water, cover, lights)]  # fmt: skip
    save("earth_more", cv2.merge(parts), 78)  # red: city lights, green: cloud, blue: water

    sky = get("gaia", gaia_url(4096))
    save("sky", cv2.resize(sky, (4096, 2048)), 62)
    save("sky_small", cv2.resize(sky, (2048, 1024), interpolation=cv2.INTER_AREA), 70)

    planck = args.cache / "commander.fits"
    if not planck.exists():
        planck.write_bytes(fetch(CMB, timeout=1800, retries=2, max_bytes=2_000_000_000)[1])
    save("oldest_light", oldest_light(planck, 2048), 80)
    (args.out / "pictures.json").write_text(
        json.dumps({"format": "star-search-pictures", "version": 1, "worlds": notes,
                    "credits": CREDITS}, indent=1) + "\n",
        encoding="utf-8",
    )  # fmt: skip
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
