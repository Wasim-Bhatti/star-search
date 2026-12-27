"""One list of the galaxies and quasars of all surveys: each once, with its number and its source.

Study tier: SUPPORTING

Approach and trade-offs:
    Six surveys and our own named galaxies overlap. The same galaxy may stand in five of them, a
    few seconds of arc apart and with slightly different redshifts. We go through them in order
    of trust: our named ones, then 2MRS (the only one of the whole sky, and right about big near
    galaxies, which the deep surveys often break into pieces), DESI, SDSS, GAMA, 6dFGS, 2dFGRS.
    What stands on a galaxy that we have, at about the same redshift, is that galaxy. What
    stands there at another redshift lies behind it or before it, and stays.

    True brightness is what one would measure in red light at 617 nanometres standing next to
    the galaxy. Its light arrives stretched, so we read the survey's magnitudes at the stretched
    wavelength, in a straight line between two bands. 6dFGS, 2dFGRS and 2MRS measured with other
    filters or on photographic plates. How far off they are is measured on the galaxies that
    DESI or SDSS has too, and taken away.

    There are more galaxies than we can send, so one rule cuts all surveys alike: how bright a
    galaxy must be, sliding smoothly with its distance (``faintest``). No step in it, so no
    shell in space can come from us. All of 2MRS stays, since it alone looks everywhere, and
    HIZOA's galaxies, which radio waves found behind the Milky Way.

    Quasars come from Quaia, which covers the whole sky evenly, down to a brightness in our sky
    that slides with distance as well. Its redshifts are rough. Where DESI or SDSS has the same
    quasar, theirs replace them, and for the bright ones so do those of Milliquas, the list of
    all known quasars. Bright ones that Quaia lacks are added from there. Where such a quasar
    sits in a galaxy that we have, only the brighter of the two is sent (``settled``).
"""

from __future__ import annotations

from dataclasses import dataclass, fields

import numpy as np
from scipy.spatial import cKDTree

from starsearch.data.galaxylists import BANDS, SPEED_OF_LIGHT, TO_AB
from starsearch.mapdata import deep, space

#: The lists by the number that a file has for them. 0: no number of its own, see its row.
LISTS = ("", "pgc", "desi", "sdss", "2mrs", "gama", "6df", "2df", "quaia", "measured", "hizoa",
         "milliquas")  # fmt: skip
CODE = {name: i for i, name in enumerate(LISTS)}
LY_PER_PC = deep.LY_PER_PC
RED, GREEN = 617.0, 469.0
#: What stands this close on the sky is one thing whatever the redshifts say (seconds of arc).
ON_TOP, NEAR = 2.0, 6.0
#: Round a big galaxy more is searched: at least this far, at most this far, or its own radius.
BIG_LEAST, BIG_MOST = 20.0, 600.0
#: HIZOA's places are only good to this (seconds of arc).
RADIO_BLUR = 240.0
#: Two magnitudes of one galaxy that differ by more: a survey took a piece for the whole.
PIECE = 0.7
#: Two redshifts of one galaxy differ by less than this, times (1 + z).
SAME_Z = 0.004
#: Galaxies nearer than this by redshift are left to the named list: their own motion is as
#: large as the stretching of space.
LEAST_Z = 0.002
#: No galaxy is truly brighter. What seems so has a wrong magnitude or a wrong redshift.
BRIGHTEST = -25.5
#: Billions of light years, and the true brightness (red, AB) that a galaxy must have to be sent.
LIMIT_AT = (0.0, 0.3, 0.6, 1.5, 3.0, 4.5, 6.0, 9.0, 16.0)
LIMIT = (-5.0, -17.5, -19.6, -21.25, -22.4, -23.1, -23.55, -24.2, -24.6)
#: The same for quasars, as the faintest they may be in our sky (Gaia's G). Near ones are few.
#: A quasar outshines its galaxy. By custom one that is truly fainter is only a bright nucleus.
QUASAR = -23.0
QUASARS_AT, QUASARS_TO = (0.0, 4.5, 9.0, 40.0), (20.0, 20.0, 18.8, 18.8)


@dataclass
class Galaxies:
    """Columns, one value a galaxy. ``row`` is the place among our named galaxies, or -1."""

    list: np.ndarray  # whose number ``id`` is
    id: np.ndarray
    by: np.ndarray  # who measured the distance
    l: np.ndarray  # noqa: E741
    b: np.ndarray
    ly: np.ndarray
    error: np.ndarray  # of the distance, as a share of it
    red: np.ndarray  # true brightness
    colour: np.ndarray  # green less red, true
    row: np.ndarray

    def pick(self, which: np.ndarray) -> Galaxies:
        return Galaxies(**{f.name: getattr(self, f.name)[which] for f in fields(self)})

    def __len__(self) -> int:
        return len(self.id)


def together(parts: list[Galaxies]) -> Galaxies:
    return Galaxies(
        **{f.name: np.concatenate([getattr(p, f.name) for p in parts]) for f in fields(Galaxies)}
    )


def light_at(mag: np.ndarray, bands: tuple[float, ...], nanometres: np.ndarray) -> np.ndarray:
    """Magnitudes at one wavelength for each row, in a straight line between its two nearest
    bands (over the logarithm of the wavelength). Beyond the last band the line goes on."""
    use = np.isfinite(bands)
    at, mag = np.log10(np.array(bands)[use]), np.asarray(mag, float)[:, use]
    x = np.log10(nanometres)
    k = np.clip(np.searchsorted(at, x) - 1, 0, len(at) - 2)
    rows = np.arange(len(mag))
    low, high = mag[rows, k], mag[rows, k + 1]
    return low + (high - low) * (x - at[k]) / (at[k + 1] - at[k])


def true_light(rows: np.ndarray, survey: str, ly: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """(true brightness in red, green less red) of each galaxy."""
    z = np.maximum(rows["z"].astype(float), 0)
    # Farther away is fainter, and stretched light is spread over a wider band.
    dimmer = 5 * np.log10(ly / LY_PER_PC / 10) + 2.5 * np.log10(1 + z)
    red = light_at(rows["mag"], BANDS[survey], RED * (1 + z))
    green = light_at(rows["mag"], BANDS[survey], GREEN * (1 + z))
    return red - dimmer, green - red


def quasar_light(rows: np.ndarray, ly: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """The same for quasars, whose light is much alike at all wavelengths: it falls as the root
    of the frequency (Vanden Berk and others 2001, AJ 122, 549). So one band is enough."""
    z = rows["z"].astype(float)
    red = rows["mag"][:, 1] - 5 * np.log10(ly / LY_PER_PC / 10) - 1.25 * np.log10(1 + z)
    return red.astype(float), np.full(len(rows), 0.15)


def placed(
    rows: np.ndarray, survey: str, quasars: bool = False, least_z: float = LEAST_Z
) -> Galaxies:
    """A survey's rows with distances. Those without a sensible redshift are left out."""
    l_b = space.in_our_axes(np.column_stack([rows["ra"], rows["dec"], rows["z"]]))
    z = space.without_our_motion(l_b[:, 0], l_b[:, 1], rows["z"])
    ok = (z > least_z) & (z < 7)
    # The nearest ones come towards us, or nearly so. Their distance by redshift means nothing.
    rows, l_b, z = rows[ok], l_b[ok], np.maximum(z[ok], 1e-4)
    ly = deep.comoving_ly(z)
    red, colour = quasar_light(rows, ly) if quasars else true_light(rows, survey, ly)
    dz = np.hypot(np.nan_to_num(rows["dz"].astype(float)), 300 / SPEED_OF_LIGHT * (1 + z))
    error = (deep.comoving_ly(z + dz) - deep.comoving_ly(np.maximum(z - dz, 1e-5))) / 2 / ly
    code = np.full(len(rows), CODE[survey], np.uint8)
    return Galaxies(
        code, rows["id"].astype(np.uint64), code.copy(), l_b[:, 0], l_b[:, 1], ly, error,
        red, colour, np.full(len(rows), -1),
    )  # fmt: skip


def redshift(ly: np.ndarray) -> np.ndarray:
    """Back from a distance, for comparing two of them the way they were measured."""
    z = np.concatenate([np.linspace(0, 0.1, 2000), np.linspace(0.1, 8, 20000)[1:]])
    return np.interp(ly, deep.comoving_ly(z), z)


def chord(arcsec) -> np.ndarray:
    return 2 * np.sin(np.radians(np.asarray(arcsec) / 3600) / 2)


def absorbed(
    big: Galaxies, big_z: np.ndarray, reach: np.ndarray, small: Galaxies
) -> tuple[np.ndarray, np.ndarray]:
    """For each of ``small`` the row of ``big`` that it is, or is a piece of; else -1. And for
    each of ``big`` the nearest of those, or -1. ``reach`` is in seconds of arc; ``big_z`` is NaN
    where a galaxy was never measured by its redshift."""
    sky = cKDTree(space.direction(small.l, small.b))
    at, z = space.direction(big.l, big.b), redshift(small.ly)
    into, best = np.full(len(small), -1), np.full(len(big), -1)
    for i, close in enumerate(sky.query_ball_point(at, chord(reach))):
        if not close:
            continue
        c = np.array(close)
        off = np.linalg.norm(sky.data[c] - at[i], axis=1)
        alike = np.abs(z[c] - big_z[i]) < SAME_Z if np.isfinite(big_z[i]) else z[c] < 0.01
        same = alike | (off < chord(ON_TOP))
        c, off = c[same], off[same]
        if len(c):
            into[c] = i
            best[i] = c[np.argmin(off)]
    return into, best


def again(g: Galaxies) -> np.ndarray:
    """Which rows repeat an earlier one."""
    pairs = cKDTree(space.direction(g.l, g.b)).query_pairs(chord(NEAR), output_type="ndarray")
    pairs.sort(axis=1)
    first, second = pairs[np.lexsort(pairs.T[::-1])].T
    z = redshift(g.ly)
    apart = np.linalg.norm(
        space.direction(g.l[first], g.b[first]) - space.direction(g.l[second], g.b[second]), axis=1
    )
    same = (np.abs(z[first] - z[second]) < SAME_Z * (1 + z[first])) | (apart < chord(ON_TOP))
    out = np.zeros(len(g), bool)
    # why a loop: a row that is itself a repeat must not take others with it.
    for i, j in zip(first[same].tolist(), second[same].tolist(), strict=True):
        if not out[i]:
            out[j] = True
    return out


def faintest(ly: np.ndarray) -> np.ndarray:
    return np.interp(np.asarray(ly) / 1e9, LIMIT_AT, LIMIT)


def shift_to(standard: Galaxies, other: Galaxies) -> tuple[float, float, int]:
    """What to add to the brightness and the colour of ``other`` so that galaxies in both agree,
    and how many those are. Middle values, so a few wrong pairs do no harm."""
    apart, which = cKDTree(space.direction(standard.l, standard.b)).query(
        space.direction(other.l, other.b)
    )
    ok = (apart < chord(3)) & (np.abs(standard.ly[which] / other.ly - 1) < 0.02)
    ok &= np.isfinite(standard.red[which]) & np.isfinite(other.red)
    if ok.sum() < 200:
        raise ValueError(f"only {ok.sum()} galaxies in both surveys: too few to compare them")
    red = np.median((standard.red[which] - other.red)[ok])
    return float(red), float(np.nanmedian((standard.colour[which] - other.colour)[ok])), ok.sum()


def adopt(big: Galaxies, best: np.ndarray, small: Galaxies) -> None:
    """Where ``big`` lacks its brightness or colour, take that of the same galaxy in ``small``,
    allowing for the distance that we believe. A colour is not taken from a mere piece."""
    red = np.full(len(big), np.nan)
    hit = best >= 0
    s = best[hit]
    red[hit] = small.red[s] + 5 * np.log10(small.ly[s] / big.ly[hit])
    big.red = np.where(np.isfinite(big.red), big.red, red)
    use = np.flatnonzero((np.abs(red - big.red) < PIECE) & ~np.isfinite(big.colour))
    big.colour[use] = small.colour[best[use]]


def build(
    named: Galaxies,
    named_z: np.ndarray,
    named_reach: np.ndarray,
    surveys: dict[str, Galaxies],
    near: Galaxies,
    radio: Galaxies,
) -> tuple[Galaxies, dict[str, int]]:
    """The whole list, named galaxies first and in their order. ``surveys`` in order of trust,
    2MRS first; of ``radio`` only what none of them has. ``near`` is 2MRS once more, with the
    galaxies too near for a distance by redshift, and gives brightness only. Also what was left
    out, and why."""
    lost: dict[str, int] = {}
    standard = together([surveys["desi"], surveys["sdss"]])
    for name in ("2mrs", "gama", "6df", "2df"):
        s = surveys[name]
        red, colour, count = shift_to(standard, s)
        s.red += red
        s.colour += colour
        if name == "2mrs":
            shift = red
        print(f"  {name}: {red:+.2f} in brightness, {colour:+.2f} in colour, by {count:,} pairs")
    # Infrared light says nothing about the colour an eye would see.
    surveys["2mrs"].colour[:] = np.nan
    whole_sky = surveys["2mrs"]
    rest = together([s for name, s in surveys.items() if name != "2mrs"])
    with np.errstate(invalid="ignore"):
        wrong = ~(rest.red > BRIGHTEST)
        # A little deeper than what is sent, so that a repeat is known by its brighter twin.
        dim = rest.red > faintest(rest.ly) + 0.5
    lost["no true brightness, or more than a galaxy can have"] = int(wrong.sum())
    rest = rest.pick(~wrong & ~dim)
    print(f"  {len(rest):,} bright enough, with repeats")

    into, best = absorbed(named, named_z, named_reach, whole_sky)
    adopt(named, best, whole_sky)
    apart, which = cKDTree(space.direction(near.l, near.b)).query(space.direction(named.l, named.b))
    near.red += shift
    adopt(named, np.where(apart < chord(BIG_LEAST), which, -1), near)
    lost["2mrs: a named galaxy"] = int((into >= 0).sum())
    whole_sky = whole_sky.pick(into < 0)
    into, best = absorbed(named, named_z, named_reach, rest)
    adopt(named, best, rest)
    lost["others: a named galaxy or a piece of one"] = int((into >= 0).sum())
    rest = rest.pick(into < 0)
    reach = np.full(len(whole_sky), BIG_LEAST)
    into, best = absorbed(whole_sky, redshift(whole_sky.ly), reach, rest)
    adopt(whole_sky, best, rest)
    lost["others: a galaxy of 2mrs or a piece of one"] = int((into >= 0).sum())
    rest = rest.pick(into < 0)
    twice = again(rest)
    lost["others: in two surveys"] = int(twice.sum())
    rest = rest.pick(~twice)
    rest = rest.pick(rest.red <= faintest(rest.ly))
    seen = together([named, whole_sky, rest])
    apart, which = cKDTree(space.direction(seen.l, seen.b)).query(
        space.direction(radio.l, radio.b), k=8, distance_upper_bound=chord(RADIO_BLUR)
    )
    z = np.append(redshift(seen.ly), np.inf)
    # A named galaxy's distance was measured, so its redshift says more than its distance.
    z[: len(named)] = np.where(np.isfinite(named_z), named_z, z[: len(named)])
    known = (np.abs(z[which] - redshift(radio.ly)[:, None]) < SAME_Z).any(axis=1)
    lost["hizoa: known from its light"] = int(known.sum())
    return together([seen, radio.pick(~known)]), lost


def lacking(rows: np.ndarray, listed: np.ndarray) -> np.ndarray:
    """Which of ``rows`` are not among ``listed``, by their place on the sky."""
    at = [space.direction(r["ra"], r["dec"]) for r in (rows, listed)]
    return cKDTree(at[1]).query(at[0])[0] > chord(ON_TOP)


def outshining(rows: np.ndarray, kind: np.ndarray) -> np.ndarray:
    """Which of Milliquas' rows are quasars by custom. It files a quasar whose galaxy shows round
    it as a galaxy with a bright core ("A"), and most of those cores are fainter than quasars."""
    z = np.maximum(rows["z"], 1e-4)
    return (kind != "A") | (quasar_light(rows, deep.comoving_ly(z))[0] < QUASAR)


def settled(g: Galaxies, q: Galaxies, blazar: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """(galaxies to take out, quasars to keep) where both lists have the same thing. A quasar
    that takes a galaxy's place takes its number too, so that addresses go on working."""
    apart, which = cKDTree(space.direction(g.l, g.b)).query(space.direction(q.l, q.b))
    z = redshift(q.ly)
    alike = np.abs(z - redshift(g.ly[which])) < SAME_Z * (1 + z)
    same = (apart < chord(ON_TOP)) | ((apart < chord(NEAR)) & alike)
    wins = same & ~blazar & (q.red < QUASAR) & (g.row[which] < 0)
    out = np.zeros(len(g), bool)
    out[which[wins]] = True
    ours = wins & (g.list[which] == CODE["pgc"])
    q.id[ours], q.list[ours] = g.id[which[ours]], CODE["pgc"]
    return out, wins | ~same


def quasars(rows: np.ndarray, exact: dict[str, Galaxies], more: Galaxies | None = None) -> Galaxies:
    """Quaia's quasars, with the exact distances of others where the same one is there, and
    ``more`` that it lacks."""
    quaia = placed(rows, "quaia", quasars=True)
    g = dict(zip(rows["id"].tolist(), rows["mag"][:, 1] - TO_AB["quaia"][1], strict=True))
    seen = np.array([g[i] for i in quaia.id.tolist()])
    quaia = quaia.pick(seen < np.interp(quaia.ly / 1e9, QUASARS_AT, QUASARS_TO))
    at = space.direction(quaia.l, quaia.b)
    sure = np.zeros(len(quaia), bool)
    for name, other in exact.items():
        apart, which = cKDTree(space.direction(other.l, other.b)).query(at)
        use = (apart < chord(ON_TOP)) & ~sure
        ratio = quaia.ly[use] / other.ly[which[use]]
        quaia.red[use] += 5 * np.log10(ratio)
        quaia.ly[use], quaia.error[use] = other.ly[which[use]], other.error[which[use]]
        quaia.by[use] = CODE[name]
        sure |= use
    # Two spots of light within a second or so are one quasar, or one seen twice through a lens.
    all_of_them = together([quaia, more]) if more is not None else quaia
    return all_of_them.pick(~again(all_of_them))
