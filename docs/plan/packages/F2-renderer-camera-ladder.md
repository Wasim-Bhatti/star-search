# F2. Star renderer, camera and the scale ladder

Brief written 2026-12-14 for a worker starting cold; revised the same day for the
stack change (Vite, TypeScript and Preact; no Next.js; `docs/architecture/STACK.md`).
Read `docs/plan/packages/README.md` first (layout, ownership, common acceptance).

| | |
| --- | --- |
| Study tier | PLUMBING (the shader and camera); the level-of-detail and mark rules are SUPPORTING |
| Can start | After F0 and F1 |
| Depends on | F0, F1. |
| Design source | `docs/design/BUILD_NOTES.md`, F2; MAP_CONCEPT.md, "Earth at the centre". |

## Files you own (and no one else edits)

`web/src/lib/render/**`, `web/src/components/map/**`, `web/e2e/F2/**`

## What to build

Plain WebGL2, one instanced point shader. Around us with rings, the "Towards the centre
of the Milky Way" caption, the outer "direction only" ring for unknown distances, the
ladder (1 to 10,000 light years) and scale bar, and HTML labels (12 on a phone, 24 wide)
placed greedily without overlap. Marks: sure filled, rough hollow, unknown on the outer
ring at its galactic longitude. Glow where `mag` ≤ 6. Level of detail: a star nearer
the centre than 24 px becomes dust unless labelled or chosen. Each star carries one
position per arrangement; F6 drives the blend uniform.

**Added by the data lead:** handle `webglcontextlost` and `webglcontextrestored` and
rebuild buffers (phones drop WebGL contexts when they sleep). The Canvas 2D still frame
is the fallback when WebGL2 is missing.

## Data you read

`glon_deg`, `dist_pc`, `dist_lo_pc`, `dist_hi_pc`, `dist_class`, `mag`, `teff_k`, `proper`, `name`, `naked_eye` (through F1).

## Done when

- Vitest: Sirius (8.6 ly, galactic longitude 227°) lands where expected; no two placed
  labels intersect; the level-of-detail rule.
- 60 frames a second zooming with 12,000 stars at 4× CPU slowdown; at most 4 ms of
  JavaScript per frame; a performance trace in the report.
- Forcing a context loss (`WEBGL_lose_context`) and restore redraws the map.

Plus the common acceptance in the README.
