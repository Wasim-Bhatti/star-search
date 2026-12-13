# Project overview

Updated 2026-12-13 for the new authorship rule and the sky map direction, and again the
same day for Wasim's decided focus (`FOCUS.md`): amateur astronomers and students first,
an Earth-centred map with filters, and agent access. The sentences the first update
replaced are quoted in `docs/archive/README.md`.

## The idea

Stars change in brightness. Some pulse, some flare, some are eclipsed by a companion,
and some dim briefly when a planet crosses in front of them. A record of one star's
brightness over time is called a light curve.

star-search lets you pick any star and find the stars whose light curves behave most
like it. It also ranks the strangest stars in each new batch of data.

## Why build it

- **Learning.** Each tool teaches a set of algorithms and one or two AWS services, in
  Python. Agents write the code; the ideas Wasim must master are marked CORE and
  arrive in small changes with a walkthrough (see `CLAUDE.md`).
- **Evidence.** It is a research prototype taken to a monitored, self-updating service,
  which is the work an AI developer does.
- **Astronomy.** It is a first step toward studying physics, and it may be useful to
  people who look at this data.

## The five tools

| Tool | What it does | What it teaches | Done when |
| --- | --- | --- | --- |
| 1. Light curve viewer | Give it a star ID; it fetches the brightness record from S3, removes the drift and returns clean data and a plot | Reading science files, sliding-window median, S3, a first API on Lambda | Any star in one TESS sector returns a plot in under five seconds |
| 2. Fingerprint | Turns a light curve into a short list of numbers: period, amplitude, shape | Period search, binning, prefix sums, batch jobs with a queue | 1,000 stars fingerprinted and stored |
| 3. Twin finder | Returns the ten stars most like a given one | Nearest-neighbour search: brute force, then a k-d tree, then hashing; heaps for top-k | A known eclipsing binary's twins are mostly eclipsing binaries |
| 4. Oddity ranking | Scores how unusual each star is and refreshes when new data lands | Anomaly detection, event-driven pipelines, monitoring | The monthly refresh runs with no action from anyone |
| 5. Explorer | An interactive site to browse, compare and explain what you are seeing | Next.js against our own API | Someone with no astronomy background can use it |

## Principles

1. **Small and finished beats large and started.** One tool at a time.
2. **Start with 1,000 stars from one sector.** Scale comes after the tool works.
3. **Understood, not just shipped.** Agents write all the code. CORE code is marked,
   explained and reviewed by Wasim before more CORE code piles up; see `CLAUDE.md` and
   `docs/learning/LEARNING_MAP.md`.
4. **Slow and correct first, then fast.** Every algorithm has a reference version in
   its tests.
5. **Cheap to run.** Nothing bills while idle.
6. **No brand yet.** No logo, name or domain until Tool 3 works.

## Data

NASA's TESS mission, read from the public S3 bucket `stpubdata` in `us-east-1`. No AWS
account is needed to read it. Terms used in this project are in `GLOSSARY.md`.

Every other open source we might use (Gaia, ZTF, Kepler, JWST, variable star
catalogues, whole-sky catalogues for the map, sky imagery) is catalogued, with access
rules and licences, in `docs/data/SOURCES.md`.

## The sky map

Since 2026-12-13 the fifth tool, the Explorer, is the product's face: one map with Earth
at the centre, zooming outward through ever more distant stars, with filters on
brightness, colour, motion, size, distance and variability, and panels that open over
it. Its concept is in `docs/design/` (owned by the map design work); what the data can
support is in `docs/data/MAP_DATA.md`. The matching engine appears in it as "stars like
this one". Agents reach the same data through tools designed in
`docs/architecture/AGENT_ACCESS.md`. The decision is in `FOCUS.md`.

## Not in scope

- Discovering or confirming planets. Other projects do that well.
- Every star TESS has observed. We start with one sector.
- A product or a business. This is a learning and portfolio project.

## Who

Built by Wasim Bhatti. AI agents write the code, explain it and mark what he must
study; Wasim directs the work and reviews the CORE code.
