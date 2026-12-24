"""The files the browser's table reader is tested on, and what Astropy makes of the same rows.

Study tier: SUPPORTING

Approach and trade-offs:
    The reader in `web/src/lib/open/` is ours, so its test files must not be. Astropy writes them
    here, and works out where each row is in space. The files are kept in the repository; this
    test makes them again and compares, so they cannot drift from what Astropy says. To renew
    them after a wanted change, run this file as a program.
"""

import io
import json
from pathlib import Path

import numpy as np
from astropy import units as u
from astropy.coordinates import SkyCoord
from astropy.cosmology import Planck18
from astropy.io import fits
from astropy.io.votable import from_table, writeto
from astropy.table import Table

HERE = Path(__file__).parent.parent / "web/src/lib/open/fixtures"


def stars() -> Table:
    table = Table()
    table["Name"] = ["Sirius", "Vega", "Barnard's Star", "Too far", "Behind us"]
    table["RAJ2000"] = np.array([101.28715533, 279.23473479, 269.45207500, 10.0, 200.0])
    table["DEJ2000"] = np.array([-16.71611586, 38.78368896, 4.69336497, 5.0, -5.0])
    table["Plx"] = np.array([379.21, 130.23, 546.98, 1.0, -0.4], dtype=np.float32)
    table["e_Plx"] = np.array([1.58, 0.36, 0.04, 0.9, 0.3], dtype=np.float32)
    table["Hits"] = np.array([5, -2, 700, 0, 32000], dtype=np.int16)
    table["Big"] = np.array([2**40, 1, 2, 3, 4], dtype=np.int64)
    table["Pair"] = np.arange(10, dtype=np.float64).reshape(5, 2)
    for name, unit in (("RAJ2000", "deg"), ("DEJ2000", "deg"), ("Plx", "mas"), ("e_Plx", "mas")):
        table[name].unit = unit
    return table


def galaxies() -> Table:
    table = Table()
    table["id"] = ["a", "b", "c"]
    table["ra"] = np.array([150.0, 53.1625, 12.5]) * u.deg
    table["dec"] = np.array([2.2, -27.7914, 80.0]) * u.deg
    table["z"] = np.array([0.1, 1.0, 6.0])
    return table


def made() -> dict[str, bytes]:
    first = io.BytesIO()
    # A picture first, as many real files have, so that the reader must step over it.
    picture = fits.ImageHDU(np.zeros((7, 11), dtype=np.float32))
    fits.HDUList([fits.PrimaryHDU(), picture, fits.table_to_hdu(stars())]).writeto(first)
    second = io.BytesIO()
    votable = from_table(galaxies())
    votable.get_first_table().format = "tabledata"
    writeto(votable, second)
    where = []
    for table, name, dist in (
        (stars(), ("RAJ2000", "DEJ2000"), lambda t: 1000 / np.asarray(t["Plx"], float)),
        (galaxies(), ("ra", "dec"), lambda t: Planck18.comoving_distance(t["z"]).to_value(u.pc)),
    ):
        with np.errstate(divide="ignore", invalid="ignore"):
            pc = np.asarray(dist(table))
        at = SkyCoord(table[name[0]], table[name[1]], unit="deg").galactic.cartesian.xyz.value.T
        where.append((at * pc[:, None] * u.pc.to(u.lyr)).tolist())
    truth = {"stars": where[0][:3], "galaxies": where[1]}
    return {
        "stars.fits": first.getvalue(),
        "galaxies.vot": second.getvalue(),
        "expected.json": (json.dumps(truth, indent=1) + "\n").encode(),
    }


def test_the_kept_files_are_what_astropy_writes():
    new = made()
    assert (HERE / "stars.fits").read_bytes() == new["stars.fits"]
    old, now = json.loads((HERE / "expected.json").read_text()), json.loads(new["expected.json"])
    for key in now:
        np.testing.assert_allclose(old[key], now[key], rtol=1e-9)
    # The VOTable carries Astropy's version number, so its rows are compared and not its bytes.
    rows = Table.read(HERE / "galaxies.vot", format="votable")
    np.testing.assert_allclose(rows["z"], galaxies()["z"])


if __name__ == "__main__":
    for file, body in made().items():
        (HERE / file).write_bytes(body)
        print(file, len(body))
