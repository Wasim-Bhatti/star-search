# Tool 1: Light curve viewer

**Goal.** Give it a star ID and a sector. It fetches that star's brightness record from
S3, removes the slow drift, and returns clean data and a plot.

**Done when.** Any star in one TESS sector returns a plot in under five seconds.

**You will learn.** Reading science files, the sliding-window median, S3, and a first
API on Lambda.

**How to read this document since 2026-12-13.** Agents now write all the code (see
`AGENTS.md`). Each exercise below is done by an agent as one small change. Wasim's part
is the study step: read the change in the order its walkthrough gives, answer the
"check yourself" questions, and fill in the "reviewed" date in
`docs/learning/LEARNING_MAP.md`. Study tiers: the rolling median (Exercise 3) and the
drift removal (Exercise 4) are CORE; the loader (Exercise 2) is SUPPORTING; the API and
the deployment (Exercises 5 and 6) are PLUMBING. Where an exercise says "you", read it
as the steps the change must cover. If Wasim chooses to write a CORE piece himself, the
original steps still apply as written.

## The shape of it

```
star ID, sector
   -> find the file in S3        (data/tess.py)
   -> read time, flux, quality   (data/tess.py)
   -> drop bad points
   -> rolling median             (algorithms/rolling_median.py)   <- CORE: study line by line
   -> flux / median = clean flux
   -> JSON and a plot            (API, week 3)
```

## Exercises

Tick each one in `docs/product/roadmap.md` as you finish it.

### Week 1: see the data

**Exercise 0. Environment.** Follow the setup steps in the README. `python -m pytest`
should report some tests passed and some `xfailed`. The xfailed ones are your
specification for Exercise 3.

**Exercise 1. Look at the bucket.** The path helper in `src/starsearch/data/tess.py`
assumes this layout, taken from the archive's documentation:

```
s3://stpubdata/tess/public/tid/s0001/0000/0000/2515/5310/
     tess2018206045859-s0001-0000000025155310-0120-s_lc.fits
```

That is sector 1 and TIC ID 25155310, with the 16-digit ID split into four groups.
Confirm it against the real bucket. With the AWS CLI installed:

```powershell
aws s3 ls --no-sign-request s3://stpubdata/tess/public/tid/s0001/0000/0000/2515/5310/
```

Write down what you see in the log in `docs/product/roadmap.md`. If the layout differs, fix
`light_curve_prefix` and its tests first.

**Exercise 2. Load one light curve.** Implement `load_light_curve` in
`src/starsearch/data/tess.py`. Its docstring lists the steps. Anonymous S3 access with
boto3 looks like this:

```python
import boto3
from botocore import UNSIGNED
from botocore.config import Config

s3 = boto3.client("s3", region_name="us-east-1", config=Config(signature_version=UNSIGNED))
```

Then plot flux against time with Matplotlib and save the picture. Look at it. What do
you notice?

### Week 2: clean the data

**Exercise 3. Rolling median (CORE).** Implement `rolling_median` in
`src/starsearch/algorithms/rolling_median.py`. An agent writes it in two small CORE
changes, each with a walkthrough: first the simplest correct version, then the faster
one. Wasim studies each before the next CORE change lands. If he chooses to write it
himself instead, the agent gives hints and reviews, and these are his steps:

1. Read the docstring and the tests in `tests/test_rolling_median.py`.
2. Write the simplest version that could work. Run `python -m pytest`.
3. When every test passes, pytest will report them as failed with `XPASS(strict)`.
   That is the signal to delete the `pytestmark` line at the top of the test file.
4. Run `python -m pytest -m slow`. If it is too slow, work out why. How many
   operations does your version do for `n` points and a window of `w`? Then make it
   faster. Ideas to look up: keeping the window sorted with `bisect`, or two heaps.
5. Write the time and space complexity in the docstring.

**Exercise 4. Remove the drift.** Divide the flux by its rolling median. Choose a
window long enough to follow the slow drift and short enough to leave dips alone.
Save a before and after plot. Which window did you choose, and why?

### Week 3: serve it

**Exercise 5. An API on your machine.** Add FastAPI. One route:
`GET /stars/{tic_id}?sector=1` returns the times, clean flux and a link to the plot.
PLUMBING: an agent writes the routing and the handler; the handler only calls the
loader and the CORE functions, so there is nothing new to study here.

**Exercise 6. Deploy.** Set an AWS billing alarm first. Then package the API as a
container image, run it on Lambda, and put it behind an HTTPS address, all defined in
Terraform. Record the adapter choice in `docs/architecture/stack.md`.

### Week 4: finish it

**Exercise 7. Prove it.** Run ten different stars through the deployed API and time
each. Write the Tool 1 section of the README with one demo plot. Tick "done when".

## Questions to be able to answer afterwards

- Why a median and not a mean?
- What is the time complexity of your rolling median, and what was it before you
  improved it?
- What does a quality flag of zero mean, and what happens if you ignore the flags?
- Where does the five seconds go: finding the file, downloading it, or computing?
