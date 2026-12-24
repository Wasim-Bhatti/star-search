"""Outside answers for the 3D view's geometry, worked out by Astropy.

Study tier: PLUMBING

The page works out places, planets and which side of a world is lit in its own few hundred
lines. Astropy does the same with other code written by other people, so agreeing with it is
evidence and not an echo. The answers are written to a small file that the page's tests read:

    python -m starsearch.truth.space web/src/lib/space/truth.json
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from astropy import units as u
from astropy.coordinates import (
    CartesianRepresentation,
    SkyCoord,
    get_body,
    get_body_barycentric,
    solar_system_ephemeris,
)  # fmt: skip
from astropy.time import Time

DATES = ("1850-03-01", "1969-07-20", "2000-01-01", "2026-12-24", "2049-06-01")
PLANETS = ("mercury", "venus", "earth-moon-barycenter", "mars", "jupiter", "saturn", "uranus",
           "neptune")  # fmt: skip


def _galactic(xyz: CartesianRepresentation) -> list[float]:
    c = SkyCoord(xyz, frame="icrs", representation_type="cartesian").galactic.cartesian
    return [round(float(v), 9) for v in c.xyz.to(u.AU).value]


def answers() -> dict:
    rng = np.random.default_rng(7)
    out: dict = {"made_by": "python -m starsearch.truth.space", "places": [], "planets": []}
    ra, dec = rng.uniform(0, 360, 24), np.degrees(np.arcsin(rng.uniform(-1, 1, 24)))
    for a, d, ly in zip(ra, dec, 10 ** rng.uniform(0.7, 9, 24), strict=True):
        c = SkyCoord(a * u.deg, d * u.deg, distance=ly * u.lyr).galactic
        xyz = c.cartesian.xyz.to(u.lyr).value
        out["places"].append(
            {"l": float(c.l.deg), "b": float(c.b.deg), "ly": float(ly), "xyz": xyz.tolist()}
        )
    with solar_system_ephemeris.set("builtin"):
        for day in DATES:
            t = Time(day + " 12:00", scale="tt")
            sun = get_body_barycentric("sun", t)
            for name in PLANETS:
                where = get_body_barycentric(name, t) - sun
                out["planets"].append(
                    {"day": round(t.jd - 2451545.0, 6), "name": name, "au": _galactic(where)}
                )
        # Where on Earth the Sun is overhead, and the Moon's place seen from Earth's centre.
        out["sun_overhead"], out["moon"] = [], []
        for when in ("2026-03-20 12:00", "2026-06-21 03:00", "2026-12-24 18:30"):
            t = Time(when)
            s = get_body("sun", t).itrs.spherical
            out["sun_overhead"].append(
                {"day": round(t.jd - 2451545.0, 6),
                 "lon": round(float(s.lon.wrap_at(180 * u.deg).deg), 4),
                 "lat": round(float(s.lat.deg), 4)}
            )  # fmt: skip
            m = get_body_barycentric("moon", t) - get_body_barycentric("earth", t)
            out["moon"].append({"day": round(t.jd - 2451545.0, 6), "au": _galactic(m)})
    return out


if __name__ == "__main__":
    text = json.dumps(answers(), separators=(",", ":"))
    Path(sys.argv[1]).write_text(text + "\n", encoding="utf-8")
