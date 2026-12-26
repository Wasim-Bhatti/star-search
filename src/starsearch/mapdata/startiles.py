"""Two million stars, cut into cubes of space, so that the 3D view loads only what it can show.

Study tier: SUPPORTING

Approach and trade-offs:
    A tree of cubes (an octree) with the Sun in its middle. The biggest cube holds the 8,192
    truly brightest stars of all. What is left goes to its eight halves-by-halves-by-halves,
    each of which again keeps its own 8,192 brightest, and so on. So every cube is fainter
    than the one around it. From far away the big cubes are enough, because the stars left
    out are the ones too faint to see from there; coming near, the small cubes fill in the
    rest. The view can also draw only the front part of a file, since the brightest are first.

    Which stars: all that Gaia sees brighter than magnitude 11.5 with a distance good to a
    tenth, and every star of the Gaia Catalogue of Nearby Stars (326 light years), however
    faint. Two simple cuts, so that what is missing can be said in one sentence: far from the
    Sun, small faint stars are absent, though there are far more of them than of the others.

    Brightness is in V, the band an eye sees by, worked out from Gaia's G and its colour with
    ESA's published relation. No dust is taken out: seen from the Sun each star is exactly as
    bright as in our sky. Heat comes from the colour alone (see ``heat_table``), so a star
    behind dust is taken for a slightly cooler one. For a dot of light that is the right
    colour to draw; for a statement about the star it is a rough one, and the card says so.

    A distance is one over the parallax. That is only fair while the error is small, which is
    why the cut stands at a tenth: there, the average error it adds is about one percent.
"""

from __future__ import annotations

import argparse
import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from astropy import units as u
from astropy.coordinates import SkyCoord
from astropy.time import Time
from scipy.spatial import cKDTree

from starsearch.data import gaiastars, vizier
from starsearch.mapdata.build import keeper
from starsearch.mapdata.space import direction

LY_PER_PC = 3.261563777
#: Half the edge of the biggest cube, in light years.
HALF = 32768.0
#: Stars per cube, and how small a remainder may stay in its parent rather than make a file.
ROOM = 8192
#: The deepest level: a cube 4 light years wide. Nothing we have is crowded enough to need more.
DEEPEST = 14
FAINTEST_G = 11.5
#: Distances are kept when the parallax is at least this many times its error.
SURE = 10.0
LOG_NEAR, LOG_FAR = 1.0, 5.0
LOG_COOL, LOG_HOT = np.log10(2000.0), np.log10(50000.0)
STAR = np.dtype([("l", "<u2"), ("b", "<u2"), ("d", "<u2"), ("m", "u1"), ("t", "u1")])
IDENTITY = np.dtype([("id", "<u8"), ("g", "<u2"), ("err", "u1"), ("flags", "u1")])
#: When our own list's places are for, and Gaia's; and how far apart a match may be ("").
OWN_YEAR, GAIA_YEAR, WIDEST = 2000.0, 2016.0, 30.0
HEAT_GUESSED, HAS_PLANET, MAYBE_TWO = 1, 2, 4
#: G - V from the colour BP - RP, and the colours it holds for (Gaia DR3 documentation,
#: tables 5.9 and 5.10; Riello and others 2021). It scatters by 0.03 magnitudes.
G_MINUS_V = (-0.02704, 0.01424, -0.2156, 0.01426)
COLOURS = (-0.5, 5.0)
EDGES = [-5, 7.5, 8.5, 9.0, 9.25, 9.5, 9.75]
EDGES += [round(10 + 0.1 * i, 2) for i in range(10)] + [round(11 + 0.05 * i, 2) for i in range(11)]

RELEASES = {"gaiadr3": "Gaia Data Release 3", "gaiadr4": "Gaia Data Release 4"}


@dataclass
class Stars:
    """One row per star; every column is an array of the same length."""

    id: np.ndarray
    l: np.ndarray  # noqa: E741  (galactic longitude, its usual name)
    b: np.ndarray
    ly: np.ndarray
    error: np.ndarray  # of the distance, as a share of it
    g: np.ndarray
    colour: np.ndarray  # BP - RP, NaN where Gaia has none
    flags: np.ndarray

    def pick(self, which: np.ndarray) -> Stars:
        return Stars(**{k: v[which] for k, v in vars(self).items()})

    def __len__(self) -> int:
        return len(self.id)


def joined(first: Stars, second: Stars) -> Stars:
    """Both lists, with a star that is in both taken from the first."""
    new = ~np.isin(second.id, first.id)
    b = vars(second.pick(new))
    return Stars(**{k: np.concatenate([v, b[k]]) for k, v in vars(first).items()})


def visual(g: np.ndarray, colour: np.ndarray) -> np.ndarray:
    """V from G. A star with no colour keeps G, which for a star like the Sun is 0.15 too bright."""
    c = np.clip(np.where(np.isfinite(colour), colour, 0.0), *COLOURS)
    shift = G_MINUS_V[0] + c * (G_MINUS_V[1] + c * (G_MINUS_V[2] + c * G_MINUS_V[3]))
    return np.where(np.isfinite(colour), g - shift, g)


def absolute(v: np.ndarray, ly: np.ndarray) -> np.ndarray:
    return v - 5 * np.log10(ly / LY_PER_PC / 10)


def heat_table(colour: np.ndarray, kelvin: np.ndarray, step: float = 0.05, least: int = 25):
    """The usual temperature at each colour: the middle value of nearby stars, never rising
    towards the red. Returns two arrays to interpolate between."""
    ok = np.isfinite(colour) & np.isfinite(kelvin)
    bins = np.round(colour[ok] / step).astype(int)
    order = np.argsort(bins, kind="stable")
    names, starts, counts = np.unique(bins[order], return_index=True, return_counts=True)
    sorted_k = kelvin[ok][order]
    rows = [
        (n * step, float(np.median(sorted_k[s : s + c])))
        for n, s, c in zip(names, starts, counts, strict=True)
        if c >= least
    ]
    if len(rows) < 10:
        raise ValueError("too few stars to say how colour and heat go together")
    at, usual = np.array(rows).T
    return at, np.minimum.accumulate(usual)


def heat(colour: np.ndarray, table) -> np.ndarray:
    """Kelvin from a colour; NaN where there is no colour."""
    return np.where(np.isfinite(colour), np.interp(np.nan_to_num(colour), *table), np.nan)


def encode(stars: Stars, magnitude: np.ndarray, kelvin: np.ndarray) -> tuple[np.ndarray, ...]:
    """The two files' rows, in the order given."""
    log = np.log10(stars.ly)
    if len(stars) and not (LOG_NEAR <= log.min() and log.max() <= LOG_FAR):
        raise ValueError("a star is nearer or farther than the file can say")
    if not (np.isfinite(magnitude).all() and np.isfinite(stars.l + stars.b).all()):
        raise ValueError("every star needs a place and a brightness")
    rows = np.zeros(len(stars), STAR)
    rows["l"] = np.floor((stars.l % 360) / 360 * 65536).astype(np.int64) % 65536
    rows["b"] = np.round((stars.b + 90) / 180 * 65535)
    rows["d"] = np.round((log - LOG_NEAR) / (LOG_FAR - LOG_NEAR) * 65535)
    rows["m"] = np.round(np.clip((magnitude + 10) / 25, 0, 1) * 255)
    known = np.isfinite(kelvin)
    share = (np.log10(np.where(known, kelvin, 5000)) - LOG_COOL) / (LOG_HOT - LOG_COOL)
    # why from 1: 0 is kept for "nobody measured this star's colour".
    rows["t"] = np.where(known, np.clip(np.round(share * 255), 1, 255), 0)
    who = np.zeros(len(stars), IDENTITY)
    who["id"], who["flags"] = stars.id, stars.flags
    who["g"] = np.round(np.clip(stars.g, 0, 65) * 1000)
    who["err"] = np.ceil(np.clip(stars.error * 100, 1, 255))
    return rows, who


def decode(rows: np.ndarray) -> dict[str, np.ndarray]:
    """What the page reads out of a tile, for tests and checks."""
    t = rows["t"].astype(float)
    return {
        "l": (rows["l"] + 0.5) / 65536 * 360,
        "b": rows["b"] / 65535 * 180 - 90,
        "ly": 10 ** (LOG_NEAR + rows["d"] / 65535 * (LOG_FAR - LOG_NEAR)),
        "magnitude": rows["m"] / 255 * 25 - 10,
        "kelvin": np.where(t > 0, 10 ** (LOG_COOL + t / 255 * (LOG_HOT - LOG_COOL)), np.nan),
    }


def tree(
    places: np.ndarray, magnitude: np.ndarray, room: int = ROOM, half: float = HALF
) -> dict[str, np.ndarray]:
    """Which stars go in which cube. A cube's name is ``r`` and then, for each step down, which
    eighth: 1 for the far half in x, 2 in y, 4 in z, added up. A cube comes after its parent."""
    if len(places) and np.abs(places).max() >= half:
        raise ValueError("a star lies outside the biggest cube")
    cubes: dict[str, np.ndarray] = {}
    waiting = [("r", np.argsort(magnitude, kind="stable"), np.zeros(3))]
    while waiting:
        name, stars, middle = waiting.pop(0)
        depth = len(name) - 1
        take = len(stars) if depth == DEEPEST else room
        cubes[name] = stars[:take]
        rest = stars[take:]
        if not len(rest):
            continue
        far = places[rest] >= middle
        eighth = far @ np.array([1, 2, 4])
        step = half / 2 ** (depth + 1)
        for k in np.unique(eighth):
            side = np.where([k & 1, k & 2, k & 4], step, -step)
            waiting.append((f"{name}{k}", rest[eighth == k], middle + side))
    return cubes


def apart(l1, b1, l2, b2) -> np.ndarray:
    """Angle between directions, in degrees."""
    chord = np.linalg.norm(direction(l1, b1) - direction(l2, b2), axis=-1)
    return np.degrees(2 * np.arcsin(np.clip(chord / 2, 0, 1)))


def already_shown(stars: Stars, folder: Path) -> np.ndarray:
    """True for the stars the map has in its own list, which has names and cards for them.

    They are matched by place and brightness, because their numbers change from one Gaia
    release to the next and the brightest have none. Our list says where a star stood in 2000
    and how it moves, so each is first carried on to 2016, the year of Gaia's places. For a
    pair, our list may hold the two as one light: then its brightness fits neither, both stay,
    and a star of the pair is drawn beside our dot, where it belongs."""

    def column(name: str) -> np.ndarray:
        return np.fromfile(folder / f"{name}.bin", "<f4").astype(float)

    own_v = column("mag")
    own_ly = column("dist_pc") * LY_PER_PC
    sky = SkyCoord(
        column("ra_deg") * u.deg,
        column("dec_deg") * u.deg,
        pm_ra_cosdec=np.nan_to_num(column("pm_ra_mas_yr")) * u.mas / u.yr,
        pm_dec=np.nan_to_num(column("pm_dec_mas_yr")) * u.mas / u.yr,
        obstime=Time(OWN_YEAR, format="jyear"),
    )
    moved = sky.apply_space_motion(new_obstime=Time(GAIA_YEAR, format="jyear")).galactic
    at, own_at = direction(stars.l, stars.b), direction(moved.l.deg, moved.b.deg)
    v = visual(stars.g, stars.colour)
    found = np.zeros(len(stars), bool)
    for i, close in enumerate(cKDTree(at).query_ball_point(own_at, np.radians(WIDEST / 3600))):
        if not close:
            continue
        c = np.array(close)
        off = np.degrees(np.linalg.norm(at[c] - own_at[i], axis=1)) * 3600
        unlike = np.abs(v[c] - own_v[i])
        same_place = np.abs(stars.ly[c] / own_ly[i] - 1) < 0.15  # False where ours is unknown
        # The nearer in the sky, the less alike the light has to be; and a star that Gaia sees
        # at the same distance may lie farther off, since old motions of near stars are rough.
        hit = (off < 2) & (unlike < 1.0)
        hit |= (off < 6) & (unlike < 0.5)
        hit |= same_place & (unlike < 0.5)
        if hit.any():
            # why only the nearest: two stars of a pair are two stars, and only one is ours.
            found[c[hit][np.argmin(off[hit])]] = True
    return found


def write(
    stars: Stars, table, out: Path, *, release: str, note: str = "", deepest: int | None = None
) -> dict:
    """All tiles and their index. Old tiles in the folder are taken away first."""
    v = absolute(visual(stars.g, stars.colour), stars.ly)
    kelvin = heat(stars.colour, table)
    rows, who = encode(stars, v, kelvin)
    cubes = tree(direction(stars.l, stars.b) * stars.ly[:, None], v)
    if deepest is not None:
        cubes = {k: s for k, s in cubes.items() if len(k) - 1 <= deepest}
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("r*.bin"):
        old.unlink()
    nodes = []
    for name, which in cubes.items():
        (out / f"{name}.bin").write_bytes(rows[which].tobytes())
        (out / f"{name}.ids.bin").write_bytes(who[which].tobytes())
        nodes.append(
            [name, len(which), round(float(v[which[0]]), 2), round(float(v[which[-1]]), 2)]
        )
    index = {
        "format": "star-search-tiles",
        "version": 1,
        "half_ly": HALF,
        "release": RELEASES[release],
        "stars": sum(n[1] for n in nodes),
        "cuts": {
            "faintest_g": FAINTEST_G,
            "parallax_over_error": SURE,
            "all_within_ly": 326,
            "note": note,
        },
        "credits": credits(release),
        "nodes": nodes,
    }
    (out.parent / "tiles.json").write_text(json.dumps(index, separators=(",", ":")) + "\n")
    return index


def credits(release: str) -> list[str]:
    year = {"gaiadr3": "2023, A&A 674, A1", "gaiadr4": "2026"}[release]
    return [
        f"Stars by the million: {RELEASES[release]} (Gaia Collaboration {year}), ESA/Gaia/DPAC, "
        "CC BY-NC 3.0 IGO.",
        "Faint stars near us: Gaia Catalogue of Nearby Stars (Gaia Collaboration, Smart and "
        "others 2021, A&A 649, A6; VizieR J/A+A/649/A6).",
        "Eye brightness from Gaia's: Riello and others 2021, A&A 649, A3.",
    ]


def from_slices(files: list[Path], release: str) -> Stars:
    parts = [gaiastars.read(f.read_bytes()) for f in files]
    get = {k: np.concatenate([p[k] for p in parts]) for k in parts[0].dtype.names}
    bias = bias_of(get, release)
    parallax = get["parallax"] - bias
    flags = np.where(get["ruwe"] > 1.4, MAYBE_TWO, 0).astype(np.uint8)
    stars = Stars(
        get["source_id"], get["l"], get["b"], 1000 / np.maximum(parallax, 1e-3) * LY_PER_PC,
        get["parallax_error"] / np.maximum(parallax, 1e-3), get["phot_g_mean_mag"],
        get["bp_rp"].astype(float), flags,
    )  # fmt: skip
    ok = (parallax > SURE * get["parallax_error"]) & (stars.g < FAINTEST_G)
    if "unreliable_astrometry" in get:
        ok &= np.char.lower(get["unreliable_astrometry"].astype(str)) != "true"
    return stars.pick(ok)


def bias_of(get: dict[str, np.ndarray], release: str) -> np.ndarray:
    """What Gaia's parallaxes are off by, to be subtracted.

    The fourth release gives its own estimate for each star. For the third we take the one
    number of its makers, -0.017 thousandths of a second of arc, found from quasars (Lindegren
    and others 2021, A&A 649, A4)."""
    if release == "gaiadr4":
        return np.nan_to_num(get["tentative_parallax_bias"])
    return np.full(len(get["parallax"]), -0.017)


def nearby(keep) -> Stars:
    """Everything in the Gaia Catalogue of Nearby Stars, whose makers sorted true from false."""
    columns = "GaiaEDR3,RA_ICRS,DE_ICRS,Plx,e_Plx,Gmag,BPmag,RPmag,RUWE,Dist50"
    rows = keep(
        "nearby_stars",
        lambda: vizier.query(
            {"-source": "J/A+A/649/A6/table1c", "-out": columns, "-out.max": "unlimited"}
        )[0],
        columns,
    )

    def number(name: str) -> np.ndarray:
        return np.array([float(r[name]) if r[name].strip() else np.nan for r in rows])

    sky = SkyCoord(number("RA_ICRS") * u.deg, number("DE_ICRS") * u.deg).galactic
    stars = Stars(
        np.array([int(r["GaiaEDR3"]) for r in rows]), sky.l.deg, sky.b.deg,
        number("Dist50") * 1000 * LY_PER_PC, number("e_Plx") / number("Plx"), number("Gmag"),
        number("BPmag") - number("RPmag"),
        np.where(number("RUWE") > 1.4, MAYBE_TWO, 0).astype(np.uint8),
    )  # fmt: skip
    return stars.pick(np.isfinite(stars.g + stars.ly) & (stars.error < 1 / SURE))


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--out", type=Path, default=Path("web/public/data/space/tiles"))
    p.add_argument("--own", type=Path, default=Path("web/public/data/map/stars"))
    p.add_argument("--cache", type=Path, required=True)
    p.add_argument("--release", choices=sorted(RELEASES), default="gaiadr4")
    a = p.parse_args(argv)
    keep = keeper(a.cache)
    files = gaiastars.slices(a.release, EDGES, a.cache / "gaia")
    stars = from_slices(files, a.release)
    print(f"{len(stars):,} bright stars")
    stars = joined(stars, nearby(keep))
    print(f"{len(stars):,} with those near us")
    colour, kelvin = gaiastars.usual_heat(keep)
    shown = already_shown(stars, a.own)
    print(f"{shown.sum():,} are on the map already")
    stars = stars.pick(~shown & (stars.ly >= 10) & (stars.ly < HALF))
    index = write(stars, heat_table(colour, kelvin), a.out, release=a.release)
    print(f"{index['stars']:,} stars in {len(index['nodes']):,} cubes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
