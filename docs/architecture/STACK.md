# Stack

Each choice has a reason. Change one by editing its row and adding a line to the log
in `PROGRESS.md`.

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
| Front end (Tool 5) | Next.js | Wasim already knows it |

## To decide later

| Area | Decide when | Options |
| --- | --- | --- |
| FastAPI on Lambda adapter | Tool 1, Exercise 6 | Mangum, or the AWS Lambda Web Adapter |
| Fingerprint store | Tool 2 | DynamoDB, or Parquet files on S3 |
| Batch jobs | Tool 2 | SQS with Lambda, or Step Functions |
| Similarity index | Tool 3 | Our own k-d tree and hashing first; a library only for comparison |
| Monitoring | Tool 4 | CloudWatch metrics and alarms |

## The map's front end (decided 2026-12-14)

| Area | Choice | Why |
| --- | --- | --- |
| Hosting | **Vercel, on Wasim's Pro plan** (Wasim, 2026-12-14) | Static files on a CDN; no server to run or pay for by the hour |
| Framework | **Next.js, static export** (`output: "export"`), one client-side map component | Wasim knows it; static export means no server code |
| Drawing the stars | **Plain WebGL2**: one instanced point shader, no rendering library | Each star carries one position per arrangement and the GPU blends them, so the glide costs the same for 12,000 stars as for 500,000 (`docs/design/BUILD_NOTES.md`) |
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
- **Agent access.** A Model Context Protocol server, designed in `AGENT_ACCESS.md`. No
  SDK chosen yet.

## Cost rules

- Set a billing alarm before creating anything.
- Nothing that bills by the hour while idle.
- Read the TESS bucket from `us-east-1` to avoid transfer charges.
