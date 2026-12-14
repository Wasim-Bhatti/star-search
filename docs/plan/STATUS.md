# Status

## Update 2026-12-14 (Phase 2, third wave)

`phase-2` head was `7416ecc` at the start of this wave; everything below is uncommitted.
The orchestrator added `scipy` to the dependencies because a clean install failed 12
tests without it; this wave's checks ran in a clean environment built only from
`pyproject.toml` (`python3 -m venv`, `pip install -e ".[dev]"`: numpy 2.5.5, astropy
8.0.3, scipy 1.18.1, pytest, ruff 0.17.7).

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `python -m pytest` | **226 passed, 4 deselected** (was 137 passed, 19 xfailed: the rolling-median specification now passes) |
| Slow test | `python -m pytest -m slow` | **1 passed** (it was xfailed: the rolling median now exists). 200,000 points, window 1,001: 0.14 s |
| Lint, format | `python -m ruff check .`, `python -m ruff format --check .` | clean |

New: CORE C1 and C2 (awaiting Wasim's review); TESS coverage; TIC joins by HIP, Gaia
ID and position; spectral-type estimates; the browser file format; light-curve display
files; the 50-star fixtures in `web/public/fixtures/map/` (69,686 bytes, largest file
15,592); F0 to F10 briefs.

## Update 2026-12-14 (Phase 2, second wave)

Phase 1 and the first wave are on GitHub (`Wasim-Bhatti/star-search`, `main`); this wave
is uncommitted on `phase-2`. Added: Ruff pinned to 0.17.7; a shared polite HTTPS client
(`src/starsearch/data/http.py`); the TIC lookup (`tic.py`); Gaia DR3, VizieR and AT-HYG
clients; the base catalogue build (`src/starsearch/mapdata/`); the VSX cross-match. No
CORE code.

| Check | Command | Result 2026-12-14 |
| --- | --- | --- |
| Unit tests | `python -m pytest` | **137 passed, 19 xfailed, 4 deselected** (was 66 passed) |
| Network tests | `python -m pytest -m network` | 3 passed |
| Slow tests | `python -m pytest -m slow` | 1 xfailed (unchanged) |
| Lint | `python -m ruff check .` | All checks passed |
| Format | `python -m ruff format --check .` | All files formatted |
| Base catalogue build | `python -m starsearch.mapdata.build --out <dir>` | 11,756 stars; 11,154 sure, 210 rough, 392 unknown; 3,482 VSX labels |

Files added to the repository's test data this wave: 16,560 bytes (largest file 8,784
bytes); all test data together: 68,400 bytes.

# Status on 2026-12-13 (Phase 2, first wave)

## In short

The Phase 1 state was accepted. On 2026-12-13 the orchestrator fixed the `.gitignore`
pattern that hid `src/starsearch/data/` and `docs/data/`. Phase 2's first wave then added
study-tier lines to every Python file with a test that keeps them, a live connectivity
check against the six first-set data services (all answered), and a tested loader for
one TESS light curve. No CORE code was written. Tests and Ruff pass.

Note: the orchestrator reported committing the Phase 1 state; in this working tree
`git log` still shows only commit `673ddd7`, so every change since is uncommitted.

## What exists

| Part | Path | State | How we know |
| --- | --- | --- | --- |
| Package and version | `src/starsearch/__init__.py` | Working | `tests/test_package.py` |
| TESS S3 path helper | `src/starsearch/data/tess.py` (`light_curve_prefix`) | Working; layout confirmed against the live bucket | `tests/test_tess_paths.py`; `docs/data/CONNECTIVITY.md` |
| TESS light-curve loader | `src/starsearch/data/tess.py` (`load_light_curve`, `read_light_curve`, `select_good_points`, `find_light_curve_key`) | Working | 14 offline tests in `tests/test_tess_load.py` on a saved 52 KB sample; one live test (skipped by default) loaded 18,278 points |
| Connectivity check | `src/starsearch/data/connectivity.py` | Working | Live run 2026-12-13: 6 of 6 OK; offline tests in `tests/test_connectivity.py` |
| Study-tier convention | every `.py` under `src/` and `tests/`; `tests/test_study_tiers.py` | Enforced | The tier test |
| Rolling median | `src/starsearch/algorithms/rolling_median.py` | Stub; CORE header written; 19 specification tests `xfail(strict)` | Read the code and tests |
| CI | `.github/workflows/ci.yml` | Defined; has never run (no remote) | `git remote` is empty |
| Map concept | `docs/design/` | Owned by the map designer | Read, not changed |

## Baseline checks

Run on 2026-12-13 from `/home/claude/star-search` with Python 3.13.18 in a temporary
virtual environment holding exactly what `pyproject.toml` declares (numpy 2.5.3,
astropy 8.0.3, boto3 1.44.23, matplotlib 3.11.2, pytest 9.2.0, ruff 0.17.7), installed
with `pip install -e ".[dev]"`.

| Check | Command | Phase 1 result | Now |
| --- | --- | --- | --- |
| Unit tests | `python -m pytest` | 10 passed, 19 xfailed, 1 deselected (working tree); exit 2 on a clean copy of the commit | **66 passed, 19 xfailed, 3 deselected** |
| Tests on exactly the files git would commit | copy of `git ls-files -co --exclude-standard`, `PYTHONPATH=src python -m pytest` | exit 2 (`starsearch.data` missing) | **66 passed, 19 xfailed, 3 deselected** (the previously failing check now passes) |
| Slow tests | `python -m pytest -m slow` | 1 xfailed | 1 xfailed |
| Network tests | `python -m pytest -m network` | did not exist | **2 passed** (live) |
| Connectivity | `python -m starsearch.data.connectivity` | did not exist | exit 0, 6 of 6 OK |
| Lint | `python -m ruff check .` | All checks passed | All checks passed |
| Format | `python -m ruff format --check .` | 15 files already formatted | **49 files already formatted** (see finding 2) |

## Findings

1. **Fixed: the data package was missing from git.** The orchestrator changed `data/`
   to `/data/` in `.gitignore`. `src/starsearch/data/`, `docs/data/` and
   `tests/data/*.fits` are now visible to git (checked with `git check-ignore`).
2. **Ruff 0.17 formats Python code blocks inside Markdown.** The Phase 1 data pages
   failed `ruff format --check` because of their example code; they were reformatted on
   2026-12-13. CI pins only `ruff>=0.5`, so the result depends on the Ruff version CI
   installs. Proposal: pin Ruff in `pyproject.toml` (not done: Wasim or the orchestrator
   to decide).
3. **Medium: CI has never run.** There is no remote. It pins Python 3.12; this machine
   ran 3.13.
4. **Upstream services are unreliable.** Of nine providers queried on 2026-12-13, four
   failed or stalled on the first try (Gaia's shared queue, Gaia's light-curve server,
   CDS SIMBAD and TAPVizieR, ZTF's API at 151 seconds). Code calling them needs
   timeouts, mirrors and caching; the connectivity check already falls back to a VizieR
   mirror.
5. **Security.** The loader validates IDs before any request, refuses a file whose
   header names a different star or sector, and caps the download at 50 MB. The
   connectivity check accepts only `https` URLs and reads at most 2 MB per response. No
   secrets exist or are needed.

## What could not be verified

- How CI behaves on GitHub's runners.
- Gaia DR4 epoch photometry access (the archive's data server was down).
- Counts of Gaia DR4 stars by distance (the archive was overloaded).
