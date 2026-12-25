"""Where nine moons are, from JPL's own positions, boiled down to nine numbers each.

Study tier: SUPPORTING

Approach and trade-offs:
    JPL Horizons will say where any moon was at any minute, but it is a service and the page may
    not lean on it. So we ask it for a few thousand positions over 150 years and fit the simplest
    path that follows them: an ellipse whose near end and whose plane both turn slowly, as the
    planet's bulge and the other moons make them do.

    The nine numbers are the size of the orbit, its squash, its tilt, and three angles with their
    three rates. The tilt is measured from the pole that the orbit's own pole circles round. For
    most moons that is their planet's pole; Triton's plane goes once round in about 680 years.

    The fit starts with a month of positions and grows, doubling the span: a tiny error in the
    period is a whole turn after a century, and a fit that starts with the century locks on to
    the wrong count of turns.

    Every second position is kept out of the fit and used to say how good it is.
"""

from __future__ import annotations

import argparse
import json
import urllib.parse
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares

from starsearch.data.http import fetch

HORIZONS = "https://ssd.jpl.nasa.gov/api/horizons.api?"
#: name: (Horizons number, number of the planet's middle, period in days to start from)
MOONS = {
    "Io": (501, 599, 1.769138),
    "Europa": (502, 599, 3.551181),
    "Ganymede": (503, 599, 7.154553),
    "Callisto": (504, 599, 16.689018),
    "Enceladus": (602, 699, 1.370218),
    "Titan": (606, 699, 15.945421),
    "Triton": (801, 899, 5.876854),
    "Charon": (901, 999, 6.387221),
}
FIRST, LAST = "1900-01-01", "2050-01-01"


def positions(
    number: int, centre: str, start: str, stop: str, step: str, cache: Path
) -> np.ndarray:
    """A row each: days since noon on 1 January 2000, then x, y, z in km (ecliptic of 2000)."""
    ask = {
        "format": "text", "COMMAND": f"'{number}'", "OBJ_DATA": "'NO'", "MAKE_EPHEM": "'YES'",
        "EPHEM_TYPE": "'VECTORS'", "CENTER": f"'{centre}'", "START_TIME": f"'{start}'",
        "STOP_TIME": f"'{stop}'", "STEP_SIZE": f"'{step}'", "OUT_UNITS": "'KM-S'",
        "VEC_TABLE": "'1'", "REF_PLANE": "'ECLIPTIC'", "CSV_FORMAT": "'YES'",
    }  # fmt: skip
    name = f"horizons_{number}_{centre.strip('@')}_{start}_{stop}_{step.replace(' ', '')}.txt"
    kept = cache / name
    if not kept.exists():
        kept.write_bytes(fetch(HORIZONS + urllib.parse.urlencode(ask), retries=3)[1])
    text = kept.read_text("utf-8")
    if "$$SOE" not in text:
        raise ValueError(f"Horizons gave no table for {number}: {text[:300]}")
    rows = text.split("$$SOE")[1].split("$$EOE")[0].strip().splitlines()
    cells = [r.split(",") for r in rows]
    return np.array([[float(c[0]) - 2451545.0, *map(float, c[2:5])] for c in cells])


def frame(pole: np.ndarray) -> np.ndarray:
    """Three axes, as rows: two across the pole and the pole itself."""
    z = pole / np.linalg.norm(pole)
    x = np.cross([0.0, 0.0, 1.0], z)
    x /= np.linalg.norm(x)
    return np.stack([x, np.cross(z, x), z])


def place(numbers: np.ndarray, days: np.ndarray, axes: np.ndarray) -> np.ndarray:
    """The path: nine numbers and days to x, y, z in kilometres. The page has the same sum."""
    a, ex, ey, tilt, lon, per_day, near, turn, node, slide = numbers
    e, peri = np.hypot(ex, ey), np.arctan2(ey, ex) + near + turn * days
    m = lon + per_day * days - peri
    v = m + (2 * e - e**3 / 4) * np.sin(m) + 1.25 * e**2 * np.sin(2 * m)
    r = a * (1 - e**2) / (1 + e * np.cos(v))
    n = node + slide * days
    u = v + peri - n
    flat = np.stack([
        np.cos(n) * np.cos(u) - np.sin(n) * np.sin(u) * np.cos(tilt),
        np.sin(n) * np.cos(u) + np.cos(n) * np.sin(u) * np.cos(tilt),
        np.sin(u) * np.sin(tilt),
    ], axis=1)  # fmt: skip
    return (r[:, None] * flat) @ axes


def pole_of(table_near: list[np.ndarray]) -> np.ndarray:
    """What the orbit's pole circles round: the middle of the circle its own pole has drawn."""
    poles = np.array([np.linalg.svd(t[:, 1:])[2][2] for t in table_near])
    first = np.cross(table_near[0][0, 1:], table_near[0][1, 1:])
    poles[0] *= np.sign(poles[0] @ first)
    for i in range(1, len(poles)):
        poles[i] *= np.sign(poles[i] @ poles[i - 1])
    if np.arccos(np.clip(poles @ poles[0], -1, 1)).max() < np.radians(3):
        return poles.mean(0)
    # A wide circle: the pole of the plane that its points lie in.
    axis = np.linalg.svd(poles - poles.mean(0))[2][2]
    return axis * np.sign(axis @ poles[0])


def fit(name: str, cache: Path) -> dict[str, object]:
    number, planet, period = MOONS[name]
    centre = f"@{planet}"
    step = max(1, round(24 * period / 14))
    close = positions(number, centre, "2000-01-01", "2000-03-01", f"{step} h", cache)
    spread = []
    for year in range(1900, 2050, 15):
        spread.append(
            positions(number, centre, f"{year}-01-01", f"{year}-01-25", f"{step} h", cache)
        )
    axes = frame(pole_of(spread))
    # 1,000-odd positions with a step that shares no rhythm with the period.
    wide = positions(number, centre, FIRST, LAST, "53777 m", cache)
    a = np.linalg.norm(close[:, 1:], axis=1).mean()
    way = np.cross(close[0, 1:], close[1, 1:])
    tilt = np.arccos(np.clip(way @ axes[2] / np.linalg.norm(way), -1, 1))
    # Where the plane climbs through the flat of our axes.
    up = axes @ (way / np.linalg.norm(way))
    node = np.arctan2(up[0], -up[1])
    flat = close[0, 1:] @ axes.T
    on = np.arctan2(
        flat[2] / max(np.sin(tilt), 1e-9), flat[0] * np.cos(node) + flat[1] * np.sin(node)
    )
    if np.sin(tilt) < 0.02:
        on = np.arctan2(flat[1], flat[0]) - node
    n = 2 * np.pi / period
    guess = np.array([a, 0.004, 0.0, tilt, node + on - n * close[0, 0], n, 0.0, 0.0, node, 0.0])
    fitted, held = wide[::2], wide[1::2]
    units = np.array([a, 0.01, 0.01, 0.01, 1, 1e-6, 1, 1e-6, 1, 1e-6])

    def miss(x: np.ndarray, t: np.ndarray) -> np.ndarray:
        x = x.copy()
        x[6] = 0.0  # the near end's direction is already in the two squash numbers
        return ((place(x, t[:, 0], axes) - t[:, 1:]) / a).ravel()

    best = guess
    spans = [60, 400, 1500, 6000, 15000, 30000, 60000]
    for i, span in enumerate(spans):
        rows = (
            close if i == 0 else np.concatenate([close[::9], fitted[np.abs(fitted[:, 0]) < span]])
        )
        tries = [best]
        if i == 1:  # which way and how fast the ellipse and the plane turn is not known beforehand
            tries = [
                best + units * np.array([0, 0, 0, 0, 0, 0, 0, w, 0, s])
                for w in (0, 30, 300, -30, 1500, 6000)
                for s in (0, -30, 30, -300)
            ]
        ends = [least_squares(miss, x, args=(rows,), x_scale=units, method="trf") for x in tries]
        best = min(ends, key=lambda e: e.cost).x
    best[6] = 0.0
    off = np.linalg.norm(place(best, held[:, 0], axes) - held[:, 1:], axis=1)
    here = np.linalg.norm(held[:, 1:], axis=1)
    degrees = np.degrees(off / here)
    e, peri = float(np.hypot(best[1], best[2])), float(np.arctan2(best[2], best[1]))

    def angle(v: float) -> float:
        return round(float(np.degrees(v) % 360), 4)

    def pace(v: float) -> float:
        return round(float(np.degrees(v)), 9)

    return {
        "km": round(float(best[0]), 1),
        "e": round(e, 6),
        "tilt": angle(best[3]),
        "lon": angle(best[4]),
        "perDay": pace(best[5]),
        "near": angle(peri),
        "nearPerDay": pace(best[7]),
        "node": angle(best[8]),
        "nodePerDay": pace(best[9]),
        "axes": [[round(float(v), 9) for v in row] for row in axes],
        "offDegrees": {
            "middle": round(float(np.median(degrees)), 3),
            "worst": round(float(degrees.max()), 3),
        },
        "checkedOn": len(held),
    }


def moon_angles(days: np.ndarray) -> np.ndarray:
    """The Moon's five slow angles in degrees (Meeus, chapter 47): L', D, M, M' and F."""
    t = days / 36525
    return np.stack([
        218.3164477 + 481267.88123421 * t - 0.0015786 * t**2,
        297.8501921 + 445267.1114034 * t - 0.0018819 * t**2,
        357.5291092 + 35999.0502909 * t - 0.0001536 * t**2,
        134.9633964 + 477198.8675055 * t + 0.0087414 * t**2,
        93.2720950 + 483202.0175233 * t - 0.0036539 * t**2,
    ])  # fmt: skip


def our_moon(cache: Path) -> dict[str, object]:
    """Our own Moon, pulled hard by the Sun, needs more than an ellipse: a sum of waves.

    Every wave's speed is a whole-number mix of four known angles; only the heights are fitted.
    """
    table = np.concatenate(
        [
            positions(301, "@399", f"{y}-01-01", f"{y + 50}-01-01", "3511 m", cache)
            for y in (1900, 1950, 2000)
        ]
    )
    days, xyz = table[:, 0], table[:, 1:]
    far = np.linalg.norm(xyz, axis=1)
    slow, *rest = moon_angles(days)
    turn = np.array(rest)
    # The year's equinox, from which Meeus counts, slides by 1.397 degrees a century.
    lon = np.degrees(np.arctan2(xyz[:, 1], xyz[:, 0])) - (slow - 1.396971 * days / 36525)
    lon = (lon + 180) % 360 - 180
    lat = np.degrees(np.arcsin(xyz[:, 2] / far))
    mixes = np.array(
        [
            (d, m, n, f)
            for d in range(5)
            for m in range(-2, 3)
            for n in range(-4, 5)
            for f in range(-3, 4)
            if abs(m) + abs(n) + abs(f) + d <= 7 and (d, m, n, f) > (0, 0, 0, 0)
        ]
    )
    use = np.arange(len(days)) % 2 == 0
    out: dict[str, object] = {}
    off = {}
    for name, value, odd, keep, wave in (
        ("lon", lon, 0, 46, np.sin),
        ("lat", lat, 1, 34, np.sin),
        ("km", far, 0, 34, np.cos),
    ):
        some = mixes[np.abs(mixes[:, 3]) % 2 == odd]
        for _ in range(2):  # all of them first, then the tallest alone, fitted again
            waves = wave(np.radians(some @ turn))
            plain = np.stack([np.ones_like(days), days / 36525])
            sums = np.concatenate([plain, waves]).T
            height = np.linalg.lstsq(sums[use], value[use], rcond=None)[0]
            if len(some) > keep:
                some = some[np.argsort(-np.abs(height[2:]))[:keep]]
        off[name] = np.abs(sums @ height - value)[~use]
        out[name] = {
            "still": [round(float(h), 6) for h in height[:2]],
            "waves": [
                [*map(int, m), round(float(h), 6 if name != "km" else 3)]
                for m, h in zip(some, height[2:], strict=True)
            ],
        }
    out["off"] = {
        k: {"middle": round(float(np.median(v)), 4), "worst": round(float(v.max()), 4)}
        for k, v in off.items()
    }
    out["checkedOn"] = int((~use).sum())
    return out


#: Every world the page moves: (Horizons number, seen from).
WORLDS = {
    "Mercury": (199, "@10"),
    "Venus": (299, "@10"),
    "Earth": (399, "@10"),
    "Mars": (499, "@10"),
    "Jupiter": (599, "@10"),
    "Saturn": (699, "@10"),
    "Uranus": (799, "@10"),
    "Neptune": (899, "@10"),
    "Pluto": (999, "@10"),
    "Moon": (301, "@399"),
    **{n: (m, f"@{p}") for n, (m, p, _) in MOONS.items()},
}


def benchmark(out: Path, cache: Path) -> None:
    """A table of true places on 21 days, which the page's own sums are tested against."""
    lines = [
        "# JPL Horizons, geometric, ecliptic of 2000, km. From the Sun, or a moon's planet.",
        "world,days,x,y,z",
    ]
    for name, (number, centre) in WORLDS.items():
        for row in positions(number, centre, "1901-03-05", "2049-03-05", "2702 d", cache):
            lines.append(f"{name},{row[0]:.4f}," + ",".join(f"{v:.1f}" for v in row[1:]))
    out.write_text("\n".join(lines) + "\n", "utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument("--benchmark", type=Path, help="also write the table of true places")
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    if args.benchmark:
        benchmark(args.benchmark, args.cache)
    found = {name: fit(name, args.cache) for name in MOONS}
    ours = our_moon(args.cache)
    print("Moon", ours["off"])
    args.out.write_text(
        json.dumps(
            {"source": "Fitted to JPL Horizons, 1900 to 2050", "moons": found, "moon": ours},
            indent=1,
        )
        + "\n",
        "utf-8",
    )
    for name, f in found.items():
        print(name, f["km"], f["e"], f["tilt"], f["offDegrees"])


if __name__ == "__main__":
    main()
