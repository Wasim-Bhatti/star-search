"""Where TESS light curves live in the public S3 bucket, and how to read one.

Study tier: SUPPORTING

Approach and trade-offs:
    We read the SPOC 2-minute light curve file (key ending ``_lc.fits``) straight from
    the public ``stpubdata`` bucket without signing requests, so no AWS account is
    needed. From it we keep the PDCSAP flux, which has known instrument effects
    removed, rather than the raw SAP flux: PDCSAP is better for comparing the shapes of
    different stars, but its correction can also soften real slow variability. We drop
    every point whose quality flag is not zero, rather than choosing a mask of
    "harmless" flags: this loses some usable points but never lets a spacecraft event
    look like a dip in the star. Points with a missing time or flux are dropped too.
    The bucket layout was confirmed against the live bucket on 2026-12-13 (see
    docs/data/CONNECTIVITY.md).
"""

from __future__ import annotations

import io
from dataclasses import dataclass
from typing import Any

import numpy as np
from astropy.io import fits

BUCKET = "stpubdata"
REGION = "us-east-1"
LIGHT_CURVE_SUFFIX = "_lc.fits"

_TIC_DIGITS = 16
_MAX_SECTOR = 9999
# One SPOC 2-minute light curve file is about 2 MB; refuse anything far larger.
_MAX_FILE_BYTES = 50_000_000


@dataclass(frozen=True)
class LightCurve:
    """One star's usable measurements from one TESS sector.

    ``time`` is in days (BTJD: BJD minus 2457000), ``flux`` is PDCSAP flux in
    electrons per second. Both are float64 arrays of equal length, in time order.
    """

    tic_id: int
    sector: int
    time: np.ndarray
    flux: np.ndarray


def _check_ids(sector: int, tic_id: int) -> None:
    if not isinstance(sector, int) or isinstance(sector, bool):
        raise TypeError(f"sector must be an int, got {type(sector).__name__}")
    if not isinstance(tic_id, int) or isinstance(tic_id, bool):
        raise TypeError(f"tic_id must be an int, got {type(tic_id).__name__}")
    if not 1 <= sector <= _MAX_SECTOR:
        raise ValueError(f"sector must be between 1 and {_MAX_SECTOR}, got {sector}")
    if tic_id < 1:
        raise ValueError(f"tic_id must be 1 or more, got {tic_id}")
    if len(str(tic_id)) > _TIC_DIGITS:
        raise ValueError(f"tic_id has more than {_TIC_DIGITS} digits: {tic_id}")


def light_curve_prefix(sector: int, tic_id: int) -> str:
    """Return the S3 key prefix that holds one star's light curve for one sector.

    The star's TIC ID is padded to 16 digits and split into four groups of four, and
    each group becomes a folder.

    >>> light_curve_prefix(1, 25155310)
    'tess/public/tid/s0001/0000/0000/2515/5310/'

    Args:
        sector: The TESS sector number, starting at 1.
        tic_id: The star's TESS Input Catalog number.

    Raises:
        ValueError: If either number is less than 1, the sector has more than four
            digits, or the TIC ID has more than 16 digits.
        TypeError: If either argument is not an int.
    """
    _check_ids(sector, tic_id)
    padded = f"{tic_id:0{_TIC_DIGITS}d}"
    groups = "/".join(padded[i : i + 4] for i in range(0, _TIC_DIGITS, 4))
    return f"tess/public/tid/s{sector:04d}/{groups}/"


def select_good_points(
    time: np.ndarray, flux: np.ndarray, quality: np.ndarray
) -> tuple[np.ndarray, np.ndarray]:
    """Keep the points whose quality flag is 0 and whose time and flux are finite.

    Returns new float64 arrays; the inputs are not modified.

    Raises:
        ValueError: If the three arrays differ in length.
    """
    time = np.asarray(time, dtype=np.float64)
    flux = np.asarray(flux, dtype=np.float64)
    quality = np.asarray(quality)
    if not (time.shape == flux.shape == quality.shape) or time.ndim != 1:
        raise ValueError("time, flux and quality must be 1-D arrays of the same length")
    keep = (quality == 0) & np.isfinite(time) & np.isfinite(flux)
    return time[keep].copy(), flux[keep].copy()


def read_light_curve(data: bytes, sector: int, tic_id: int) -> LightCurve:
    """Parse the bytes of a SPOC ``_lc.fits`` file and return its usable points.

    The file's own TICID and SECTOR header values must match the ones asked for, so a
    wrong or mislabelled file is refused instead of silently returned.

    Raises:
        ValueError: If the file is not a TESS light curve for this star and sector, or
            lacks the TIME, PDCSAP_FLUX or QUALITY columns.
    """
    _check_ids(sector, tic_id)
    try:
        hdul = fits.open(io.BytesIO(data), memmap=False)
    except OSError as exc:
        raise ValueError(f"not a readable FITS file: {exc}") from exc
    with hdul:
        header = hdul[0].header
        if header.get("TICID") != tic_id or header.get("SECTOR") != sector:
            raise ValueError(
                f"file is for TIC {header.get('TICID')} sector {header.get('SECTOR')}, "
                f"not TIC {tic_id} sector {sector}"
            )
        if len(hdul) < 2 or hdul[1].name != "LIGHTCURVE":
            raise ValueError("file has no LIGHTCURVE table in HDU 1")
        table = hdul[1].data
        missing = {"TIME", "PDCSAP_FLUX", "QUALITY"} - set(table.columns.names)
        if missing:
            raise ValueError(f"light curve table lacks columns: {sorted(missing)}")
        time, flux = select_good_points(table["TIME"], table["PDCSAP_FLUX"], table["QUALITY"])
    return LightCurve(tic_id=tic_id, sector=sector, time=time, flux=flux)


def find_light_curve_key(client: Any, sector: int, tic_id: int) -> str:
    """Return the S3 key of the star's ``_lc.fits`` file for one sector.

    ``client`` is a boto3 S3 client (or anything with the same ``list_objects_v2``).

    Raises:
        LookupError: If no light curve file exists for that star and sector.
    """
    prefix = light_curve_prefix(sector, tic_id)
    response = client.list_objects_v2(Bucket=BUCKET, Prefix=prefix)
    keys = [obj["Key"] for obj in response.get("Contents", [])]
    matches = sorted(k for k in keys if k.endswith(LIGHT_CURVE_SUFFIX))
    if not matches:
        raise LookupError(f"no light curve for TIC {tic_id} in sector {sector}")
    return matches[0]


def anonymous_s3_client() -> Any:
    """Return a boto3 S3 client for us-east-1 that sends unsigned requests."""
    import boto3
    from botocore import UNSIGNED
    from botocore.config import Config

    return boto3.client("s3", region_name=REGION, config=Config(signature_version=UNSIGNED))


def load_light_curve(sector: int, tic_id: int, client: Any = None) -> LightCurve:
    """Fetch one star's light curve for one sector and return its usable measurements.

    Steps: list the objects under ``light_curve_prefix(sector, tic_id)`` in ``BUCKET``,
    pick the key ending in ``_lc.fits``, download it into memory, and parse it with
    :func:`read_light_curve`.

    Args:
        sector: The TESS sector number.
        tic_id: The star's TIC ID.
        client: A boto3 S3 client. Defaults to an anonymous client (no AWS account).

    Raises:
        LookupError: If the star has no 2-minute light curve in that sector.
        ValueError: If the file is too large or is not the expected light curve.
    """
    _check_ids(sector, tic_id)
    if client is None:
        client = anonymous_s3_client()
    key = find_light_curve_key(client, sector, tic_id)
    obj = client.get_object(Bucket=BUCKET, Key=key)
    size = obj.get("ContentLength", 0)
    if size > _MAX_FILE_BYTES:
        raise ValueError(f"{key} is {size} bytes, more than the {_MAX_FILE_BYTES} limit")
    return read_light_curve(obj["Body"].read(), sector, tic_id)
