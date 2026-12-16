# Known issues

What is wrong, unfinished or unproven. Each has a plan or a named owner.

## Open

| Issue | Effect | Plan |
|---|---|---|
| The map runs on 50 sample stars; periods, amplitudes and matches are illustrative | Labelled "Illustrative" on the page | Real data follows D2, C3 to C6 and D5 |
| The arrangement bar and charts are not shown in the real app; on a chart the map still picks by Around-us places | A built feature a visitor cannot reach | `f6b` |
| CORE C1, C2 and C3 are unreviewed | Nothing built on them may reach `main` | Wasim's review |
| Drift removal's default window is two days: variation with a period of about 1 to 8 days is bent or removed | The period search and the amplitude on the map inherit it | Choose the window and the period range together, in C4 |
| The half-day gap default assumes TESS's mid-sector break is longer than half a day; only a five-hour sample was available | Unproven on a whole sector | Check against a full sector in D2 |
| The TIC has no radius or luminosity for Algol, Betelgeuse and Arcturus, no luminosity for Sirius, and a stored 0 for Proxima | Their portraits take the "unknown" form | `d4b` |
| The outline for an unknown width (3.8 rows) is larger than the Sun's disc (2.3 rows) | An unknown star can look bigger than a known one | To be decided with the designer |
| The designer's concept script (`docs/design/concept/source/build-concept-v2.mjs`) still has the old portrait size and grain rules | The boards differ from the built portraits | Designer |
| `slow-reference.mjs` is proposed as SUPPORTING | A tier proposal Wasim has not seen | `docs/learning/LEARNING_MAP.md`, "Tier changes" |
| The WebKit browser check is skipped here | Portraits were compared in WebKit once by hand, not on every run | Install the WebKit this Playwright expects |
| D2 needs about 21 GB read from the public bucket | Too much for the shared workspace | Run on a machine with the bandwidth |
| The Python packages are not locked: `pyproject.toml` gives lower bounds only, so each install takes the newest of numpy, astropy, scipy, boto3 and matplotlib and whatever they pull in (Pillow 12.3.0, which has advisories fixed in 13.0.0, was installed in the agents' workspace on 2026-12-16) | Installs are not repeatable, and an advisory arrives or leaves without any change here | A lock or constraints file, checked in CI |

## Never run against the real thing

- Any real phone, Safari, Firefox, or a machine with a real graphics card.
- A screen reader used by a person: only automated checks have run.
- The security headers as Vercel actually sends them.
- Gaia's data server for DR4 light curves (not reachable when tried).
