# From a map to a platform

Wasim's direction of 2026-12-24: take the stack and the phases of the plan he shared, starting from what already stands, and learn each technology as it comes in. This page says where each part is, and what has to happen before the next one is worth its cost.

**Resume here:** the next step is WebGPU for the other worlds ("Now", 2).

## The stack, piece by piece

| Piece | State | Next, and what it waits for |
|---|---|---|
| React, TypeScript, Vite | **In use** (React since 2026-12-24, 66 kB more than Preact) | |
| Tailwind, shadcn/ui | **In use** for new parts: the clock and its slider. The slider's behaviour is the browser's own since 2026-12-25: Radix made every visitor load 11 kB for that one control | Radix comes back with the first menu or dialog that needs it. Older style sheets move when their part is next changed. No rewrite for its own sake |
| Three.js, WebGPU, WGSL | **In use** for ten worlds, on computers with WebGPU. Our WebGL2 renderer draws the rest, and everything elsewhere | Move the others across one at a time: see "Now". The old one goes only when the new one also runs well without WebGPU |
| Python, Astropy, NumPy, SciPy | **In use** in the pipeline | |
| JPL's own positions | **In use**: fitted once, checked by tests (`moons.py`, `horizons.test.ts`) | SPICE files, when spacecraft and their paths come in |
| REBOUND, in WebAssembly | Not started | The first "what if" experiment (phase 5) |
| Rust, WebAssembly | Not started | A sum that measurably costs frames in the browser. None does today |
| Parquet, DuckDB | Not started | The next catalogue over a few million rows: Gaia beyond 100 light years (phase 3) |
| Tiles in space (octree), HEALPix | The idea is in use for the ground of worlds | The same catalogue |
| FastAPI, PostgreSQL | Not started | Something that must live on a server: accounts, saved views, questions over a big catalogue. **Costs money and holds people's data, so it is Wasim's decision** |
| Object storage and its own delivery | Not started | Data too big for the repository (it holds about 80 MB). **Costs money: his decision** |

## The phases, from where we are

| Phase of the plan | Here |
|---|---|
| 1. Solar System, camera, timeline, inspection | **Done** for places, time and steering. Planets agree with JPL Horizons within 0.22 degrees, most within 0.03; moons within 0.5; our Moon within 0.02; four real eclipses within 90 km |
| 2. Stellar neighbourhood | **Done** to 100 light years, with known planets. Close pairs circle. Missing: motion of the stars through time, orbits of pairs far apart |
| 3. Milky Way | **Done** in a first form: 2,146,518 of Gaia's stars, loaded cube by cube, and a body to fly through, with its dust as measured near us. Its far side is a guess |
| 4. Deep universe | **Done** in a first form: half a million galaxies, coloured by how crowded their place is, 809 voids, quasars, the oldest light, the Hubble deep field |
| 5. Sandbox | Not started |
| 6. Scientific platform | Begun: own tables, downloads, charts, matching. Missing: notebooks, saved and repeatable views, lessons, an assistant |

## The four checks the plan asks for before going wider

1. Planets agree with JPL Horizons within written tolerances: **yes**, `horizons.test.ts`.
2. Steering stays exact from planets to galaxies: **yes**, `pilot.test.ts`.
3. An ordinary school laptop runs it smoothly: **not known**. Nobody has tried one.
4. Every number shown can be traced to its source: **mostly**. The credits and cards say it in words. The three numbers on each card say if they were measured, worked out, measured roughly or guessed. The Science view does not yet.

## Now, in order

1. **Done on 2026-12-25:** Gaia's black holes, measured masses, widths and ages; 1,047 clouds of gas with a model to stand on the map as; stars that change by their own light; and room in the first load (194 of 200 kB, with all of that in it). Next catalogues: [`../../data/sources/next-catalogues.md`](../../data/sources/next-catalogues.md). VizieR answers at its Harvard mirror.
2. WebGPU for Saturn and its rings, Uranus, Neptune, Venus, Titan and the Sun; then phones.
3. The five marks (measured, derived, estimated, simulated, drawn) on every value in the Science view.
4. Real mountains: heights in the patches of the Moon and Mars.
5. **Done on 2026-12-26:** Gaia by the million, in cubes of space. Next: the fourth release, with distances about twice as sharp, once its archive answers. Parquet and DuckDB were not needed.
6. The first experiment, with REBOUND: take Jupiter away and watch.

## What we changed from the plan, and why

- **No rewrite from nothing.** Each piece replaces one that works, and the site works after each step.
- **Rust, FastAPI and PostgreSQL wait** until something needs them, as the plan itself says of Rust.
- **Octrees before HEALPix**, because the 3D view asks "what is near this point in space", and HEALPix answers "what is in this direction".
