# Study rules

How Star Search marks the code Wasim must study, and how CORE code is written and reviewed. `AGENTS.md` carries the short form; this page is the whole rule. `tests/test_study_tiers.py` and the `tiers.test.ts` files keep it true.

## Who writes what

**Agents write all of the code.** That includes the algorithms. The old rule, that
Wasim writes the algorithms by hand, ended on 2026-12-13.

The caveat: the code he must study is marked clearly, and it arrives in a form he can
study. Every source file carries a **study tier**, and CORE code follows the rules in
"CORE code" below.

If Wasim says he wants to write a CORE piece himself, the agent does not write it.
The agent explains the idea, gives a hint before an answer and a smaller hint before a
bigger one, writes or extends the tests that pin down the behaviour, and reviews what
he wrote: correctness first, then complexity, then style.

## The learning-marker convention

### The three study tiers

| Tier | What Wasim must be able to do | Typical content |
| --- | --- | --- |
| **CORE** | Explain it line by line, defend the design, and answer interview questions on it without notes | The algorithms that make matching work: detrending, period search, fingerprints, similarity search, anomaly scores |
| **SUPPORTING** | Describe the approach and its trade-offs, and say what would break if it changed | Data cleaning choices, cross-matching rules, storage formats, map colour and brightness scales, the specification tests of CORE code |
| **PLUMBING** | Say what it does and where it is | Packaging, CI, API routing, infrastructure, HTTP clients, test scaffolding, glue |

### How a tier is decided

Ask these questions in order and stop at the first yes.

1. Would an interviewer, or a scientist reading the results, expect Wasim to explain
   this idea in his own words? **CORE.**
2. Does it make a choice with real trade-offs that changes the results or what a
   visitor sees? **SUPPORTING.**
3. Otherwise: **PLUMBING.**

Defaults by location, which the questions above override:

| Location | Default tier |
| --- | --- |
| `src/starsearch/algorithms/` | CORE |
| `src/starsearch/data/` | SUPPORTING |
| Tests that specify CORE behaviour, including their reference implementations | SUPPORTING |
| Everything else (other tests, API, infrastructure, build, CI, front-end glue) | PLUMBING |

One tier per file. If a file would need two tiers, split it so that CORE code sits in
its own module.

**Who may change a tier.** An agent proposes the tier of a new file in its walkthrough
or change summary. An agent may **raise** a tier on its own when in doubt. Only Wasim
may **lower** a tier. Every change of tier is a dated line in the "Tier changes" log in
`docs/learning/LEARNING_MAP.md`, with who decided and why.

### How a file declares its tier

The module docstring of every Python file under `src/` and `tests/` starts with its
one-line summary, a blank line, then the tier line. The tier line is exactly one of:

```
Study tier: CORE
Study tier: SUPPORTING
Study tier: PLUMBING
```

Files in other languages put the same line in the first comment block. Configuration
files that cannot hold comments (JSON) are PLUMBING and need no line.

**A SUPPORTING file** adds one paragraph headed `Approach and trade-offs:`.

**A CORE file** adds, in this order:

```
"""Rolling median of a light curve, used to remove slow drift.

Study tier: CORE
Learning map: docs/learning/LEARNING_MAP.md (row: rolling_median)

What to understand:
    - The idea, in two or three plain points.

Why it is written this way:
    - The choice made, and the reason.

Alternatives considered:
    - Each alternative, with why it was not chosen (cost, accuracy, clarity).

Check yourself:
    1. Three to five questions he should answer from memory.
       The answers live in the walkthrough, not in the code.
"""
```

### docs/learning/LEARNING_MAP.md

It lists every CORE and SUPPORTING module, in the order to study them, with four
columns that matter: **written** (date), **explained** (link to the walkthrough and the
STUDY entry), **reviewed by Wasim** (date) and **notes**.

**An agent never writes in the "reviewed by Wasim" column.** Only he does. An agent
that believes something has been reviewed asks him to fill it in.

### CORE code

- **Small changes.** One CORE change adds or changes at most about 150 lines of CORE
  code, not counting tests. Bigger work is split.
- **A walkthrough with every change.** It goes in `docs/learning/walkthroughs/`, named
  `YYYY-MM-DD-<module>.md`, and holds: what changed and why; the order to read the
  code in; the idea in plain words with a worked example on paper-sized input; time and
  space complexity; the answers to the "check yourself" questions; one thing to try
  changing to see what breaks. Link it from `LEARNING_MAP.md` in the same change.
- **Tests first.** A slow, obviously correct reference implementation lives in the
  tests, and the fast version is checked against it.
- **Written ahead, merged after review.** Changed on 2026-12-13 at Wasim's request
  ("Let it be written ahead - but remember, mark the core things I have to review by
  myself at a later date"). CORE code may be written ahead of his review on the
  `phase-2` branch, each change still small and with its walkthrough. **No CORE code is
  merged to `main` until he has reviewed it.** (C1 to C13 went there at his request on
  2026-12-26 and still await his review.) The earlier limit of two changes or 300
  lines awaiting review no longer applies.
- **Marked for review.** Every CORE change that he has not yet reviewed is a row in
  `docs/learning/LEARNING_MAP.md` with a "written" date and an empty "reviewed" column,
  in the order he should study them. The top of that file states how many changes and
  how many lines are waiting. Any public page built on unreviewed CORE code says so in
  `docs/product/roadmap.md`.
