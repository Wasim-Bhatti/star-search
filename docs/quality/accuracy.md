# How we know it is true

Accuracy is this product's first goal (Wasim, 2026-12-24: "This is our #1 goal. Accuracy."). Tests of the code say it does what we meant. This page is about the other question: is what we show true?

Until 2026-12-24 only the first was tested. Every test passed while Alpha Centauri B was 7% too near, ten neighbouring systems were missing, and a page said nobody had surveyed a part of the sky that had been surveyed for years.

## The five guards

| Guard | What it stops | Where |
|---|---|---|
| **Outside measurements** | A shipped value that disagrees with what other people measured | `benchmarks/*.csv`, scored by `src/starsearch/truth/score.py`, held by `tests/test_truth.py` |
| **Errors put in on purpose** | A check that cannot fail. Each check must catch a mistake we really made or a classic one | second half of `tests/test_truth.py` |
| **Margins we measured** | A margin of error that is only a claim | `src/starsearch/mapdata/calibrate.py` writes `benchmarks/calibration.json`; `tests/test_calibration.py` holds the code to it |
| **The claims list** | A strong sentence ("every", "nobody", any number) that nobody checked | `docs/quality/claims.json`, held by `web/src/app/claims.test.ts` |
| **No edges of our own** | A cut we made that looks like structure in the sky | `tests/test_deep.py` and `web/src/lib/deep/scenes.test.ts` |

The scores go to the public page "How accurate is it?" (`web/how-accurate/`), failures included. The page reads `web/public/data/scorecard.json`; a test fails if that file says anything the checks do not.

## Rules

1. A pass mark may be raised. It is lowered only with the reason written beside it in `score.py`.
2. A mistake found is fixed, given a check that would have caught it, and added to "What we got wrong" on the public page.
3. New public words with a number or an "every" go in `claims.json` with their evidence in the same commit.
4. A benchmark is fetched on purpose, never by a test: `python -m starsearch.truth.benchmarks --out benchmarks`. Read the difference before committing it.
5. Say which checks are independent. Where the map uses the same measurements as the check, agreement shows a faithful copy and no more.

## What we found by comparing (2026-12-24)

- **Hipparcos's errors are too small by a constant.** Against Gaia, on 90,000 stars, ordinary solutions behave as errors should once 0.56 mas is added in quadrature, at every brightness from magnitude 4 to 13. Where the star did not move like a single star, its own error must also be 1.5 times larger. So "sure" and "rough" are now decided on the realistic error (`distance.py`), and some famous stars, Rigel among them, went from sure to rough.
- **One paper's rows in the diameter catalogue are wrong.** 31 of the 35 rows of van Belle et al. 2009 in JMDC hold about 1.02 where a diameter in milliarcseconds should be. They look like a conversion factor in the wrong column. We leave that paper out, and accept any other lone measurement only if the star's colours agree with it.
- **Our earlier width scores were partly unfair to ourselves**, because they used those rows as truth.
- **The 1997 globular cluster list** was more than 20% off for 17 of 143 clusters.

## How it was run

```sh
python -m starsearch.mapdata.build --out /tmp/map --cache /tmp/map-cache
python -m starsearch.mapdata.calibrate --cache /tmp/map-cache --out benchmarks/calibration.json
python -m starsearch.mapdata.deep --out /tmp/deep --cache /tmp/deep-cache
python -m starsearch.truth.score --data web/public/data --write
```

The margins in `distance.py` and `widths.py` come from the second command. If it finds something new, change the constants there, build again, and say so here.

## What this does not prove

- Benchmarks are mostly bright, well-studied stars. The faint red dwarfs that fill the map are tested only for their distances.
- Beyond 33 light years nobody has an exhaustive list, so stars Gaia failed on between 33 and 100 light years may still be missing. CNS5 helps out to 82.
- No one outside the project has reviewed any of it. Wasim is an astronomer and can judge the science, but he is also its author; an outside review needs somebody else.
