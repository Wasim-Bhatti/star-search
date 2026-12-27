"""Real stars of four other galaxies: Andromeda, Triangulum and both Magellanic Clouds.

Study tier: SUPPORTING

Approach and trade-offs:
    Gaia measures where such a star stands in the sky, its light and its colour. It cannot
    measure how far away it is: at Andromeda a parallax is a thousand times smaller than
    Gaia's error. But we know how far the galaxy is and how its disc leans. So a star goes to
    the point where its line of sight meets the disc. The direction stays the measured one, and
    a flag says that the distance is the galaxy's. Discs, middles and distances are those that
    the page draws (``galaxies.bin``, ``KNOWN_DISCS``), so stars and disc lie together.

    A disc is no sheet of paper. Each star gets a height above or below it by lot, always the
    same lot for the same star, 300 light years in the middle. It moves along its line of sight
    to get there, so that this too leaves its direction alone. Young stars get a third of that:
    they are born in the thin layer of gas and have had no time to leave it. We take the layer of
    our own galaxy, since nobody has measured it for single stars there. With one height for all,
    a cluster of young stars became a column that points at the Earth.

    The Small Cloud has no disc. It is long and points at us, and its Cepheids show that: how
    fast such a star beats says how bright it truly is, and so how far, to about 3 percent. They
    go where they were measured. Every other star takes a depth by lot from the 50 Cepheids
    nearest to it in the sky, and a flag of its own says so. In the Large Cloud a Cepheid is less
    sure (1,500 light years more) than the disc is, so there they only check the disc: averaged
    over patches of sky they agree with it to about 1,200 light years.

    The law of the Cepheids is fitted to the Large Cloud, at the distance we draw it. It puts
    the Small Cloud's middle 2 percent beyond the place where we draw it. Its stars have fewer
    metals, which is known to do that. We move them all by the same factor so that the middle fits.

    Two things in the lists would make false shapes. Andromeda has a round middle, and spread over
    a disc that we see so slantwise it would become a bar 20,000 light years long. So within 4
    minutes of arc a star's depth is drawn as in a ball. Stars of its small companions M32 and
    M110 go, or they would be a streak across the disc. And the lists of the Clouds end sooner to
    the east and west than to the north and south: the Large Cloud's falls from full to nothing
    between 5 and 6 degrees there. Drawn as it is, the Cloud would have two straight sides. So we
    thin both Clouds out by lot from the middle outwards, the same in every direction.

    Members of the lists that show a parallax are stars of our own galaxy in front, and go.
    Brightness and heat follow the same laws as the Milky Way's tiles (``startiles.py``), and as
    there no dust is taken out.
"""

from __future__ import annotations

import argparse
import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from astropy import units as u
from astropy.coordinates import SkyCoord
from scipy.spatial import cKDTree

from starsearch.data import farstars, gaiastars
from starsearch.mapdata import space, startiles
from starsearch.mapdata.build import keeper
from starsearch.mapdata.farnames import NAMED
from starsearch.mapdata.galaxyfaces import KNOWN_DISCS
from starsearch.mapdata.galaxytiles import lots

LY_PER_KPC = 1000 * startiles.LY_PER_PC
STAR = np.dtype([("at", "<u2", (3,)), ("m", "u1"), ("t", "u1")])
#: Beside the flags of ``startiles``: whose distance it is.
OF_THE_GALAXY, ITS_OWN, BY_ITS_CEPHEIDS = 8, 16, 32
#: True brightness: the least number of magnitudes, and the span of the byte.
MAG_LOW, MAG_SPAN = -12.0, 16.0
#: Half of a disc's stars lie nearer to its middle plane than this, in light years.
HEIGHT = 300.0
#: The same for young stars. Associations of hot stars near us thin out by e every 45 parsecs
#: (Bobylev and Bajkova 2016, arXiv 1511.08438, table 3), so half lie within 100 light years.
HEIGHT_YOUNG = 45 * startiles.LY_PER_PC * float(np.log(2))
#: A parallax this many times its error belongs to a star of ours in front.
IN_FRONT = 5.0
#: Colour takes the dust out of a Cepheid's light: G - 1.90 (BP - RP) (Ripepi and others 2019).
DUST_FREE = 1.90
#: A Cepheid farther than this share from its galaxy was blended with a neighbour, or is no member.
STRAY = 0.25
NEIGHBOURS = 50
#: How far one Cepheid's distance is off, as a share: its scatter round the law.
CEPHEID_NOISE = 0.03


@dataclass(frozen=True)
class Galaxy:
    name: str
    ra: float
    dec: float
    #: Half the edge of the biggest cube, in light years: a power of two, so that middles are exact.
    half: float
    #: How far from the middle a star may be, in light years.
    reach: float
    #: How surely the galaxy's own distance is known, in percent.
    error: int
    #: Where we thin the list out by lot, in degrees from the middle: all kept, none kept.
    fade: tuple[float, float] | None = None
    #: How far its round middle reaches, in degrees. There a star gets a depth as in a ball.
    ball: float = 0.0
    #: Small galaxies in front or behind, whose stars are in the list too: ra, dec, degrees.
    others: tuple[tuple[float, float, float], ...] = ()


GALAXIES = {
    "m31": Galaxy("Andromeda", *KNOWN_DISCS["Andromeda"][:2], 2.0**17, 30 * LY_PER_KPC, 3,
                  ball=4 / 60, others=((10.674, 40.865, 1 / 60), (10.092, 41.685, 3 / 60))),
    "m33": Galaxy("Triangulum", *KNOWN_DISCS["Triangulum"][:2], 2.0**16, 60_000, 3),
    "lmc": Galaxy("Large Magellanic Cloud", *KNOWN_DISCS["Large Magellanic Cloud"][:2],
                  2.0**16, 60_000, 2, fade=(4.0, 7.0)),
    "smc": Galaxy("Small Magellanic Cloud", 13.187, -72.829, 2.0**16, 60_000, 2, fade=(2.5, 4.5)),
}  # fmt: skip


def true_middle(g: Galaxy) -> np.ndarray:
    return space.direction(*space.in_our_axes(np.array([[g.ra, g.dec, 0]]))[0, :2])


def drawn_middle(g: Galaxy, folder: Path) -> tuple[np.ndarray, float]:
    """Direction and distance of the galaxy as the page draws it."""
    l, b, ly = space.decode(  # noqa: E741
        np.fromfile(folder / "galaxies.bin", "<u2").reshape(-1, 3)
    )
    to = space.direction(l, b)
    want = true_middle(g)
    row = int((to @ want).argmax())
    if np.degrees(np.arccos(min(1.0, to[row] @ want))) > 0.05:
        raise ValueError(f"no galaxy where {g.name} should be")
    return to[row], float(ly[row])


def disc_axis(g: Galaxy) -> np.ndarray:
    ra, dec, tilt, near = KNOWN_DISCS[g.name]
    return space.disc_axis(ra, dec, near + 90, np.cos(np.radians(tilt)))


def on_disc(to: np.ndarray, middle: np.ndarray, axis: np.ndarray, height=0.0) -> np.ndarray:
    """How far along each direction the disc is, or the layer ``height`` above it. A line of
    sight that never meets it gets NaN."""
    with np.errstate(divide="ignore"):
        ly = (middle @ axis + height) / (to @ axis)
    return np.where((ly > 0) & np.isfinite(ly), ly, np.nan)


def young(true: np.ndarray, colour: np.ndarray) -> np.ndarray:
    """Whether a star of this true brightness and colour must be young, a few hundred million
    years at most: a blue star brighter than a B8 star, or any star brighter than old ones get."""
    return ((colour < 0.2) & (true < -0.5)) | (true < -5)


def heights(ids: np.ndarray, half: np.ndarray | float = HEIGHT) -> np.ndarray:
    """Above (+) or below (-) a disc, by lot: many near the plane, fewer and fewer away from it.
    Half of them are nearer than ``half``."""
    return half / np.log(2) * -np.log(1 - lots(ids, 11)) * np.where(lots(ids, 12) < 0.5, -1, 1)


def in_a_ball(to: np.ndarray, middle: np.ndarray, ly: float, ids: np.ndarray) -> np.ndarray:
    """A distance by lot for stars of a round middle, so that it looks as round from the side."""
    beside_it = ly * np.linalg.norm(to - middle, axis=1)
    # why this law: it is the depth along a line of sight through a ball whose crowding falls
    # with the third power of the way from its middle, about as it does in such galaxies.
    lot = np.clip(2 * lots(ids, 15) - 1, -0.97, 0.97)
    return ly + beside_it * lot / np.sqrt(1 - lot**2)


def apart(to: np.ndarray, middle: np.ndarray) -> np.ndarray:
    return np.degrees(2 * np.arcsin(np.linalg.norm(to - middle, axis=1) / 2))


def kept(g: Galaxy, to: np.ndarray, ids: np.ndarray) -> np.ndarray:
    """False for stars of a small companion, and for those that the thinning takes."""
    ok = np.ones(len(to), bool)
    for ra, dec, reach in g.others:
        ok &= (
            apart(to, space.direction(*space.in_our_axes(np.array([[ra, dec, 0]]))[0, :2])) > reach
        )
    if g.fade is None:
        return ok
    share = np.clip((g.fade[1] - apart(to, true_middle(g))) / (g.fade[1] - g.fade[0]), 0, 1)
    return ok & (lots(ids, 14) < share**2 * (3 - 2 * share))  # a smooth step, with no ring


def beats(c: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Of each Cepheid: its light without dust, the log of its period, and whether it beats in
    its overtone, which has a law of its own. NaN where one of the numbers is missing."""
    over = c["mode_best_classification"] == "FIRST_OVERTONE"
    period = np.where(over, c["p1_o"], c["pf"]).astype(float)
    period[~over & (c["mode_best_classification"] != "FUNDAMENTAL")] = np.nan
    light = c["int_average_g"] - DUST_FREE * (c["int_average_bp"] - c["int_average_rp"])
    return light.astype(float), np.log10(period), over


def law(light: np.ndarray, log_period: np.ndarray, ly: np.ndarray) -> tuple[np.ndarray, float]:
    """True brightness against period, as a straight line, from stars whose distance is known;
    and how far they scatter round it. Strays are taken out until none is left."""
    x, y = log_period - 0.7, startiles.absolute(light, ly)
    keep = np.isfinite(x + y)
    for _ in range(20):
        line = np.polyfit(x[keep], y[keep], 1)
        off = np.abs(y - np.polyval(line, x))
        scatter = 1.4826 * float(np.median(off[keep]))
        keep = off < 3 * scatter
    return line, scatter


def far(light: np.ndarray, log_period: np.ndarray, line: np.ndarray) -> np.ndarray:
    true = np.polyval(line, log_period - 0.7)
    return 10 ** ((light - true) / 5 + 1) * startiles.LY_PER_PC


def by_neighbours(to: np.ndarray, ids: np.ndarray, near: np.ndarray, ly: np.ndarray, noise: float):
    """A distance for each star by lot from the Cepheids nearest to it in the sky. ``noise``, the
    share by which one Cepheid's distance is unsure, is taken out of their spread first."""
    _, who = cKDTree(near).query(to, NEIGHBOURS)
    there = np.sort(ly[who], axis=1)
    mean = there.mean(axis=1)
    real = 1 - (noise * mean / there.std(axis=1)) ** 2
    place = lots(ids, 13) * (NEIGHBOURS - 1)
    low = place.astype(int)
    row = np.arange(len(to))
    drawn = there[row, low] + (place - low) * (there[row, low + 1] - there[row, low])
    return mean + (drawn - mean) * np.sqrt(np.clip(real, 0, 1))


def cube(name: str, half: float) -> tuple[np.ndarray, float]:
    """Middle and half edge of a cube, from its name (``startiles.tree``)."""
    middle = np.zeros(3)
    for k in map(int, name[1:]):
        half /= 2
        middle += np.where([k & 1, k & 2, k & 4], half, -half)
    return middle, half


def encode(at: np.ndarray, true: np.ndarray, kelvin: np.ndarray, middle, half) -> np.ndarray:
    share = (at - middle) / half
    if len(at) and np.abs(share).max() > 1:
        raise ValueError("a star lies outside its cube")
    rows = np.zeros(len(at), STAR)
    rows["at"] = np.round((share + 1) / 2 * 65535)
    rows["m"] = np.round(np.clip((true - MAG_LOW) / MAG_SPAN, 0, 1) * 255)
    known = np.isfinite(kelvin)
    cool, hot = startiles.LOG_COOL, startiles.LOG_HOT
    warm = (np.log10(np.where(known, kelvin, 5000)) - cool) / (hot - cool)
    rows["t"] = np.where(known, np.clip(np.round(warm * 255), 1, 255), 0)
    return rows


def decode(rows: np.ndarray, name: str, half: float) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Places in light years from the galaxy's middle, true brightness, kelvin."""
    middle, h = cube(name, half)
    warm = 10 ** (startiles.LOG_COOL + rows["t"] / 255 * (startiles.LOG_HOT - startiles.LOG_COOL))
    return (
        middle + (rows["at"] / 65535 * 2 - 1) * h,
        MAG_LOW + rows["m"] / 255 * MAG_SPAN,
        np.where(rows["t"] > 0, warm, np.nan),
    )


def seen(numbers: list[int], folder: Path) -> dict[int, dict[str, float]]:
    """What Gaia measured of the named stars, whether its member lists have them or not."""
    return {int(r["source_id"]): {k: float(r[k]) for k in ("l", "b", "phot_g_mean_mag", "bp_rp")}
            for r in farstars.by_number(numbers, folder)}  # fmt: skip


def with_a_story(
    s: dict[str, dict[str, np.ndarray]], nodes: dict[str, dict], gaia: dict[int, dict],
    cepheids: np.ndarray, table, folder: Path,
) -> list[dict]:  # fmt: skip
    """The stars of ``farnames.py``, each with its place, and its row in the cubes if it has one."""
    out = []
    for star in NAMED:
        g, own = GALAXIES[star.galaxy], s[star.galaxy]
        sky = SkyCoord(star.place, unit=(u.hourangle, u.deg)).galactic
        to = space.direction(sky.l.deg, sky.b.deg)
        g_mag = kelvin = visual = None
        if star.gaia is not None:
            m = gaia[star.gaia]
            there = space.direction(m["l"], m["b"])
            if np.degrees(np.linalg.norm(there - to)) * 3600 > 1:
                raise ValueError(f"Gaia's star is not where {star.name} should be")
            to, g_mag = there, m["phot_g_mean_mag"]
            visual = float(startiles.visual(np.array(g_mag), np.array(m["bp_rp"])))
            kelvin = float(startiles.heat(np.array(m["bp_rp"]), table))
        visual, kelvin = star.visual or visual, star.kelvin or kelvin
        to_middle, ly_middle = drawn_middle(g, folder)
        row = np.flatnonzero(own["id"] == np.uint64(star.gaia or 0))
        cube_row = None
        if len(row):
            at, ly, flags = own["at"][row[0]], own["ly"][row[0]], int(own["flags"][row[0]])
            cube_row = nodes[star.galaxy]["where"][int(row[0])]
        else:
            ids = np.array([star.gaia or 0], np.uint64)
            if star.galaxy == "smc":
                near, far_off = small_clouds_own(cepheids, folder)
                c_to = space.direction(near["l"], near["b"])
                ly = by_neighbours(to[None], ids, c_to, far_off, CEPHEID_NOISE)[0]
                flags = BY_ITS_CEPHEIDS
            else:
                ly = on_disc(to[None], true_middle(g) * ly_middle, disc_axis(g))[0]
                flags = OF_THE_GALAXY
            at = to * ly - to_middle * ly_middle
        true = None if visual is None else float(startiles.absolute(visual, ly))
        out.append({
            "name": star.name, "also": star.also, "galaxy": star.galaxy, "gaia": star.gaia and
            str(star.gaia), "at": [round(float(x), 1) for x in at], "ly": round(float(ly)),
            "g": g_mag and round(g_mag, 2), "true": true and round(true, 2),
            "kelvin": kelvin and round(kelvin), "kelvin_from_spectrum": star.kelvin is not None,
            "flags": flags, "cube": cube_row, "gone": star.gone, "hidden": star.hidden,
            "remains": star.remains,
            "what": star.what, "story": star.story,
            "source": [star.source] if isinstance(star.source, str) else list(star.source),
        })  # fmt: skip
    return out


def write(key: str, out: Path, origin: np.ndarray, s: dict[str, np.ndarray], cuts: dict) -> dict:
    """The cubes of one galaxy and their list. ``s`` has a column for each thing about a star."""
    g = GALAXIES[key]
    folder = out / key
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob("r*.bin"):
        old.unlink()
    who = np.zeros(len(s["id"]), startiles.IDENTITY)
    who["id"], who["flags"], who["err"] = s["id"], s["flags"], s["error"]
    who["g"] = np.round(s["g"] * 1000)
    nodes, where = [], {}
    for name, which in startiles.tree(s["at"], s["true"], half=g.half).items():
        rows = encode(s["at"][which], s["true"][which], s["kelvin"][which], *cube(name, g.half))
        (folder / f"{name}.bin").write_bytes(rows.tobytes())
        (folder / f"{name}.ids.bin").write_bytes(who[which].tobytes())
        first, last = (round(float(s["true"][which[i]]), 2) for i in (0, -1))
        nodes.append([name, len(which), first, last])
        where |= {int(star): [name, row] for row, star in enumerate(which)}
    index = {
        "format": "star-search-tiles", "version": 2, "galaxy": g.name,
        "origin": origin.tolist(), "half": g.half, "release": "Gaia Data Release 4",
        "stars": len(who), "magnitude": [MAG_LOW, MAG_SPAN],
        "log10_kelvin": [float(startiles.LOG_COOL), float(startiles.LOG_HOT)],
        "flags": {"maybe_two": startiles.MAYBE_TWO, "distance_of_galaxy": OF_THE_GALAXY,
                  "distance_of_its_own": ITS_OWN, "depth_by_cepheids": BY_ITS_CEPHEIDS},
        "cuts": cuts, "credits": CREDITS, "nodes": nodes,
    }  # fmt: skip
    (folder / "tiles.json").write_text(json.dumps(index, separators=(",", ":")) + "\n")
    return index | {"where": where}


CREDITS = [
    "Stars of other galaxies: Gaia Data Release 4 (Gaia Collaboration, Jiménez-Arranz and others "
    "2026, arXiv 2612.04025), ESA/Gaia/DPAC, CC BY-NC 3.0 IGO.",
    "Eye brightness from Gaia's: Riello and others 2021, A&A 649, A3.",
]


def settled(key: str, m: np.ndarray, c: np.ndarray, folder: Path) -> dict[str, np.ndarray]:
    """Every star of one galaxy with a direction, a distance and whose distance that is."""
    g = GALAXIES[key]
    to_middle, ly_middle = drawn_middle(g, folder)
    m = m[~(m["parallax"] > IN_FRONT * m["parallax_error"])]
    m = m[kept(g, space.direction(m["l"], m["b"]), m["source_id"].astype(np.uint64))]
    flags = np.where(m["ruwe"] > 1.4, startiles.MAYBE_TWO, 0)
    to, ids = space.direction(m["l"], m["b"]), m["source_id"].astype(np.uint64)
    if key == "smc":
        near, own = small_clouds_own(c, folder)
        c_to = space.direction(near["l"], near["b"])
        ly = by_neighbours(to, ids, c_to, own, CEPHEID_NOISE)
        # why the cast: numpy joins signed and unsigned numbers as floats, which rounds the ids.
        its = near["source_id"].astype(np.uint64)
        new = ~np.isin(ids, its)
        to, ids = np.concatenate([to[new], c_to]), np.concatenate([ids[new], its])
        ly = np.concatenate([ly[new], own])
        whose = np.repeat([BY_ITS_CEPHEIDS, ITS_OWN], [new.sum(), len(near)])
        # Of a star by lot we know the distance no better than the Cloud is deep.
        error = np.repeat([round(100 * float(own.std() / own.mean())), 3], [new.sum(), len(near)])
        flags = np.concatenate([flags[new], np.where(near["ruwe"] > 1.4, startiles.MAYBE_TWO, 0)])
        light = [np.concatenate([m[k][new], near[k]]) for k in ("phot_g_mean_mag", "bp_rp")]
    else:
        axis = disc_axis(g)
        # why not to_middle: the file's angles are rounded, by up to 120 light years at Andromeda.
        # Seen as slantwise as its disc, that would push every star six times as far.
        new = young(startiles.absolute(m["phot_g_mean_mag"], ly_middle), m["bp_rp"])
        half = np.where(new, HEIGHT_YOUNG, HEIGHT)
        ly = on_disc(to, true_middle(g) * ly_middle, axis, heights(ids, half))
        inside = apart(to, true_middle(g)) < g.ball
        ly[inside] = in_a_ball(to[inside], true_middle(g), ly_middle, ids[inside])
        whose, error = np.full(len(to), OF_THE_GALAXY), np.full(len(to), g.error)
        light = [m[k] for k in ("phot_g_mean_mag", "bp_rp")]
    at = to * ly[:, None] - to_middle * ly_middle
    ok = np.linalg.norm(at, axis=1) < g.reach  # False where the disc was never met
    bright, colour = (np.asarray(x, float) for x in light)
    return {
        k: v[ok] for k, v in {
            "id": ids, "at": at, "ly": ly, "g": bright, "colour": colour, "error": error,
            "true": startiles.absolute(startiles.visual(bright, colour), np.where(ok, ly, 1.0)),
            "flags": flags | whose,
        }.items()
    }  # fmt: skip


def beside(c: np.ndarray, g: Galaxy, degrees: float) -> np.ndarray:
    return space.direction(c["l"], c["b"]) @ true_middle(g) > np.cos(np.radians(degrees))


def cepheid_laws(c: np.ndarray, folder: Path) -> list[tuple[np.ndarray, float]]:
    """The law of the ground beat and that of the overtone, from the Large Cloud's disc."""
    g = GALAXIES["lmc"]
    _, ly = drawn_middle(g, folder)
    c = c[beside(c, g, 12)]
    light, log_period, over = beats(c)
    there = on_disc(space.direction(c["l"], c["b"]), true_middle(g) * ly, disc_axis(g))
    return [law(light[k], log_period[k], there[k]) for k in (~over, over)]


def small_clouds_own(c: np.ndarray, folder: Path) -> tuple[np.ndarray, np.ndarray]:
    """The Small Cloud's Cepheids and their distances, moved so that their middle is ours."""
    g = GALAXIES["smc"]
    light, log_period, over = beats(c)
    ground, high = (far(light, log_period, line) for line, _ in cepheid_laws(c, folder))
    ly = np.where(over, high, ground)
    here = beside(c, g, 8) & np.isfinite(ly)
    c, ly = c[here], ly[here]
    ly = ly * drawn_middle(g, folder)[1] / np.median(ly)
    close = np.abs(ly / np.median(ly) - 1) < STRAY
    return c[close], ly[close]


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--space", type=Path, default=Path("web/public/data/space"))
    p.add_argument("--cache", type=Path, required=True)
    a = p.parse_args(argv)
    lists = a.cache / "far"
    beating = farstars.cepheids(lists)
    table = startiles.heat_table(*gaiastars.usual_heat(keeper(a.cache)))
    out = a.space / "far-stars"
    stars, indexes = {}, {}
    for key, g in GALAXIES.items():
        s = stars[key] = settled(key, farstars.members(key, lists), beating, a.space)
        s["kelvin"] = startiles.heat(s["colour"], table)
        to, ly = drawn_middle(g, a.space)
        cuts = {
            "faintest_g": farstars.LISTS[key][2], "least_probable": farstars.LEAST_PROBABLE,
            "parallax_over_error_below": IN_FRONT, "within_ly": g.reach,
            "thinned_out_between_degrees": g.fade,
        }  # fmt: skip
        index = indexes[key] = write(key, out, to * ly, s, cuts)
        print(f"{g.name}: {index['stars']:,} stars in {len(index['nodes'])} cubes")
    gaia = seen([n.gaia for n in NAMED if n.gaia], lists)
    named = {
        "format": "star-search-far-named", "version": 1, "credits": CREDITS,
        "stars": with_a_story(stars, indexes, gaia, beating, table, a.space),
    }  # fmt: skip
    text = json.dumps(named, ensure_ascii=False, indent=1)
    (out / "named.json").write_text(text + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
