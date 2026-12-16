# Testing

How to check a change. A result here is only as fresh as its date.

## Checks

| Check | Command | Expected | Last seen |
|---|---|---|---|
| Python tests | `python -m pytest` | 226 passed, 4 deselected | 2026-12-16, orchestrator, at `8e8b63b` |
| Speed | `python -m pytest -m slow` | 1 passed; 200,000 points in about 0.14 s | 2026-12-14 |
| Python lint | `python -m ruff check .` | clean | 2026-12-16, orchestrator |
| Types (in `web/`) | `npm run typecheck` | exit 0 | 2026-12-16, orchestrator |
| Unit tests | `npm test` | exit 0 (its worker counted 774) | same |
| Build | `npm run build` | exit 0 | same |
| JavaScript budget | `npm run measure` | under 150 kB gzip; 37.1 kB (24.8%) | same |
| Contrast | `npm run contrast` | every pair "ok" | same |
| Browser | `CHROMIUM_PATH=<chromium> npx playwright test` | 158 passed, 1 skipped | same |

The skipped browser test is the WebKit check: the installed WebKit is older than this Playwright expects.

## Before a push

1. In a fresh workspace: `pip install -e ".[dev]"` (add `--break-system-packages` where pip asks) and `npm ci` in `web/`.
2. Run every check above. Join the checks and the commit with `&&`.
3. If the change adds or edits CORE code: the walkthrough exists, `docs/learning/LEARNING_MAP.md` has its row, and the "reviewed by Wasim" column is untouched.
4. `tests/test_study_tiers.py` and the `tiers.test.ts` files fail if a source file lacks its study tier.

## What the checks do not cover

- Any browser but headless Chromium, and any real graphics card: WebGL here is software.
- Real devices. See [`release-checklist.md`](release-checklist.md).
- The data services: tests use saved samples and are marked to skip the network.
