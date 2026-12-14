# F1. Data adapter

Brief written 2026-12-14 for a worker starting cold; revised the same day for the
stack change (Vite, TypeScript and Preact; no Next.js; `docs/architecture/STACK.md`).
Read `docs/plan/packages/README.md` first (layout, ownership, common acceptance).

| | |
| --- | --- |
| Study tier | SUPPORTING (the derived positions and scales change what visitors see) |
| Can start | 15 Dec, with F0 |
| Depends on | Nothing (fixtures exist). |
| Design source | `docs/design/BUILD_NOTES.md`, F1. |

## Files you own (and no one else edits)

`web/src/lib/data/**` (including `types.ts`), `web/e2e/F1/**`

## What to build

Loads `stars/columns.json`, the column files it names and (on demand) `text.json`;
returns typed arrays and lookups. Derives once at load: light years (`dist_pc` × 3.26156);
the Around us position (x = −d·sin(glon), y = −d·cos(glon), the Galaxy's centre up);
colour from `teff_k` through the star ramp (grey where NaN); dot size from `mag`.
Exposes `light_features.json`, `matches.json` and `lightcurves/index.json` readers.

## Data you read

Everything in `MAP_DATA.md`, "Files for the browser". Nulls: NaN for floats, 0 for `athyg_id`/`hip`/`hd`, 255 for labels. **`gaia_dr3` is text; never parse it as a number.**

## Done when

- Vitest on the fixtures: Sirius and Proxima Centauri read back with the same values as
  `web/public/fixtures/map/stars/` holds; a 19-digit Gaia ID survives as text; RA is in
  degrees; unknown classes keep their NaN distances.
- The base catalogue (11,756 rows) decodes in under 50 ms at 4× CPU slowdown.
- Light curves are found only through `lightcurves/index.json` (the release will shard
  them; `MAP_DATA.md`).

Plus the common acceptance in the README.
