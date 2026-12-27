# Stack

Each choice has a reason. Change one by editing its row and adding a line to the log
in `roadmap.md`.

This table was decided on 2026-12-12, before the sky map became the front end and before
the open data catalogue was written. Two rows are now open questions, noted under the
table. Data sources are chosen in `docs/data/SOURCES.md`, not here.

## Decided

| Area | Choice | Why |
| --- | --- | --- |
| Language | Python 3.11+ | The language AI and data roles test, and the one this project exists to practise |
| Environment | `venv` and `pip` | Ships with Python; nothing extra to learn in week 1 |
| Numbers | NumPy | Standard array library |
| Science files | Astropy | Standard reader for the FITS files TESS uses |
| AWS access | boto3 | The official AWS library for Python |
| Tests | pytest | Standard; simple to read |
| Lint and format | Ruff, pinned to 0.17.7 (2026-12-14) | One fast tool for both. Pinned because 0.17 also formats Python code blocks in Markdown, so the version changes what passes |
| CI | GitHub Actions | Runs lint and tests on every push |
| Cloud | AWS, region `us-east-1` | The TESS data is in that region, and AWS is what the target employer runs |
| API | FastAPI, on Lambda as a container image | Typed, well documented, and costs nothing while idle |
| Storage | S3 | Cleaned light curves and plots are files |
| Infrastructure as code | Terraform | Widely used, and named in the target employer's postings |
| Front end (Tool 5) | ~~Next.js~~ Vite, TypeScript and Preact (changed 2026-12-14, see "The map's front end") | Next.js was chosen on 2026-12-12 because "Wasim already knows it"; measured on 2026-12-14 it used 91% of the map's JavaScript budget before any map code |

## To decide later

| Area | Decide when | Options |
| --- | --- | --- |
| FastAPI on Lambda adapter | Tool 1, Exercise 6 | Mangum, or the AWS Lambda Web Adapter |
| Fingerprint store | Tool 2 | DynamoDB, or Parquet files on S3 |
| Batch jobs | Tool 2 | SQS with Lambda, or Step Functions |
| Similarity index | Tool 3 | Our own k-d tree and hashing first; a library only for comparison |
| Monitoring | Tool 4 | CloudWatch metrics and alarms |

## Changed on 2026-12-24, on Wasim's word

React 19 in place of Preact, Tailwind 4 and Radix (the shadcn/ui way; since 2026-12-25 only its tabs, `@radix-ui/react-tabs`, fetched with the guide) for new parts, and Three.js on WebGPU for the worlds. Everything below about Preact and 150 kB is how it stood before, and why.

| What | Weight (gzip 9) | Limit |
|---|---|---|
| All a page could load without WebGPU, until 2026-12-25: React 68 kB, our own code | 194 kB for the 3D page, 125 kB for the flat map | 200 kB |
| What a page needs to begin, since 2026-12-26 | 151 kB | 200 kB (`LIMIT_BYTES`) |
| What comes after the first picture: over the picture 63, the guide 39, deeper space 19 (Milky Way, voids, clouds, galaxies up close) | 121 kB | 75, 40 and 46 kB (`LATER`; the last was 40 until the photographs of nebulae were counted there too, 2026-12-27) |
| For who asks, since 2026-12-27: the places inside a galaxy, a table of one's own, the faces of worlds of other stars, the orbits of double stars, what lies in a star or world (moved here out of the first load) | 15.2 kB | 16 kB (`LATER`) |
| The measuring page (`#measure`), since 2026-12-27 apart: no visitor loads it without that address | 9 kB | 12 kB (`LATER`) |
| Three.js with our worlds, after the first picture, only with WebGPU | 229 kB | 260 kB (`LATER_LIMIT_BYTES`) |

**Why stars and clouds stay on WebGL2 (2026-12-26).** Two million stars as points, and light added up through a volume, need nothing that WebGL2 lacks: one draw call for each cube of stars, and 3D textures for dust and density. The dear part of a frame is how many pixels of a volume are walked through, and that costs the same on either. So those pictures are drawn from a fraction of the pixels each time and joined with the pictures before (`gl/steady.ts`). In WebGL2 every browser gets all of it. The worlds stay on Three.js with WebGPU, where patches of ground can take their own sharp pictures. What would change this: moving or sorting stars on the graphics card itself, which needs compute shaders, and those only WebGPU has.

The plan and what each next piece waits for: [`../plans/active/platform.md`](../plans/active/platform.md).

## The map's front end (decided again 2026-12-14, after measuring)

**Decision: no Next.js for Star Search.** The site is a static build made with **Vite
8.4.2** from **TypeScript 7.0.2**, with **Preact 11.3.0** for the interface over the map
(panels, sheets, the list view, controls), the stars drawn with **plain WebGL2**, and the
text pages as static HTML. It is hosted on **Vercel** (Wasim's choice, unchanged), with
the security headers in `web/vercel.json`. Versions checked on the npm registry on
2026-12-14 and pinned exactly.

| Area | Choice | Why |
| --- | --- | --- |
| Hosting | Vercel, Wasim's Pro plan | His choice (2026-12-14: "We can use my Vercel Pro subscription and host it there") |
| Build | Vite 8.4.2, static output in `web/dist/` | One build tool; every page is a plain file; no server |
| Language | TypeScript 7.0.2, type-checked with `tsc --noEmit` | |
| Interface over the map | Preact 11.3.0 with hooks | 5.9 kB gzip; the same components-and-hooks model as React, so the briefs' component structure survives |
| Stars | Plain WebGL2, one instanced point shader | As the designer decided (`docs/design/build-notes.md`) |
| Text pages (How it works, About the data) | Static HTML pages in the same Vite build | No JavaScript needed to read them |
| Tests | Vitest 5.1.2 (logic), Playwright 1.66.0 (layout, keyboard), @axe-core/playwright 4.14.1 | Vitest's peer range includes Vite 8 (checked 2026-12-14) |
| Security headers | `web/vercel.json`, one policy for every path (below) | A static site has no server code to set them |

**Confirmed by Wasim**, 2026-12-14 about 07:25 UTC: "Sure. Do it" (to "Is it OK to move
Star Search's front end from Next.js to the static Vite and Preact build?"; hosting stays
on Vercel).

### The Vercel project's settings (2026-12-15)

| Setting | Value | Why |
| --- | --- | --- |
| Root Directory (set on Vercel, in Wasim's account) | `web` | The project first built from the top of the repository, found `pyproject.toml`, treated the site as a Python app and failed (`PYTHON_ENTRYPOINT_NOT_FOUND`). The site lives in `web/`. Set at Wasim's word on 2026-12-15 |
| `"framework": "vite"` in `web/vercel.json` | `vite` | The project's own framework setting on Vercel still says Python. This line overrides it from the repository, so the setting is reviewed and versioned with the code instead of living only in a dashboard (commit `6bf64fc`) |
| `buildCommand`, `outputDirectory`, `cleanUrls`, `headers` | `npm run build`, `dist`, `true`, the policy below | As decided on 2026-12-14 |

With both, the preview builds (deployment READY on 2026-12-15, preview only, behind
Wasim's Vercel login). Nothing is promoted to production without his approval.

### The measurements behind it

Same machine, 2026-12-14, scratch folder `/tmp/stackbench` (nothing installed into the
repository). Each page built for production; counted: every JavaScript file the built
page loads in a current browser (module scripts; `noModule` polyfills excluded) plus any
inline script, each compressed separately with gzip level 9 and brotli quality 11
(Node's zlib).

| Empty frame | JS files | Inline scripts | gzip -9 | brotli -11 | Share of 150 kB (gzip) |
| --- | --- | --- | --- | --- | --- |
| Next.js 16.5.1, App Router, static export (F0's stub, rebuilt) | 5 | 6 (3.6 kB raw) | **136.7 kB** | 116.3 kB | 91% |
| Next.js 16.5.1, Pages Router (F0's measurement, not repeated) | | | 118.2 kB | 101.1 kB | 79% |
| React 19 + react-dom through Vite (F0's rough run, not repeated) | | | 75.5 kB | 63.5 kB | 50% |
| **Vite 8.4.2 + Preact 11.3.0 with hooks, one stateful component** | 1 | **0** | **5.9 kB** | 5.3 kB | 4% |
| Vite 8.4.2, plain TypeScript, one DOM write | 1 | 0 | 0.4 kB | 0.4 kB | 0.3% |

My rebuild of F0's Next.js stub gave exactly F0's figures (136.7 and 116.3 kB).

### Why, honestly weighed

- **The budget is the visitor's.** Students will open the map on phones. With Next.js the
  frame alone takes 91% of the 150 kB before the map exists; with Preact it takes 4%,
  leaving about 144 kB for the renderer, data adapter, portraits, light curve and matches.
  Loosening the budget to fit a framework would put the tool before the visitor.
- **What Next.js would buy here: nothing we use.** No server, no accounts, no data
  fetching on a server, no routing beyond three pages. A static export uses none of its
  strengths.
- **Security improves.** This version's static export emits inline scripts whose hashes
  change with every build, and `headers()` does not work with `output: "export"` (F0 read
  this in the version's own docs), so a Content Security Policy would need
  `'unsafe-inline'`. The Vite build emits no inline script (checked in the built
  `index.html`), so the policy can forbid inline script outright.
- **Two build systems (Next.js for text pages, a separate map bundle) was rejected:**
  more to maintain and test for three text pages that need no JavaScript at all.
- **Against it:** Wasim's other products use Next.js, and he is learning it for AI
  engineering roles. In this repository the code he studies is the Python algorithms
  (CORE); the front end is PLUMBING and SUPPORTING. Preact uses the same component and
  hook ideas as React, so the front end still reads as familiar code. **Next.js was never
  his decision for Star Search:** his direction names Vercel for hosting
  (`WASIM_DIRECTION_2026-12-13.md`, line 112); Next.js came from the 2026-12-12 stack
  table ("Wasim already knows it", written by an agent) and was kept by the design notes.
  He is asked to confirm in the lead's report.

### The budget, defined so it cannot be argued with

**The map page may load at most 150 kB of JavaScript, measured as gzip level 9.** Counted:
every JavaScript file the built map page can load (its module scripts and everything they
import, eagerly or lazily, each file once) and any inline script. Not counted: fonts,
CSS, data files, images. Measured on the production build by
`web/scripts/measure-js.mjs` (written in F0, the same method as the table above), which
fails when the total exceeds 150 kB. Brotli is reported beside it for information only.
CSS has its own limit of 15 kB gzip (F0).

### The security headers (every path, `web/vercel.json`)

```
Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self';
  img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self';
  base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none';
  upgrade-insecure-requests
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=()
Cross-Origin-Opener-Policy: same-origin
```

The CSP is one line in the file. Rules that follow from it: no inline `<script>`, no
inline `style="..."` attributes in HTML (setting `element.style` from script is allowed),
no third-party requests of any kind, fonts and data served from the site itself. The
`vercel.json` format (`headers` with `source: "/(.*)"`) was read in Vercel's docs on
2026-12-14 (https://vercel.com/docs/project-configuration/vercel-json, page dated
2026-08-14). Whether Vercel adds HSTS by itself: not confirmed; F0 checks the headers on
the first preview deployment.

### The choice made earlier the same day (kept as history)

#### Superseded: Next.js static export (2026-12-14, morning)

| Area | Choice | Why |
| --- | --- | --- |
| Hosting | **Vercel, on Wasim's Pro plan** (Wasim, 2026-12-14) | Static files on a CDN; no server to run or pay for by the hour |
| Framework | **Next.js, static export** (`output: "export"`), one client-side map component | Wasim knows it; static export means no server code |
| Drawing the stars | **Plain WebGL2**: one instanced point shader, no rendering library | Each star carries one position per arrangement and the GPU blends them, so the glide costs the same for 12,000 stars as for 500,000 (`docs/design/build-notes.md`) |
| Words, controls, panels, portraits | **HTML over the canvas** | Real text: selectable, readable by screen readers, in our fonts |
| Fallback | A still Canvas 2D frame where WebGL2 is missing | Also serves reduced motion |
| Type | Satoshi (cleared for any use by Wasim, 2026-12-13) and Newsreader, self-hosted | |
| Front-end tests | Vitest for logic, Playwright for layout and keyboard paths, axe-core for accessibility | No network in tests |
| Data format | Column files read straight into typed arrays (`docs/data/MAP_DATA.md`, "Files for the browser") | No parsing step; the first view loads about 0.2 MB |

**My view (data lead), 2026-12-14.** I agree with the designer's choice and the reasons
given: the arrangement glide is a GPU problem, our marks are simple, and text must stay
text. Four cautions, none a disagreement with the direction:

1. **Ten thousand light-curve files.** 10,685 base stars have a light curve. One file
   each (as the fixtures do) would put about 10,700 small files, about 170 MB, into a
   static deployment. Vercel's limits on files per deployment and on bandwidth for this
   plan were not checked today (**not confirmed**). The data side will shard the release
   files into about 100 files with an offset index (`MAP_DATA.md`), and the front end
   must always read through `index.json`.
2. **Gaia IDs are 19 digits.** JavaScript numbers lose them. They travel as text and must
   never be parsed into a number; the designer's F1 test already checks this.
3. **WebGL contexts are lost on phones.** The renderer must handle
   `webglcontextlost` and `webglcontextrestored` and rebuild its buffers, or the map goes
   blank after a phone sleeps. Not in the build notes; added to F2's brief.
4. **Next.js weight.** The map route's budget is 150 KB of JavaScript, gzipped. Next.js
   with React uses a large part of that before any map code (not measured today). F0
   must measure the empty frame's bundle first; if it leaves too little, the map
   component can be loaded without React's runtime on that route. Measure before
   deciding.

## Open since 2026-12-13

- **Front end.** Settled on 2026-12-14: see "The map's front end" above. Aladin Lite is
  not the renderer; it may return later as an optional photograph layer.
- **Data access libraries.** Decided 2026-12-13 for the first data client: **boto3**
  (already a dependency) with unsigned requests for the TESS bucket, and **astropy** to
  read the FITS file. Reason: no new dependency, full control over which flux column
  and which flags are used, and easy to test with a fake client. The connectivity check
  uses only the Python standard library so that it runs before anything is installed.
  `astroquery`, `lightkurve`/`lksearch` and `pyvo` remain candidates for the TIC and
  Gaia clients; each addition is recorded here with its reason.
- **Agent access.** A Model Context Protocol server, designed in `agent-access.md`. No
  SDK chosen yet.

## Cost rules

- Set a billing alarm before creating anything.
- Nothing that bills by the hour while idle.
- Read the TESS bucket from `us-east-1` to avoid transfer charges.
