# F0. Tokens and frame

Brief written 2026-12-14 for a worker starting cold. Read
`docs/plan/packages/README.md` first (layout, ownership, common acceptance).

| | |
| --- | --- |
| Study tier | PLUMBING |
| Can start | 15 Dec, first |
| Depends on | Nothing. |
| Design source | `docs/design/BUILD_NOTES.md`, F0; MAP_CONCEPT.md, "Visual language". |

## Files you own (and no one else edits)

`web/package.json`, `web/package-lock.json`, `web/next.config.mjs` (`output: "export"`), `web/tsconfig.json`, `web/vitest.config.ts`, `web/playwright.config.ts`, `web/app/**`, `web/styles/**` (tokens), `web/public/fonts/**`, `web/components/frame/**`, `web/e2e/F0/**`

## What to build

The Next.js app and its static export; the design tokens as CSS custom properties; the
page ground, top bar (name, search field, "How it works", "About the data"), the bottom
bar's slots, panel and sheet containers, pill and round buttons, the tag pill and focus
rings. No map. On day one, the skeleton: every package folder from the README with an
`index.ts` exporting a placeholder, and `web/app/page.tsx` composing them.

Dependencies, all added here and nowhere else: `next`, `react`, `react-dom`,
`typescript`, `vitest`, `@playwright/test`, `@axe-core/playwright`. Nothing for drawing:
WebGL2 is used directly.

## Data you read

None.

## Done when

- `npm run build` writes a static `out/` folder; `npm run test` and `npm run e2e -- F0`
  pass.
- **Measure first**: the gzipped JavaScript of the empty frame route, recorded in the
  report. The map route's budget is 150 KB gzipped in total; if the empty frame already
  uses more than half, say so before others build on it (`STACK.md`, caution 4).
- CSS at most 15 KB gzipped; Satoshi preloaded, Newsreader not; no third-party request.
- Contrast script: text 16.4:1, muted 8.0:1, faint 4.7:1 against `--sky`.

Plus the common acceptance in the README.
