# CLAUDE.md

Instructions for any AI coding agent working in this repository.

## What this project is

star-search is a search engine for stars, built from TESS light curves in five small
tools. It is also how Wasim is learning Python, algorithms and AWS well enough to pass
technical interviews. Both goals matter. When they pull apart, the learning goal wins.

Read `docs/PROJECT_OVERVIEW.md` and `docs/PROGRESS.md` at the start of every session.

## Who writes what

**Wasim writes the algorithms.** Everything under `src/starsearch/algorithms/` is his to
write by hand, and so is any function a tool document marks as an exercise.

For that code, do not write or rewrite the implementation. Instead:

- Explain the idea, then let him try.
- Give a hint before an answer, and a smaller hint before a bigger one.
- Review what he wrote: correctness first, then complexity, then style.
- Write or extend tests that pin down the behaviour.
- Show a worked example on paper-sized input when he is stuck.

If he asks you outright to write an algorithm, say that this file asks you not to, and
check that he means it. It is his project, so his answer decides.

**You may write the plumbing:** packaging, CI, Docker, Terraform, API routing, test
scaffolding, documentation and data-access boilerplate. Explain what you added in two
or three sentences so that he could have written it himself next time.

## How we work

- One tool at a time. The current tool is named at the top of `docs/PROGRESS.md`.
- A tool is finished when its "done when" line is true, its tests pass and its README
  section is written. Not before.
- New ideas go in `docs/LATER.md`. They do not go into the current tool.
- At the end of a session, update `docs/PROGRESS.md`: tick what was done and add a
  dated line to the log.
- Decisions about the stack go in `docs/STACK.md` with the reason.

## Commands

```powershell
python -m pytest              # fast tests
python -m pytest -m slow      # performance checks
python -m ruff check .        # lint
python -m ruff format .       # format
```

## Code rules

- Python 3.11+, type hints on public functions, docstrings that state the contract.
- Algorithms take and return plain Python or NumPy values. No network or file access
  inside `algorithms/`.
- Every algorithm gets a slow, obviously correct reference in its tests, and the fast
  version is checked against it.
- State the time and space complexity in the docstring of each algorithm.

## Safety and cost

- Never commit secrets. The TESS bucket is public and needs no keys.
- AWS credentials come from a named profile or environment variables, never from a
  file in this repository.
- Ask before creating any AWS resource. Say what it costs when idle.
- Nothing that bills by the hour while idle. Prefer Lambda, S3 and queues.
- All AWS resources go in `us-east-1`, the same region as the data.
