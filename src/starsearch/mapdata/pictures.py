"""The pictures wrapped round things in the 3D view: worlds, the whole sky, the oldest light.

Study tier: SUPPORTING

Approach and trade-offs:
    Every world here is a map made from spacecraft photographs, not an artist's texture. They
    come in one layout (longitude across, latitude down, 0 degrees in the middle), which is what
    the shader expects. How a map gets its colours, its clouds and its hills is in
    `worldmaps.py`; this file says which source goes where, and checks each world against a
    natural-colour photograph. Parts nobody has photographed arrive as pure white or black,
    which on a globe looks like snow or a hole, so they are filled with the map's own average
    colour, and the share filled is written down so the page can say it.

    Earth, the Moon and Mars also come as tiles for close up (see `web/src/lib/space/gl/tiles.ts`).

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
from starsearch.mapdata.worldmaps import (
    clouds_over,
    colours_like,
    cut,
    disc_of,
    recoloured,
    ring_scan,
    save,
    slopes,
    stripe_over,
    tinted,
    to_light,
    to_screen,
)

USGS = "https://planetarymaps.usgs.gov/cgi-bin/mapserv?map=/maps/"
HIPS = "https://alasky.cds.unistra.fr/hips-image-services/hips2fits?"
GIBS = "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?"
PHOTO = "https://images-assets.nasa.gov/image/{0}/{0}~orig.jpg"
MOON = "https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/"
SUN = "https://jsoc1.stanford.edu/data/hmi/synoptic/hmi.Synoptic_Mr.2317.fits"
#: The day the clouds were photographed, near the equinox so that both poles are lit.
CLOUD_DAY = "2026-03-20"
NEXT_DAY = "2026-03-21"
CMB = (
    "https://irsa.ipac.caltech.edu/data/Planck/release_3/all-sky-maps/maps/component-maps/cmb/"
    "COM_CMB_IQU-commander_2048_R3.00_full.fits"
)
#: name: (map file, layer, pixels per side of each of its 4 x 2 parts, short name in the cache,
#: how "nobody has looked" is marked in it)
WORLDS = {
    "mercury": ("mercury/mercury_simp_cyl.map", "MESSENGER", 1024, "merc", None),
    "mars": ("mars/mars_simp_cyl.map", "MDIM21_color", 2048, "mars", None),
    "jupiter": ("jupiter/jupiter_simp_cyl.map", "CASSINI", 1024, "jup", None),
    "io": ("jupiter/io_simp_cyl.map", "SSI_VGR_color", 512, "io", None),
    "europa": ("jupiter/europa_simp_cyl.map", "GALILEO_VOYAGER", 512, "euro", "black"),
    "ganymede": ("jupiter/ganymede_simp_cyl.map", "GALILEO_VOYAGER", 512, "gany", "black"),
    "callisto": ("jupiter/callisto_simp_cyl.map", "GALILEO_VOYAGER", 512, "call", "black"),
    "enceladus": ("saturn/enceladus_simp_cyl.map", "CASSINI", 512, "ence", None),
    "triton": ("neptune/triton_simp_cyl.map", "TRITON_VOYAGER2", 512, "trit", "white"),
    "pluto": ("pluto/pluto_simp_cyl.map", "NEWHORIZONS_PLUTO_MOSAIC", 512, "plut", "white"),
    "charon": ("pluto/charon_simp_cyl.map", "NEWHORIZONS_CHARON_MOSAIC", 512, "char", "white"),
}
#: Natural-colour photographs, and the colours read off them for worlds whose map is grey:
#: dark, middling and bright ground (blue, green, red).
PHOTOS = {
    "mercury": "PIA11364", "jupiter": "PIA02873", "io": "PIA02308", "europa": "PIA19048",
    "ganymede": "PIA00716", "callisto": "PIA03456", "enceladus": "PIA06254",
    "triton": "PIA00317", "pluto": "PIA20291", "saturn": "PIA11141", "charon": "PIA19968",
}  # fmt: skip
TINTS = {
    "mercury": [(62, 68, 74), (105, 114, 122), (178, 188, 196)],
    "europa": [(66, 88, 120), (166, 184, 196), (230, 236, 238)],
    "ganymede": [(58, 70, 82), (104, 121, 134), (192, 206, 214)],
    "callisto": [(42, 50, 58), (75, 88, 100), (182, 196, 205)],
    "enceladus": [(190, 184, 176), (228, 226, 222), (250, 250, 250)],
    "triton": [(112, 122, 140), (168, 180, 196), (216, 226, 236)],
    "pluto": [(32, 42, 66), (122, 148, 178), (200, 222, 238)],
    "charon": [(66, 70, 78), (120, 124, 130), (178, 184, 190)],
}
#: Mars's map is stretched for geologists. Three places whose true colour is well known, as they
#: are in the map and as rover and orbiter cameras see them (blue, green, red).
MARS_COLOURS = [
    ((80, 95, 150), (88, 144, 206)),
    ((82, 66, 80), (62, 80, 106)),
    ((250, 250, 250), (240, 242, 244)),
]
#: Saturn's rings: sharp edges in each scan (share of its width, kilometres from the centre).
RINGS_LIT = [
    (0.0945, 74658),
    (0.336, 91975),
    (0.66823, 117507),
    (0.91234, 136780),
    (0.95976, 140180),
]
RINGS_BEHIND = [
    (0.04089, 74658),
    (0.28456, 91975),
    (0.64197, 117507),
    (0.91229, 136780),
    (0.96433, 140180),
]
RINGS_KM = (74000.0, 141000.0)
#: The oldest light: half the range shown, in kelvin (300 millionths of a degree).
CMB_RANGE_K = 300e-6
CREDITS = [
    "Maps of Mercury, Mars, Jupiter, Pluto, Charon and the moons: US Geological Survey "
    "Astrogeology Science Center, from NASA's MESSENGER, Viking, Cassini, Galileo, Voyager and "
    "New Horizons missions.",
    "Earth: NASA Blue Marble Next Generation, city lights (VIIRS Black Marble 2016) and the "
    f"clouds of {CLOUD_DAY} (VIIRS on NOAA-20 and NOAA-21), from NASA's Global Imagery Browse "
    "Services, part of the Earth Science Data and Information System (ESDIS).",
    "The Moon: NASA's Scientific Visualization Studio CGI Moon Kit (Lunar Reconnaissance "
    "Orbiter camera and laser altimeter).",
    "Heights of Mars and Mercury: Mars Global Surveyor laser altimeter and MESSENGER (NASA, "
    "USGS), served by CDS, Strasbourg.",
    "Natural colours: NASA/JPL Photojournal "
    + ", ".join(sorted(PHOTOS.values()))
    + ". Saturn's rings: PIA08389 and PIA11142 (NASA/JPL/Space Science Institute).",
    "The Sun's spots: magnetic map 2317 (courtesy of NASA/SDO and the HMI science team).",
    "The whole sky: colour map of Gaia DR3 (ESA/Gaia/DPAC) made by CDS, CNRS and the University "
    "of Strasbourg, Open Database Licence 1.0.",
    "The oldest light: Planck 2018 Commander map (ESA and the Planck Collaboration), from "
    "NASA/IPAC Infrared Science Archive.",
]


def usgs_url(map_file: str, layer: str, box: tuple[float, ...], size: int) -> str:
    ask = {
        "SERVICE": "WMS", "VERSION": "1.1.1", "REQUEST": "GetMap", "LAYERS": layer, "STYLES": "",
        "SRS": "EPSG:4326", "BBOX": ",".join(f"{x:g}" for x in box), "WIDTH": size, "HEIGHT": size,
        "FORMAT": "image/png",
    }  # fmt: skip
    return f"{USGS}{map_file}&{urllib.parse.urlencode(ask)}"


def gibs_url(layer: str, box: tuple[float, ...], size: int, day: str | None = None) -> str:
    ask = {
        "SERVICE": "WMS", "VERSION": "1.1.1", "REQUEST": "GetMap", "LAYERS": layer, "STYLES": "",
        "SRS": "EPSG:4326", "BBOX": ",".join(f"{x:g}" for x in box), "WIDTH": size, "HEIGHT": size,
        "FORMAT": "image/jpeg", **({"TIME": day} if day else {}),
    }  # fmt: skip
    return GIBS + urllib.parse.urlencode(ask)


def heights_url(survey: str, width: int) -> str:
    step = 360.0 / width
    wcs = {
        "NAXIS": 2, "NAXIS1": width, "NAXIS2": width // 2, "WCSAXES": 2,
        "CRPIX1": width / 2 + 0.5, "CRPIX2": width / 4 + 0.5, "CDELT1": step, "CDELT2": step,
        "CUNIT1": "deg", "CUNIT2": "deg", "CTYPE1": "RA---CAR", "CTYPE2": "DEC--CAR",
        "CRVAL1": 0.0, "CRVAL2": 0.0,
    }  # fmt: skip
    return HIPS + urllib.parse.urlencode({"hips": survey, "wcs": json.dumps(wcs), "format": "fits"})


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


class Source:
    """Files as they came from the archives, kept in a folder so a second run asks for nothing."""

    def __init__(self, folder: Path) -> None:
        self.folder = folder
        folder.mkdir(parents=True, exist_ok=True)

    def file(self, name: str, url: str) -> Path:
        path = self.folder / name
        if not path.exists():
            path.write_bytes(fetch(url, timeout=900, retries=2, max_bytes=2_000_000_000)[1])
        return path

    def image(self, name: str, url: str) -> np.ndarray:
        return picture(self.file(name, url).read_bytes())

    def mosaic(self, name: str, across: int, make: object, ending: str) -> np.ndarray:
        """A world map asked for in square parts, `across` by half of that."""
        step = 360 / across
        rows = []
        for j in range(across // 2):
            top = 90 - step * j
            row = []
            for i in range(across):
                left = -180 + step * i
                url = make((left, top - step, left + step, top))  # type: ignore[operator]
                row.append(self.image(f"{name}_{i}_{j}.{ending}", url))
            rows.append(np.hstack(row))
        return np.vstack(rows)

    def heights(self, name: str, survey: str) -> np.ndarray:
        """Heights in metres, north at the top."""
        from astropy.io import fits

        with fits.open(self.file(name, heights_url(survey, 4096))) as hdus:
            return np.flipud(np.asarray(hdus[0].data, dtype=np.float32))


def shrunk(image: np.ndarray, width: int) -> np.ndarray:
    return cv2.resize(
        image, (width, image.shape[0] * width // image.shape[1]), interpolation=cv2.INTER_AREA
    )


class Output:
    def __init__(self, folder: Path) -> None:
        self.folder = folder

    def one(self, name: str, image: np.ndarray, quality: int) -> None:
        size = save(self.folder / f"{name}.webp", image, quality)
        print(f"{name:16} {image.shape[1]}x{image.shape[0]} {size // 1000} kB", flush=True)

    def tiles(self, name: str, image: np.ndarray, across: int, quality: int) -> None:
        total = sum(
            save(self.folder / "tiles" / name / f"{i}_{j}.webp", part, quality)
            for (i, j), part in cut(image, across, across // 2).items()
        )
        print(f"{name:16} {across}x{across // 2} tiles {total // 1000} kB", flush=True)


def earth(source: Source, out: Output) -> None:
    ground = source.mosaic("bm", 8, lambda b: gibs_url("BlueMarble_NextGeneration", b, 2048), "jpg")
    out.tiles("earth", ground, 16, 72)
    small_ground = shrunk(ground, 2048)
    out.one("earth", shrunk(ground, 4096), 80)
    out.one("earth_small", small_ground, 80)

    # Two satellites, the same day: where one looks into the Sun's reflection, the other does not.
    day = "_CorrectedReflectance_TrueColor"
    photos = [source.mosaic(name, 8, lambda b, s=sat: gibs_url(s + day, b, 2048, CLOUD_DAY), "jpg")
              for name, sat in (("cl", "VIIRS_NOAA20"), ("cm", "VIIRS_NOAA21"))]  # fmt: skip
    # A day of photographs starts and ends at the date line, so its two ends are a day apart. The
    # last 40 degrees before the line turn into the next day's, which do join on to the other side.
    part = photos[0].shape[1] // 8
    fade = np.clip((np.arange(part) / part * 45 - 5) / 34, 0, 1).astype(np.float32)[None, :, None]
    for photo, name, sat in zip(
        photos, ("cln", "cmn"), ("VIIRS_NOAA20", "VIIRS_NOAA21"), strict=True
    ):
        for j in range(4):
            box = (135, 45 - 45 * j, 180, 90 - 45 * j)
            after = source.image(f"{name}_7_{j}.jpg", gibs_url(sat + day, box, 2048, NEXT_DAY))
            here = photo[j * part : (j + 1) * part, -part:]
            here[:] = np.clip(here * (1 - fade) + after * fade + 0.5, 0, 255).astype(np.uint8)
    small = [shrunk(p, 2048) for p in photos]
    floors = [stripe_over(p, small_ground) for p in small]
    missing = [cv2.dilate((p.max(axis=2) < 6).astype(np.float32), np.ones((3, 3))) for p in small]
    faults = [
        cv2.GaussianBlur(f + 2 * m, (31, 31), 0) for f, m in zip(floors, missing, strict=True)
    ]
    first = np.clip((faults[1] - faults[0]) * 12 + 0.5, 0, 1)
    part = ground.shape[0] // 8
    bands = []
    for top in range(0, ground.shape[0], part):  # in bands, because the whole map needs 10 GB
        rows = slice(top, top + part)
        little = slice(top // 8, (top + part) // 8)
        a, b = (
            clouds_over(p[rows], ground[rows], f[little])
            for p, f in zip(photos, floors, strict=True)
        )
        w = cv2.resize(first[little], a.shape[::-1], interpolation=cv2.INTER_LINEAR)
        bands.append((np.sqrt(a * w + b * (1 - w)) * 255 + 0.5).astype(np.uint8))
    clouds = np.vstack(bands)
    # Neither saw the last few degrees round the poles, which were in twilight.
    blind = (np.minimum(*missing) > 0).mean(axis=1) > 0.3
    for order in (range(len(blind)), range(len(blind) - 1, -1, -1)):
        good = next(i for i in order if not blind[i])
        last = clouds[8 * good : 8 * good + 8].astype(np.float32).mean(axis=0)
        gone = [i for i in order if (i < good) == (order[0] < good) and i != good]
        for step, i in enumerate(reversed(gone)):  # towards the pole, where all longitudes meet
            share = min(1.0, step / 24)
            clouds[8 * i : 8 * i + 8] = last * (1 - share) + last.mean() * share
    # A breath of blur first: the finest specks cost half the bytes and no eye finds them.
    out.tiles("clouds", cv2.GaussianBlur(clouds, (0, 0), 0.8), 16, 26)
    out.one("clouds", shrunk(clouds, 4096), 70)
    out.one("clouds_small", shrunk(clouds, 2048), 70)

    night = source.mosaic(
        "night", 4, lambda b: gibs_url("VIIRS_Black_Marble", b, 2048, "2016-01-01"), "jpg"
    )
    # The picture has a blue wash over land. City light is what is redder than that.
    light = np.clip(to_light(night[..., 2]) - 0.75 * to_light(night[..., 0]) - 0.004, 0, 1)
    out.one("night", shrunk(to_screen(light * 3), 4096), 74)


def moon(source: Source, out: Output) -> None:
    colour = source.image("moon8k.tif", MOON + "lroc_color_poles_8k.tif")
    out.tiles("moon", colour, 8, 74)
    out.one("moon", shrunk(colour, 4096), 78)
    out.one("moon_small", shrunk(colour, 2048), 78)
    body = source.file("moon_dem.tif", MOON + "ldem_16_uint.tif").read_bytes()
    raw = cv2.imdecode(np.frombuffer(body, np.uint8),
                       cv2.IMREAD_UNCHANGED)  # fmt: skip
    hills(out, "moon", raw.astype(np.float32) * 0.5, 1_737_400, 0.7, tiles=8)  # half-metre steps


def hills(
    out: Output, name: str, height_m: np.ndarray, radius_m: float, steepest: float, tiles: int = 0
) -> None:
    out.one(
        f"{name}_relief",
        slopes(
            cv2.resize(height_m, (2048, 1024), interpolation=cv2.INTER_AREA), radius_m, steepest
        ),
        72,
    )
    if tiles == 0:
        return
    full = slopes(height_m, radius_m, steepest)
    half = full.shape[0] // 2
    east, north = (cut(part, tiles, tiles // 2) for part in (full[:half], full[half:]))
    into = out.folder / "tiles" / f"{name}_relief"
    total = sum(save(into / f"{i}_{j}.webp", np.vstack([east[i, j], north[i, j]]), 40)
                for i, j in east)  # fmt: skip
    print(f"{name}_relief tiles {total // 1000} kB", flush=True)


def worlds(source: Source, out: Output) -> dict[str, dict[str, float]]:
    notes = {}
    for name, (map_file, layer, size, short, mark) in WORLDS.items():
        full = source.mosaic(
            short, 4, lambda b, m=map_file, y=layer, n=size: usgs_url(m, y, b, n), "png"
        )
        bare = unseen(full, mark)
        notes[name] = {"unseen_share": round(float(bare.mean()), 3)}
        if name == "mars":
            image = recoloured(full, MARS_COLOURS)
        elif name in TINTS:
            image = tinted(cv2.cvtColor(full, cv2.COLOR_BGR2GRAY), bare, TINTS[name])
        else:
            photo = source.image(f"photo_{name}.jpg", PHOTO.format(PHOTOS[name]))
            image = colours_like(full, disc_of(photo), 1.0 if name == "io" else 0.6)
        image = filled(image, bare)
        if name == "mars":
            out.tiles("mars", image, 8, 74)
            out.one("mars_small", shrunk(image, 2048), 78)
            image = shrunk(image, 4096)
        out.one(name, image, 78)
    hills(
        out,
        "mars",
        source.heights("mola.fits", "CDS/P/Mars/MGS-MOLA-DEM"),
        3_389_500,
        0.35,
        tiles=8,
    )
    hills(out, "mercury", source.heights("mercdem.fits", "CDS/P/Mercury/DEM-665m"), 2_439_400, 0.5)
    return notes


def saturn(source: Source, out: Output) -> None:
    """The ball in bands, from the middle line of a photograph, and the rings from two scans."""
    photo = source.image("photo_saturn.jpg", PHOTO.format(PHOTOS["saturn"]))
    out.one("saturn", saturn_bands(photo), 90)
    lit = ring_scan(
        source.image("rings2.jpg", PHOTO.format("PIA11142")), RINGS_LIT, *RINGS_KM, 2048
    )
    behind = ring_scan(
        source.image("rings.jpg", PHOTO.format("PIA08389")), RINGS_BEHIND, *RINGS_KM, 2048
    )
    # How solid: a ring that sends back more light hides more. Tuned so that the dense B ring
    # hides nearly everything and the C ring a fifth, as starlight passing through them shows.
    bright = to_light(lit).max(axis=1)
    solid = np.clip((bright / 0.62) ** 1.6, 0, 1)
    rows = [lit, behind, np.repeat(to_screen(solid)[:, None], 3, axis=1), np.zeros_like(lit)]
    # Thirty-two equal rows each, so that smaller copies of the picture stay apart.
    out.one("rings", np.repeat(np.stack(rows), 32, axis=0), 101)


#: Saturn in PIA11141: middle (x, y) and half-width in pixels of the 1920-wide picture, fitted to
#: its bright edge; how flat it looks; and Cassini's latitude, from how open the rings are.
SATURN_IN_PHOTO = (946.5, 471.3, 368.6, 0.885, -6.2)


def saturn_bands(photo: np.ndarray) -> np.ndarray:
    """The colour of each latitude. Its bands hardly change with longitude, so one line does."""
    x0, y0, size, flat, seen_from = SATURN_IN_PHOTO
    tilt = np.radians(seen_from)
    lat = np.radians(90 - (np.arange(512) + 0.5) / 512 * 180)
    round_lat = np.arctan(np.tan(lat) / flat)  # latitude on the ball it would be if it were round
    light = to_light(photo)
    colours = np.full((512, 3), np.nan)
    for i, beta in enumerate(round_lat):
        found = []
        for lon in np.radians(np.arange(6, 44, 1.0)):  # why these: the best lit, away from the edge
            towards = np.cos(beta) * np.cos(lon) * np.cos(tilt) + flat * np.sin(beta) * np.sin(tilt)
            y = y0 - size * (
                flat * np.sin(beta) * np.cos(tilt) - np.cos(beta) * np.cos(lon) * np.sin(tilt)
            )
            x = x0 + size * np.cos(beta) * np.sin(lon)
            if towards > 0.18 and not 366 < y < 442:  # behind the rings and their shadow
                found.append(light[round(y), round(x)] / towards**0.55)
        if len(found) > 10:
            colours[i] = np.median(found, axis=0)
    # Nearer the poles the photograph sees only the dim edge; the last good colour is carried on.
    known = np.isfinite(colours[:, 0]) & (np.abs(np.degrees(lat)) < 62)
    rows = np.arange(512)
    colours = np.stack([np.interp(rows, rows[known], colours[known, c]) for c in range(3)], axis=1)
    return np.repeat(to_screen(colours)[:, None], 1024, axis=1)


def sun(source: Source, out: Output) -> None:
    """How strong the magnetic field is: dark spots and bright patches both follow it."""
    from astropy.io import fits

    with fits.open(source.file("hmi.fits", SUN)) as hdus:
        field = next(np.asarray(h.data, dtype=np.float32) for h in hdus if h.data is not None)
    field = np.nan_to_num(np.abs(np.flipud(field)))
    # Its rows are even in the sine of latitude; ours are even in latitude.
    lat = np.pi / 2 - (np.arange(2048) + 0.5) / 2048 * np.pi
    rows = ((1 - np.sin(lat)) / 2 * field.shape[0] - 0.5).astype(np.float32)
    cols = ((np.arange(4096) + 0.5) / 4096 * field.shape[1] - 0.5).astype(np.float32)
    # Its left edge is longitude 0. Ours is longitude -180.
    cols = (cols + field.shape[1] / 2) % field.shape[1]
    grid = np.meshgrid(cols, rows)
    even = cv2.remap(
        field,
        grid[0].astype(np.float32),
        grid[1].astype(np.float32),
        cv2.INTER_LINEAR,
        borderMode=cv2.BORDER_WRAP,
    )
    out.one("sun_field", (np.sqrt(np.clip(even / 1600, 0, 1)) * 255 + 0.5).astype(np.uint8), 80)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument(
        "--only", nargs="*", default=["earth", "moon", "worlds", "saturn", "sun", "sky"]
    )
    args = parser.parse_args(argv)
    source, out = Source(args.cache), Output(args.out)
    noted = args.out / "pictures.json"
    notes = json.loads(noted.read_text("utf-8"))["worlds"] if noted.exists() else {}
    for part in args.only:
        if part == "sky":
            sky = source.image("gaia.png", gaia_url(4096))
            out.one("sky", sky, 62)
            out.one("sky_small", shrunk(sky, 2048), 70)
            out.one("oldest_light", oldest_light(source.file("commander.fits", CMB), 2048), 80)
        elif part == "worlds":
            notes = worlds(source, out)
        else:
            {"earth": earth, "moon": moon, "saturn": saturn, "sun": sun}[part](source, out)
    noted.write_text(
        json.dumps({"format": "star-search-pictures", "version": 2, "worlds": notes,
                    "clouds": CLOUD_DAY, "credits": CREDITS}, indent=1) + "\n",
        encoding="utf-8",
    )  # fmt: skip
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
