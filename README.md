# star-search

Star Search matches stars by how their light changes. Give it one star, and it finds
others whose brightness changes in the same way.

The aim is one product for amateur astronomers and students first, and for research
later: a map with Earth at the centre that zooms out through ever more distant stars,
with filters on brightness, colour, motion, size, distance and how a star's light
changes, and the same data open to AI agents through reproducible tools. It is also a
serious research and personal project for Wasim Bhatti, who studies the core ideas as
they are built. The decided focus is in [docs/product/FOCUS.md](docs/product/FOCUS.md).

## Status on 2026-12-13

Phase 2 is under way. Working on 2026-12-14: a loader for one TESS light curve, a TIC
lookup, a live check that the chosen data services answer, and a build that makes the
map's base catalogue (11,756 stars within 100 light years or visible to the eye, with
honest distances, temperatures and variable-star labels). Not written yet: the
algorithms that match stars, the map itself and the agent tools. The first public map is
planned for late December 2026 or early January 2027 (`docs/plan/WORK_PLAN.md`).
Star Search is non-commercial. Details are in [docs/plan/STATUS.md](docs/plan/STATUS.md).

The engine is planned as five small tools, built one at a time.

| Tool | What it does | Status |
| --- | --- | --- |
| 1. Light curve viewer | Fetches one star's brightness record, cleans it, returns data and a plot | Started: path helper and loader written and tested; rolling median and plot not written |
| 2. Fingerprint | Turns a light curve into a short list of numbers | Not started |
| 3. Twin finder | Returns the ten stars most like a given one | Not started |
| 4. Oddity ranking | Scores how unusual each star is; refreshes when new data lands | Not started |
| 5. Explorer | The Earth-centred sky map with filters and panels | Concept in `docs/design/`; data needs in `docs/data/MAP_DATA.md` |

## Who writes the code

AI agents write all of the code. The code Wasim must study is marked: every source
file declares a study tier (CORE, SUPPORTING or PLUMBING), and CORE code arrives in
small changes with a walkthrough. The rules are in [CLAUDE.md](CLAUDE.md) and the
study order is in [docs/learning/LEARNING_MAP.md](docs/learning/LEARNING_MAP.md).

## Start here

1. [docs/README.md](docs/README.md): the map of every doc
2. [docs/product/PROJECT_OVERVIEW.md](docs/product/PROJECT_OVERVIEW.md): what this is and why
3. [docs/data/SOURCES.md](docs/data/SOURCES.md): the open data we can use, and how
4. [docs/plan/PROGRESS.md](docs/plan/PROGRESS.md): where things stand
5. [docs/learning/STUDY.md](docs/learning/STUDY.md): the concepts behind it, explained plainly

## Setup (Windows PowerShell)

Python 3.11 or newer is required.

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -e ".[dev]"
python -m pytest
python -m ruff check .
python -m ruff format --check .
```

On macOS or Linux use `python3 -m venv .venv` and `source .venv/bin/activate`.

On a fresh checkout, `pytest` reports the rolling-median tests as `xfailed`. They are
the specification for the first CORE algorithm. See the Tool 1 document.

Tests never need the network. Two tests that call live services are skipped by
default; run them with `python -m pytest -m network`. To check that every chosen data
service answers, run `python -m starsearch.data.connectivity`. To build the map's base
catalogue (about two minutes, about 35 MB downloaded and then deleted), run
`python -m starsearch.mapdata.build --out data/map`; `data/` is ignored by git.

Note: Ruff 0.17 also formats Python code blocks inside Markdown files, so
`ruff format --check .` covers the docs too.

## Data

Light curves come from NASA's TESS mission. The files sit in the public S3 bucket
`stpubdata` in `us-east-1` and need no AWS account to read. Every other source we
might use, with its access rules and licence, is in
[docs/data/SOURCES.md](docs/data/SOURCES.md).
