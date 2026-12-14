# Front-end packages F0 to F10

Written 2026-12-14 from `docs/design/BUILD_NOTES.md` (the designer's build notes) so
that a worker starting cold can build one package without reading the others, and
several can run at once **without sharing a file**.

Read first, in this order: `docs/design/MAP_CONCEPT.md`, `docs/design/BUILD_NOTES.md`
(your package's section and "Shared rules"), `docs/data/MAP_DATA.md` ("Files for the
browser"), then your brief here.

## The app's layout, and who owns what

The app lives in `web/`, a Next.js static export served by Vercel
(`docs/architecture/STACK.md`). Each package owns only the paths in its brief. Nobody
edits another package's files; if you need a change there, say so in your report.

| Path | Owner |
| --- | --- |
| `web/package.json`, `web/package-lock.json`, `web/next.config.mjs`, `web/tsconfig.json`, `web/vitest.config.ts`, `web/playwright.config.ts`, `web/app/**`, `web/styles/**`, `web/public/fonts/**`, `web/components/frame/**` | F0 |
| `web/lib/data/**` (including `web/lib/data/types.ts`, the shared types) | F1 |
| `web/lib/render/**`, `web/components/map/**` | F2 |
| `web/lib/pick/**`, `web/components/panel/**` | F3 |
| `web/lib/portrait/**`, `web/components/portrait/**` | F4 |
| `web/lib/lightcurve/**`, `web/components/lightcurve/**` | F5 |
| `web/lib/arrange/**`, `web/components/arrange/**` | F6 |
| `web/lib/matches/**`, `web/components/matches/**` | F7 |
| `web/lib/a11y/**`, `web/components/list/**` | F8 |
| `web/lib/motion/**` | F9 |
| `web/components/credits/**` | F10 |
| `web/e2e/<package>/**` | That package (for example `web/e2e/F3/`) |
| `web/public/fixtures/**`, `web/public/data/**` | The data lead (D packages); front-end packages only read them |

**Day one, F0 creates the skeleton**: every folder above with an `index.ts` that exports
a placeholder, and `web/app/page.tsx` importing them. From then on each folder belongs
to its package, and `page.tsx` changes only through F0. Dependencies are added only by
F0; the full list is in F0's brief. No package adds a runtime dependency.

**Shared types** live in `web/lib/data/types.ts` (F1). Other packages import them and
never redefine them.

## Order and parallel work

| Day | Can run at once |
| --- | --- |
| 15 Dec | F0, F1, F4, F5 |
| After F0 and F1 | F2, F10 |
| After F2 | F3, F6, F8 |
| Last | F7 (real matches after CORE C6 and D5), F9 |

## Common acceptance for every package

- Works at 1440, 768, 390 and 320 px wide (Playwright screenshots in `web/e2e/<pkg>/`).
- `npm run test` (Vitest) and `npm run e2e -- <pkg>` pass with no network.
- Loads only from `web/public/fixtures/map/` until real files exist; shows the
  "Illustrative" tag while fixtures are loaded.
- No new runtime dependency; nothing outside your owned paths changed (`git diff --stat`
  in the report).
- Front-end code is PLUMBING unless the brief says SUPPORTING; SUPPORTING files carry the
  study-tier header in their first comment block (`CLAUDE.md`).
