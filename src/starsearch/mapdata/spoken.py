"""The names people say, for clusters, nebulae and galaxies: "Messier 2", not "NGC 7089".

Study tier: SUPPORTING

Approach and trade-offs:
    Catalogues call things by number, and so did our lists. A card is found, told about and
    counted as a wonder by its title, so the title should be what people say: Messier's number,
    or the nickname where nearly everybody uses one. The number is not lost, since the guide's
    list of other names keeps it, and that is where the search looks.

    One table serves the steps that write names (``deep.py``, ``moregalaxies.py``, ``nebulae.py``,
    ``guide.py``).
    Inside, those steps go on working with the numbers, for that is how one catalogue is matched
    with another; only what they write carries the spoken name.
"""

from __future__ import annotations

MESSIER = {
    "clusters": {7: 6475, 18: 6613, 21: 6531, 23: 6494, 25: "IC 4725", 26: 6694, 29: 6913,
                 34: 1039, 35: 2168, 36: 1960, 37: 2099, 38: 1912, 41: 2287, 46: 2437,
                 47: 2422, 48: 2548, 50: 2323, 52: 7654, 67: 2682, 93: 2447, 103: 581},
    "globulars": {2: 7089, 3: 5272, 4: 6121, 5: 5904, 9: 6333, 10: 6254, 12: 6218, 14: 6402,
                  15: 7078, 19: 6273, 22: 6656, 28: 6626, 30: 7099, 53: 5024, 54: 6715, 55: 6809,
                  56: 6779, 62: 6266, 68: 4590, 69: 6637, 70: 6681, 71: 6838, 72: 6981, 75: 6864,
                  79: 1904, 80: 6093, 92: 6341, 107: 6171},
}  # fmt: skip
#: By our list: the catalogue's name, and what people say.
SPOKEN: dict[str, dict[str, str]] = {
    layer: {n if isinstance(n, str) else f"NGC {n}": f"Messier {m}" for m, n in numbers.items()}
    for layer, numbers in MESSIER.items()
}
SPOKEN["clusters"] |= {
    "NGC 6405": "Butterfly Cluster", "NGC 6705": "Wild Duck Cluster", "NGC 4755": "Jewel Box",
    "NGC 3532": "Wishing Well Cluster", "NGC 457": "Owl Cluster", "IC 2602": "Southern Pleiades",
    "Melotte 111": "Coma Star Cluster", "Melotte 20": "Alpha Persei Cluster",
}  # fmt: skip
SPOKEN["globulars"] |= {"NGC 2419": "Intergalactic Wanderer", "Pal 5": "Palomar 5"}
SPOKEN["nebulae"] = {
    "NGC 650/1": "Little Dumbbell Nebula", "Hen 3-1357": "Stingray Nebula",
    "MyCn 18": "Engraved Hourglass Nebula", "IC 418": "Spirograph Nebula",
    "NGC 6826": "Blinking Planetary", "NGC 1514": "Crystal Ball Nebula",
    "NGC 2346": "Crimson Butterfly Nebula", "NGC 6751": "Glowing Eye Nebula",
    "IC 4406": "Retina Nebula", "Abell 21": "Medusa Nebula", "Sh 2-101": "Tulip Nebula",
    "W50": "Manatee Nebula", "NGC 2264": "Cone Nebula", "RCW 86": "Supernova 185",
}  # fmt: skip
#: Galaxies with a number of Messier keep it: people say "Messier 64" as often as its nickname.
SPOKEN["galaxies"] = {
    "NGC 253": "Sculptor Galaxy", "NGC 1275": "Perseus A", "NGC 1313": "Topsy Turvy Galaxy",
    "NGC 1316": "Fornax A", "NGC 1365": "Great Barred Spiral Galaxy",
    "NGC 2841": "Tiger's Eye Galaxy", "NGC 3115": "Spindle Galaxy",
    "NGC 3521": "Bubble Galaxy", "NGC 3628": "Hamburger Galaxy", "NGC 4038": "Antennae Galaxies",
    "NGC 4565": "Needle Galaxy", "NGC 4622": "Backward Galaxy", "NGC 4631": "Whale Galaxy",
    "NGC 5907": "Splinter Galaxy", "NGC 6822": "Barnard's Galaxy", "NGC 6946": "Fireworks Galaxy",
    "NGC 7742": "Fried Egg Galaxy", "UGC 2885": "Rubin's Galaxy", "IC 342": "Hidden Galaxy",
}  # fmt: skip
#: Numbers that people say too, for the things that go by a nickname.
ALSO = {
    "clusters:NGC 6405": ["Messier 6"], "clusters:NGC 6705": ["Messier 11"],
    "nebulae:NGC 650/1": ["Messier 76"],
}  # fmt: skip
NUMBER = {layer: {new: old for old, new in names.items()} for layer, names in SPOKEN.items()}


def spoken(layer: str, name: str) -> str:
    """What people say for a catalogue's name; the name itself where they say nothing else."""
    return SPOKEN.get(layer, {}).get(name, name)


def number(layer: str, name: str) -> str:
    """The catalogue's name again, for matching one list with another."""
    return NUMBER.get(layer, {}).get(name, name)


def others(layer: str, name: str) -> list[str]:
    """The other names a thing is looked for by once it has its spoken one."""
    old = number(layer, name)
    return ALSO.get(f"{layer}:{old}", []) + ([old] if old != spoken(layer, old) else [])
