# F6b: show the arrangements in the app

## Resume here

- **State:** done 2026-12-23, in the work that followed "I want it all" (`docs/product/decisions.md`); awaiting Wasim's look
- **Last verified:** nothing yet. F6 built the bar and the two charts and tested them on a test page; the real app does not show them.
- **Next action:** the map's own positions follow the blend (step 1), with tests first
- **Blocker:** none

## Objective

A visitor to the real map sees the arrangement bar, switches between Around us, Colour and brightness, and How light changes, and everything on the chart behaves as it does on the map: picking a star picks the star under the pointer, names follow the stars, and stars with no place on a chart fade out instead of flying away.

## Scope

- **In:** mounting the bar and the chart in the app; the three changes to the map that the charts need; the one frame test that assumed an empty bottom bar; one sentence on the "How it works" page; keeping the bar reachable on a phone when a star's panel is open.
- **Out:** the arrangements themselves (done in F6); motion limits (`f9`); keyboard paths beyond what breaks (`f8`).

## Read first

- `AGENTS.md`; `docs/architecture/front-end.md`; `docs/plans/archive/f6-arrangements.md` ("Wiring" and "Hand-offs" say exactly what is needed and why).
- `web/src/lib/render/controller.ts`, `web/src/components/map/`, `web/src/app/App.tsx`, `web/e2e/F6/harness.tsx`.

## Files

- `web/src/app/App.tsx`, `web/e2e/F0/frame.spec.ts`
- `web/src/lib/render/**`, `web/src/components/map/**` (only what the three changes need)
- `web/src/components/panel/**` (only the phone sheet's stacking, if that is where the fix belongs)
- `web/how-it-works/index.html` (one sentence)
- `docs/product/specs/sky-map.md`, `docs/README.md`, `docs/quality/testing.md`, this plan

## Steps

- [ ] Tests first for each change below
- [ ] The map's own positions follow the blend, so picking, the hover card, rings, names and the arrow keys act on the star that is drawn
- [ ] No dimming under labels that are not shown while a chart is up
- [ ] Stars with no place on a chart fade over the glide
- [ ] Mount the bar and the chart (the four lines in F6's "Wiring"); change the frame test that assumed an empty slot, without weakening what it guards
- [ ] On a phone, the arrangement button stays reachable, or the open panel closes when the arrangement changes
- [ ] One sentence on "How it works" about what each chart leaves out

## Done when

- In the real app at 1440 and 390 wide: switch to each arrangement, pick a star on each chart and get that star's panel, switch back.
- `npm run measure` stays under 150 kB gzip (F6 measured 42.9 kB with the bar mounted).
- With "reduce motion" on, nothing moves.
- Every check in `docs/quality/testing.md` passes.

## Checks

| Command | Expected | Result, date, who ran it |
|---|---|---|
| `npm run typecheck` | exit 0 |  |
| `npm test` | all pass |  |
| `npm run build && npm run measure` | under 150 kB gzip |  |
| `npx playwright test` | all pass, 1 skipped (WebKit) |  |

## Decisions and discoveries

## Risks and how to undo

The three map changes touch the renderer every screen uses. The map's own tests and the two 12,000-star speed tests must stay green. To undo: revert this plan's commits; F6's components stay unmounted and harmless.

## Outcome
