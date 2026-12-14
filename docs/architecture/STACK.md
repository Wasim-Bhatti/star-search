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

## Open since 2026-12-13

- **Front end.** Next.js was chosen for Tool 5 as a site to browse and compare. The
  Explorer is now an interactive sky map. Whether Next.js stays, and which sky
  rendering library it uses (for example Aladin Lite, licence LGPL-3.0-or-later, see
  `docs/data/sources/sky-imagery.md`), waits for the map concept in `docs/design/` and
  Wasim's choice in `docs/plan/FOCUS_OPTIONS.md`.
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
