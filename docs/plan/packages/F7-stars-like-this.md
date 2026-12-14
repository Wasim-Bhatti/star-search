# F7. Stars like this

Brief written 2026-12-14 for a worker starting cold; revised the same day for the
stack change (Vite, TypeScript and Preact; no Next.js; `docs/architecture/STACK.md`).
Read `docs/plan/packages/README.md` first (layout, ownership, common acceptance).

| | |
| --- | --- |
| Study tier | PLUMBING |
| Can start | After F2 and F3; real data after CORE C6 and D5 |
| Depends on | F2, F3. Real matches: CORE C1 to C6 and D5. |
| Design source | `docs/design/BUILD_NOTES.md`, F7; MAP_CONCEPT.md, "Stars like this one". |

## Files you own (and no one else edits)

`web/src/lib/matches/**`, `web/src/components/matches/**`, `web/e2e/F7/**`

## What to build

Gold threads from the chosen star to its ten matches in the current arrangement; a
dashed line to the frame's edge with the distance for matches outside it; stars without
a light curve dimmed; the matches panel (closest in light first, each with its distance
from us); a button to show the ten in How light changes.

## Data you read

`matches.json`: `stars[tic_id].matches` (ten TIC IDs, closest first) and `distances`, plus `method_version`. Join to the catalogue through `tic_id` (a 64-bit float column; compare as numbers, they are exact). While `method_version` starts with `fixture-illustrative`, show the Illustrative tag.

## Done when

- Vitest: a thread to a star outside the frame ends on the frame with the right label.
- A star without a light curve never shows the button; Playwright picture on the fixture
  matches at four widths.

Plus the common acceptance in the README.
