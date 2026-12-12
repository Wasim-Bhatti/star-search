# Stack

Each choice has a reason. Change one by editing its row and adding a line to the log
in `PROGRESS.md`.

## Decided

| Area | Choice | Why |
| --- | --- | --- |
| Language | Python 3.11+ | The language AI and data roles test, and the one this project exists to practise |
| Environment | `venv` and `pip` | Ships with Python; nothing extra to learn in week 1 |
| Numbers | NumPy | Standard array library |
| Science files | Astropy | Standard reader for the FITS files TESS uses |
| AWS access | boto3 | The official AWS library for Python |
| Tests | pytest | Standard; simple to read |
| Lint and format | Ruff | One fast tool for both |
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

## Cost rules

- Set a billing alarm before creating anything.
- Nothing that bills by the hour while idle.
- Read the TESS bucket from `us-east-1` to avoid transfer charges.
