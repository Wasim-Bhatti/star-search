# Archive

Superseded documents, kept unchanged, and the exact wording of passages that were
reworded in place. Nothing here is current guidance.

## Files

| File | Was | Why archived | Date |
| --- | --- | --- | --- |
| `CLAUDE-2026-12-12.md` | `CLAUDE.md` at the root, including its uncommitted additions about `STUDY.md` | Replaced by the new rule that agents write all code, with study tiers for what Wasim must learn. Byte-identical to the file before the rewrite | 2026-12-13 |
| `ROOT-README-2026-12-12.md` | `README.md` at the root, including its uncommitted link to `STUDY.md` | Rewritten for the new rule, the sky map direction and the new doc layout. Byte-identical to the file before the rewrite | 2026-12-13 |

## Docs moved on 2026-12-13 (not archived; still current)

| Old path | New path | Content change |
| --- | --- | --- |
| `docs/PROJECT_OVERVIEW.md` | `docs/product/PROJECT_OVERVIEW.md` | Three sentences reworded (below); sections added on other data sources and the sky map |
| `docs/GLOSSARY.md` | `docs/product/GLOSSARY.md` | Terms added at the end; nothing removed |
| `docs/STUDY.md` | `docs/learning/STUDY.md` | Two sentences reworded (below); a pointer to the learning map added |
| `docs/tools/01-light-curve-viewer.md` | `docs/learning/tools/01-light-curve-viewer.md` | Three passages reworded (below); a note on how to read the exercises added |
| `docs/STACK.md` | `docs/architecture/STACK.md` | Note and "Open since 2026-12-13" section added; nothing removed |
| `docs/PROGRESS.md` | `docs/plan/PROGRESS.md` | Three passages reworded (below); log line and open question added |
| `docs/LATER.md` | `docs/plan/LATER.md` | A note added to the sky map line; a "Data" section added; nothing removed |

## Passages reworded in place, with their old wording

All changes made on 2026-12-13 because the rule "Wasim writes the algorithms by hand"
was replaced by "agents write all code; CORE code is marked for study".

**`docs/product/PROJECT_OVERVIEW.md`**

- Old: "- **Learning.** Each tool teaches a set of algorithms and one or two AWS services,
  in Python, written by hand."
- Old: "3. **Algorithms by hand.** Wasim writes them; see `CLAUDE.md`."
- Old: "Built by Wasim Bhatti. Claude reviews, explains and writes the plumbing."

**`docs/learning/STUDY.md`**

- Old: "covers three things: the physics and astronomy behind the data, the algorithms
  you write, and the AWS services you use (which are also the AWS Machine Learning
  Engineer exam's material)."
- Old: "**Your turn.** After Exercise 3, write here what your first version cost, what
  your improved one costs, and why."

**`docs/learning/tools/01-light-curve-viewer.md`**

- Old: "-> rolling median (algorithms/rolling_median.py) <- yours, by hand"
- Old: "**Exercise 3. Rolling median, by hand.** Implement `rolling_median` in
  `src/starsearch/algorithms/rolling_median.py`. No coding agent for this one."
  (The numbered steps that followed are kept unchanged, now as the steps Wasim follows
  if he chooses to write it himself.)
- Old: "Claude may scaffold the routing; you write what happens inside."

**`docs/plan/PROGRESS.md`**

- Old: "**Current tool:** 1. Light curve viewer" and "**Target:** Tools 1 to 3 published
  by the end of February 2027" (the target is kept, marked as to be confirmed).
- Old: "- [ ] Exercise 3: `rolling_median` written by hand, tests pass"
- Old: "- Which adapter runs FastAPI on Lambda? Decide in Exercise 6 and record it in
  `STACK.md`." (kept, with the new path to `STACK.md`)
