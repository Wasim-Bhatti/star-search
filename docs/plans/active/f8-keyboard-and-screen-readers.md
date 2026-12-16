# F8. Keyboard and screen-reader paths

## Resume here

- **State:** not started
- **Last verified:** nothing yet
- **Next action:** read `docs/architecture/front-end.md` (the shared rules), then write the tests this plan names
- **Blocker:** none

Written before the plan template of 2026-12-16: the headings below are the brief's own.


Brief written 2026-12-14 for a worker starting cold; revised the same day for the
stack change (Vite, TypeScript and Preact; no Next.js; `docs/architecture/stack.md`).
Read `docs/architecture/front-end.md` first (layout, ownership, common acceptance).

| | |
| --- | --- |
| Study tier | PLUMBING |
| Can start | After F2 and F3 |
| Depends on | F2, F3. |
| Design source | `docs/design/build-notes.md`, F8. |

## Files you own (and no one else edits)

`web/src/lib/a11y/**`, `web/src/components/list/**`, `web/e2e/F8/**`

## What to build

Tab order (search, map, arrangement bar, motion and zoom, panel); arrow keys move to
the nearest star in that direction, Enter opens, Escape closes and returns focus, + and −
zoom, Space holds still; no single-letter shortcuts outside the map. The List view: the
same stars as a sortable table with the same actions. Live-region messages. Unknown
distances announced as "distance unknown, direction only"; estimated temperatures as
"about N kelvin, estimated".

## Data you read

As F1.

## Done when

axe-core with no violations at four widths; keyboard scripts for opening and closing Algol, switching each arrangement, and reaching a match from the list.

Plus the common acceptance in the README.
