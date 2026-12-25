# Testing

How to check a change. A result here is only as fresh as its date.

## Checks

| Check | Command | Expected | Last seen |
|---|---|---|---|
| Python tests | `python -m pytest` | 688 passed, 4 deselected | 2026-12-25 |
| **Truth** | `python -m starsearch.truth.score` | 11 checks pass their marks; one (`periods`) is below what we would call good | 2026-12-24. How it works: [`accuracy.md`](accuracy.md) |
| Speed | `python -m pytest -m slow` | 1 passed; 200,000 points in about 0.14 s | 2026-12-14 |
| Python lint | `python -m ruff check .` | clean | 2026-12-25 |
| Types (in `web/`) | `npm run typecheck` | exit 0 | 2026-12-16, orchestrator |
| Unit tests | `npm test` | 1,288 passed, the claims list among them | 2026-12-25 |
| Build | `npm run build` | exit 0 | same |
| JavaScript budget | `npm run measure` | under 200 kB gzip; 198.9 kB (99%). The guide, fetched later: 36.3 of 40 kB | 2026-12-25 |
| Contrast | `npm run contrast` | every pair "ok" | same |
| Browser | `CHROMIUM_PATH=<chromium> npx playwright test` | 263 passed, 1 skipped | 2026-12-25, with three workers, in about 7 minutes; F6's speed test alone. On 2026-12-24 F6's speed test failed once on its frame count (since 2026-12-25 it repeats a glide until it has timed more than ten frames), and the speed test in F2 failed its own calibration once ("the 4x throttle is really on") on a shared two-core machine; alone it passed three times in three, at about 1 ms a frame. Since 2026-12-25 it takes the shortest of five timings, so one busy moment no longer decides |
| A visit | `node scripts/smoke.mjs <address>` | "The site works." | 2026-12-24, on the real data served locally. Not yet on a deployed address |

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
