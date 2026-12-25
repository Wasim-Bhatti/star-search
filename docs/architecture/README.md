# Architecture

The map of the system. Each topic below has its own page.

## Stack

| Part | Choice | Version |
|---|---|---|
| Data and algorithms | Python, NumPy, astropy, SciPy | Python 3.11+; NumPy 2.5, astropy 8.0, SciPy 1.18 |
| Python checks | pytest, Ruff (pinned) | Ruff 0.17.7 |
| The map | Vite, TypeScript, React, Tailwind, WebGL2, and Three.js on WebGPU | Vite 8.4, TypeScript 7.0, React 19.3, Tailwind 4.3, Three.js r188 |
| Map checks | Vitest, Playwright | see `web/package.json` |
| Hosting | Vercel, static, Root Directory `web`, headers in `web/vercel.json` | |
| Data sources | TESS (MAST and the public S3 bucket), TIC, Gaia, AT-HYG, VSX | [`../data/SOURCES.md`](../data/SOURCES.md) |

Why each was chosen, with the measurements: [`stack.md`](stack.md).

## Layout

```text
src/starsearch/
  algorithms/     CORE: the ideas that make matching work. Plain values in and out, no I/O
  data/           reading the sources: TESS light curves, TIC, coverage, connectivity
  mapdata/        building and packing the catalogue for the browser; the sample set
tests/            pytest; tests/data/ holds small saved samples so tests need no network
web/
  src/app/        the frame and the skeleton
  src/lib/        data adapter, render, pick, portrait, lightcurve (arrange, matches, a11y, motion to come)
  src/components/ map, panel, portrait, lightcurve, credits
  src/styles/     tokens.css, the one home of every design value
  public/fixtures/  the 50-star sample set the map reads today
  how-it-works/, about-the-data/   static text pages
  e2e/            Playwright, one folder per package
docs/data/        the sources and the format of the map's files
docs/learning/    what Wasim studies
```

## How data flows

1. `python -m starsearch.mapdata.build` reads the open catalogues and writes the base catalogue with a manifest and a licence notice.
2. `starsearch.mapdata.pack` writes column files the browser can read without parsing ([`../data/MAP_DATA.md`](../data/MAP_DATA.md)). The first view is about 0.25 MB.
3. The map fetches those files, checks them against a schema (`web/src/lib/data/schema.ts`), and draws.
4. Matching runs offline in Python; its results are shipped as files.

There is no server and no database. Nothing is computed for a visitor at request time.

## Trust boundaries

- **The data files** are the only input the browser reads. They are checked by schema, with physical sanity ranges.
- **The providers' services** are called only by the offline build, within each provider's rate limits.
- **No secrets.** The TESS bucket is public. AWS credentials, if ever needed, come from a named profile, never from a file here.
- **Headers:** a Content Security Policy and the others in `web/vercel.json`.

## Topics

| Page | What it covers |
|---|---|
| [`stack.md`](stack.md) | Each stack decision with its reason |
| [`front-end.md`](front-end.md) | The front end's layout, who owns which folder, and the rules its plans share |
| [`agent-access.md`](agent-access.md) | The design for giving agents the same data the map shows |
