# F9. Reduced motion and photosensitivity limits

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
| Study tier | SUPPORTING (the limits protect visitors) |
| Can start | After F2, F5 and F6 |
| Depends on | F2, F5, F6. |
| Design source | `docs/design/build-notes.md`, F9; map-concept.md, "Accessibility". |

## Files you own (and no one else edits)

`web/src/lib/motion/**`, `web/e2e/F9/**`

## What to build

The shared clock and pulse scheduler. Under `prefers-reduced-motion` and "Hold still":
no pulse, no playhead movement, no glide (150 ms cross-fade), portraits do not dim. Limits
enforced in code: no star completes more than one cycle in two seconds (slow faster ones
and say so in the panel); stars never pulse in step; nothing flashes saturated red.

## Data you read

Light curves (F5) and the time scale.

## Done when

Vitest: no pulse period under 2 s, phases differ; Playwright with reduced motion: `document.getAnimations()` is empty and the shader's time uniform does not advance.

Plus the common acceptance in the README.
