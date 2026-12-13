"""Keeps the learning-marker convention in CLAUDE.md true for every Python file.

Study tier: PLUMBING

Every module under src/ and tests/ must declare its study tier on the third line of its
docstring. CORE and SUPPORTING modules must carry their required sections and appear in
docs/learning/LEARNING_MAP.md.
"""

import ast
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
LEARNING_MAP = ROOT / "docs" / "learning" / "LEARNING_MAP.md"
TIERS = ("CORE", "SUPPORTING", "PLUMBING")
CORE_SECTIONS = (
    "Learning map:",
    "What to understand:",
    "Why it is written this way:",
    "Alternatives considered:",
    "Check yourself:",
)
FILES = sorted(
    p.relative_to(ROOT).as_posix()
    for folder in ("src", "tests")
    for p in (ROOT / folder).rglob("*.py")
)


def docstring_of(rel_path: str) -> str:
    tree = ast.parse((ROOT / rel_path).read_text(encoding="utf-8"))
    return ast.get_docstring(tree, clean=False) or ""


def tier_of(rel_path: str) -> str | None:
    lines = docstring_of(rel_path).splitlines()
    if len(lines) >= 3 and lines[1] == "" and lines[2].startswith("Study tier: "):
        tier = lines[2].removeprefix("Study tier: ")
        return tier if tier in TIERS else None
    return None


def test_there_are_files_to_check():
    assert "src/starsearch/data/tess.py" in FILES


@pytest.mark.parametrize("rel_path", FILES)
def test_every_file_declares_a_valid_tier(rel_path):
    assert tier_of(rel_path), (
        f"{rel_path}: the module docstring must be a one-line summary, a blank line, then "
        f"'Study tier: CORE|SUPPORTING|PLUMBING' (see CLAUDE.md)"
    )


@pytest.mark.parametrize("rel_path", FILES)
def test_core_and_supporting_files_carry_their_sections(rel_path):
    tier, doc = tier_of(rel_path), docstring_of(rel_path)
    if tier == "CORE":
        missing = [s for s in CORE_SECTIONS if s not in doc]
        assert not missing, f"{rel_path} lacks CORE sections: {missing}"
    if tier == "SUPPORTING":
        assert "Approach and trade-offs:" in doc, f"{rel_path} lacks 'Approach and trade-offs:'"


@pytest.mark.parametrize("rel_path", FILES)
def test_core_and_supporting_files_are_in_the_learning_map(rel_path):
    if tier_of(rel_path) in ("CORE", "SUPPORTING"):
        assert f"`{rel_path}`" in LEARNING_MAP.read_text(encoding="utf-8"), (
            f"{rel_path} is {tier_of(rel_path)} but is not listed in {LEARNING_MAP.name}"
        )
