"""Smoke test: the package imports and has a version.

Study tier: PLUMBING
"""

import starsearch


def test_package_has_a_version():
    assert starsearch.__version__
