# Front-end packages F0 to F10

Written 2026-12-14 from `docs/design/build-notes.md` (the designer's build notes);
**revised the same day for the stack change**: Vite, TypeScript and Preact, no Next.js
(`docs/architecture/stack.md`, "The map's front end", with the measurements). Each brief
lets a worker starting cold build one package, and several can run at once **without
sharing a file**.

Read first, in this order: `docs/architecture/stack.md` ("The map's front end"),
`docs/design/map-concept.md`, `docs/design/build-notes.md` (your package's section and
"Shared rules"; where it says Next.js or React, this README and `stack.md` win),
`docs/data/MAP_DATA.md` ("Files for the browser"), then your brief.

## The stack, in one paragraph

A static site built by **Vite 8.4.2** from **TypeScript 7.0.2**. The interface over the
map is **React 19.3.1** (Preact until 2026-12-24) components with hooks (`import { useState } from
"preact/hooks"`; JSX with `jsxImportSource: "preact"`). The stars are drawn with plain
WebGL2. The text pages are static HTML. Output goes to `web/dist/`, deployed to
**Vercel** with the headers in `web/vercel.json`. No other runtime library.

## The app's layout, and who owns what

| Path | Owner |
| --- | --- |
| `web/package.json`, `web/package-lock.json`, `web/vite.config.ts`, `web/tsconfig.json`, `web/vitest.config.ts`, `web/playwright.config.ts`, `web/vercel.json`, `web/.gitignore`, `web/index.html`, `web/src/main.tsx`, `web/src/app/**`, `web/src/styles/**`, `web/public/fonts/**`, `web/scripts/**`, `web/src/components/frame/**` | F0 |
| `web/src/lib/data/**` (including `web/src/lib/data/types.ts`, the shared types) | F1 |
| `web/src/lib/render/**`, `web/src/components/map/**` | F2 |
| `web/src/lib/pick/**`, `web/src/components/panel/**` | F3 |
| `web/src/lib/portrait/**`, `web/src/components/portrait/**` | F4 |
| `web/src/lib/lightcurve/**`, `web/src/components/lightcurve/**` | F5 |
| `web/src/lib/arrange/**`, `web/src/components/arrange/**` | F6 |
| `web/src/lib/matches/**`, `web/src/components/matches/**` | F7 |
| `web/src/lib/a11y/**`, `web/src/components/list/**` | F8 |
| `web/src/lib/motion/**` | F9 |
| `web/src/components/credits/**`, `web/how-it-works/index.html`, `web/about-the-data/index.html` | F10 |
| `web/e2e/<package>/**` | That package (for example `web/e2e/F3/`) |
| `web/public/fixtures/**`, `web/public/data/**` | The data lead (D packages); front-end packages only read them |

**Day one, F0 creates the skeleton**: every folder above with an `index.ts` (or
`index.tsx`) exporting a placeholder, and `web/src/app/App.tsx` composing them. From then
on each folder belongs to its package, and `App.tsx` changes only through F0. **Only F0
adds dependencies**; the list is in F0's brief. No package adds a runtime dependency.
If you need one, say so in your report and stop.

**Shared types** live in `web/src/lib/data/types.ts` (F1). Other packages import them and
never redefine them.

## Status on 2026-12-15 (`phase-2` at `d5a8030`)

| Package | State |
| --- | --- |
| F0 frame, F1 data adapter, F2 map, F4 portrait, F5 light curve | **Built, verified by the orchestrator, pushed** (`cf3a271`, `68c2c48`, `a395eb9`, `d1abb58`, `d5a8030`) |
| **F3** picking and star panel | **Start now.** Brief checked against the code; may edit `App.tsx` in this round |
| **F10** credits and text pages | **Start now**, beside F3 (no shared file) |
| F1b-F5b how the dots were made | Small follow-up; beside F3 and F10 or after |
| F4b portrait hash (part 1) | Small follow-up; part 2 (size rule) waits for Wasim |
| D4b radius and luminosity (Python, data lead) | Now; re-cuts the fixtures after F3 merges |
| D2a more fixture curves (Python, data lead) | After D4b |
| F6 arrangements, F8 keyboard paths | After F3 |
| F7 stars like this, F9 motion limits | Last; F7's real data needs CORE C3 to C6 |

What has not been tried outside this workspace's Chromium is listed in
`docs/quality/release-checklist.md`.

## Order and parallel work

| When | Can run at once |
| --- | --- |
| First (15 Dec) | **F0, F1, F4, F5** (F1, F4 and F5 build pure logic and components against the fixtures and do not need F0's frame to start; they wait for F0's `package.json` only to run their tests) |
| After F0 and F1 | F2, F10 |
| After F2 | F3, F6, F8 |
| Last | F7 (real matches after CORE C6 and D5), F9 |

## Common acceptance for every package

- **Words a visitor reads** (labels, sentences, alternative text, error messages): "pure
  and simple even to a 12 year old" (Wasim, 2026-12-14). One idea per sentence, everyday
  words first, the technical term second and only where it helps.
- **The JavaScript budget**: `npm run measure` (F0's `web/scripts/measure-js.mjs`) on the
  production build stays at or under **200 kB gzip level 9** (150 until 2026-12-24) for the map page, counting
  every JavaScript file it can load and any inline script (`stack.md`). Report the
  number before and after your change.
- **The security policy holds**: no inline `<script>`, no inline `style="..."`
  attributes in HTML, no third-party request of any kind (fonts and data from the site
  itself). The Playwright run checks the console for CSP violations.
- Works at 1440, 768, 390 and 320 px wide (Playwright screenshots in `web/e2e/<pkg>/`).
- `npm run typecheck`, `npm run test` (Vitest) and `npm run e2e -- <pkg>` pass with no
  network.
- Loads only from `web/public/fixtures/map/` until real files exist; shows the
  "Illustrative" tag while fixtures are loaded.
- Nothing outside your owned paths changed (`git diff --stat` in the report).
- Front-end code is PLUMBING unless the brief says SUPPORTING; SUPPORTING files carry the
  study-tier header in their first comment block (`AGENTS.md`).
