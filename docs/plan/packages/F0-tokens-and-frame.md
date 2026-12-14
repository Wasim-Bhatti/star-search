# F0. Tokens and frame

Brief written 2026-12-14; **rewritten the same day for the stack change** (Vite,
TypeScript and Preact; no Next.js). The F0 worker who measured Next.js resumes from
this brief. Read `docs/plan/packages/README.md` and `docs/architecture/STACK.md` ("The
map's front end") first.

| | |
| --- | --- |
| Study tier | PLUMBING |
| Can start | Now, first |
| Depends on | Nothing |
| Design source | `docs/design/BUILD_NOTES.md`, F0 and "Shared rules"; `docs/design/MAP_CONCEPT.md`, "Visual language" |

## Resuming: what to keep and what to delete

| Path | Action |
| --- | --- |
| `web/node_modules/` | **Delete** (the dependencies change; reinstall from the new `package.json`) |
| `web/next.config.mjs` | **Delete** |
| `web/app/` (`layout.tsx`, `page.tsx`) | **Delete** (measurement stubs) |
| `web/package.json`, `web/package-lock.json` | **Replace**: new `package.json` below; regenerate the lockfile |
| `web/tsconfig.json` | **Replace** with one written for Vite and Preact (`jsx: "react-jsx"`, `jsxImportSource: "preact"`, `strict: true`, `noEmit: true`, module resolution `bundler`) |
| `web/.gitignore` | **Keep**, and make it ignore `node_modules/`, `dist/`, `test-results/`, `playwright-report/` (drop `.next/` and `out/`) |
| `web/public/fixtures/` | Not yours; do not touch |
| The `docs/plan/PROGRESS.md` log line you added | Keep |
| Your measurement notes | Keep in your report; `STACK.md` now records them |

## Files you own (and no one else edits)

`web/package.json`, `web/package-lock.json`, `web/vite.config.ts`, `web/tsconfig.json`,
`web/vitest.config.ts`, `web/playwright.config.ts`, `web/vercel.json`, `web/.gitignore`,
`web/index.html`, `web/src/main.tsx`, `web/src/app/**`, `web/src/styles/**`,
`web/public/fonts/**`, `web/scripts/**`, `web/src/components/frame/**`, `web/e2e/F0/**`.

## Dependencies (here and nowhere else), pinned exactly

Checked on the npm registry on 2026-12-14; check again before installing and record
any newer patch release you take.

| Package | Version | Kind |
| --- | --- | --- |
| `preact` | 11.3.0 | runtime (the only one) |
| `vite` | 8.4.2 | dev |
| `typescript` | 7.0.2 | dev |
| `vitest` | 5.1.2 | dev (its peer range includes Vite 8) |
| `@playwright/test` | 1.66.0 | dev |
| `@axe-core/playwright` | 4.14.1 | dev |
| `@types/node` | 24.19.5 | dev (types for the scripts) |

Install with `npm install --ignore-scripts`, then `npm audit`. Chromium for Playwright is
at `/opt/pw-browsers`; do not download browsers.

`package.json` scripts: `dev` (`vite`), `build` (`vite build`), `typecheck` (`tsc
--noEmit`), `test` (`vitest run`), `e2e` (`playwright test`), `measure` (`node
scripts/measure-js.mjs dist`), `contrast` (`node scripts/contrast.mjs`).

## What to build

1. **The build.** `web/vite.config.ts`: a multi-page build with `index.html` (the map),
   and the two text pages `how-it-works/index.html` and `about-the-data/index.html` (F10
   writes their content; you create them as placeholders so the build includes them);
   JSX through Preact; output `dist/`; no inline scripts or styles emitted (check the
   built HTML).
2. **`web/vercel.json`**: `"buildCommand": "npm run build"`, `"outputDirectory": "dist"`,
   `"cleanUrls": true`, and the headers exactly as in `STACK.md` ("The security
   headers"), on `"source": "/(.*)"`. The Vercel project's root directory is `web/`
   (set when the orchestrator creates the project; not your task).
3. **`web/scripts/measure-js.mjs`**: reads `dist/index.html`, follows every module script
   and every file it imports (Vite's manifest, `build.manifest: true`, lists them),
   includes lazily imported chunks and any inline script, compresses each file with gzip
   level 9 and brotli quality 11 (Node's `zlib`), prints a table and the totals, and
   **exits with an error if the gzip total exceeds 150 kB**. Same method as the table in
   `STACK.md`, so the numbers are comparable.
4. **`web/scripts/contrast.mjs`**: the contrast check below.
5. **Tokens** in `web/src/styles/tokens.css` (values from `MAP_CONCEPT.md` and
   `BUILD_NOTES.md`, F0): `--ground #11110f`, `--text #edebe6`, `--muted #a9a59d`,
   `--faint #807c75`, `--line #3a3935`, `--accent #e3c58a`, `--sky #0c0c0b`, `--veil
   rgba(17,17,15,.88)`, `--selected #2a2925`, and the 13-step star ramp `--star-3000` to
   `--star-20000` from `BLACKBODY` in `docs/design/concept/source/build-concept-v2.mjs`.
6. **Fonts**: copy `Satoshi-Variable.woff2` and `Newsreader-Variable.woff2` (with
   `Newsreader-LICENSE.txt`) from `/home/claude/personal-website/app/fonts/` to
   `web/public/fonts/`; `@font-face` in `web/src/styles/`; preload Satoshi with a `<link>`
   in `index.html`, not Newsreader. Satoshi is cleared for any use (Wasim, 2026-12-13).
7. **The frame** (Preact components in `web/src/components/frame/`): page ground, top bar
   (name, search field, "How it works", "About the data" as links to the text pages),
   the bottom bar's slots, panel and sheet containers, pill and round buttons, the tag
   pill ("Illustrative"), focus rings. No map.
8. **The skeleton**: every package folder in the README with a placeholder `index.ts` or
   `index.tsx`, and `web/src/app/App.tsx` composing them; `web/src/main.tsx` renders
   `App` into `#app`.

## Done when

- `npm run build` writes `dist/` with three HTML pages and **no inline script or inline
  style** in any of them (a test checks the built HTML).
- `npm run measure` prints the totals and passes; the empty frame's gzip total is in your
  report (expected: under 15 kB).
- `npm run typecheck`, `npm run test`, `npm run e2e -- F0` pass; `npm audit` shows no
  high or critical issue.
- Playwright screenshots at 1440, 768, 390 and 320 px: 1440, the top bar on one line with
  search centred; 768, search becomes a round button; 390, as the phone boards; 320, the
  name and two round buttons fit on one line and nothing scrolls sideways.
- Playwright loads the built site from a local static server with the CSP from
  `vercel.json` applied as a response header, and finds no CSP violation in the console.
- Contrast script: text 16.4:1, muted 8.0:1, faint 4.7:1 against `--sky`; faint on
  `--selected` (3.5:1) is reported as not allowed.
- CSS at most 15 kB gzip; no third-party request.
- Visitor-facing words meet the README's standard.
- Plus the common acceptance in the README.
