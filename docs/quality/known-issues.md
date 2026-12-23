# Known issues

What is wrong, unfinished or unproven. Each has a plan or a named owner.

## Open

| Issue | Effect | Plan |
|---|---|---|
| CORE C1 to C6 are unreviewed | Nothing built on them may reach `main` | Wasim's review |
| 16% of our periods for steady stars differ from the published ones, and nobody has looked at which side is right | The page says so in "About the data" | Look at the 63 by hand |
| Eclipsing pairs with two like dips come out at half their orbit (28% of the pairs we checked) | Said on "How it works" | More sectors, or the colour of each dip |
| A few bright stars (Polaris among them) saturate TESS's camera or change too little, and get no period | Their panel says no steady repeat was found | None yet |
| The rebuild asks MAST and Gaia for everything again, up to an hour, and keeps no cache | Slow to repeat | Keep the downloads (`--keep-downloads` keeps only some) |
| `constraints.txt` was made on Python 3.13; CI runs 3.12 | The first CI run may need one version changed | See the first run |
| Temperatures come from several sources, so the chart shows a faint edge at 3,000 kelvin where one ends and an estimate begins | Marked with + on the chart | One source for the red dwarfs |
| The outline for an unknown width (3.8 rows) is larger than the Sun's disc (2.3 rows) | An unknown star can look bigger than a known one | To be decided with the designer |
| The designer's concept script (`docs/design/concept/source/build-concept-v2.mjs`) still has the old portrait size and grain rules | The boards differ from the built portraits | Designer |
| `slow-reference.mjs` is proposed as SUPPORTING | A tier proposal Wasim has not seen | `docs/learning/LEARNING_MAP.md`, "Tier changes" |
| The WebKit browser check is skipped here | Portraits were compared in WebKit once by hand, not on every run | Install the WebKit this Playwright expects |

## Never run against the real thing

- Any real phone, Safari, Firefox, or a machine with a real graphics card.
- A screen reader used by a person: only automated checks have run.
- Gaia's data server for DR4 light curves (not reachable when tried).
