# star-search

A search engine for stars. Give it one star, and it finds others whose brightness
changes in the same way.

It is built as five small tools, one at a time. Each tool is useful on its own and
becomes a part of the search engine.

| Tool | What it does | Status |
| --- | --- | --- |
| 1. Light curve viewer | Fetches one star's brightness record, cleans it, returns data and a plot | In progress |
| 2. Fingerprint | Turns a light curve into a short list of numbers | Not started |
| 3. Twin finder | Returns the ten stars most like a given one | Not started |
| 4. Oddity ranking | Scores how unusual each star is; refreshes when new data lands | Not started |
| 5. Explorer | An interactive site to browse, compare and explain | Not started |

## Start here

1. [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md): what this is and why
2. [docs/tools/01-light-curve-viewer.md](docs/tools/01-light-curve-viewer.md): the current tool and its exercises
3. [docs/PROGRESS.md](docs/PROGRESS.md): where things stand
4. [docs/STUDY.md](docs/STUDY.md): the concepts behind it, explained plainly

## Setup (Windows PowerShell)

Python 3.11 or newer is required.

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -e ".[dev]"
python -m pytest
python -m ruff check .
```

On a fresh checkout, `pytest` reports the rolling-median tests as `xfailed`. They are
the specification for the first algorithm you write. See the Tool 1 document.

## Data

Light curves come from NASA's TESS mission. The files sit in the public S3 bucket
`stpubdata` in `us-east-1` and need no AWS account to read.
