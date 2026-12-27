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

## Are the worlds where we say? (2026-12-24)

- **Against JPL Horizons**, on 21 days from 1901 to 2049, all 18 worlds (`benchmarks/horizons.csv`, `horizons.test.ts`): planets within 0.22 degrees (Saturn is the worst), most within 0.03. Our Moon within 0.025. The eight other moons were fitted to the same service (`src/starsearch/mapdata/moons.py`), so agreement on days kept out of the fit shows that the path is right, and not that JPL is.
- **Against eclipses**, which owe nothing to that fit: the middle of the Moon's shadow in 1999, 2017, 2024 and 2027 falls within 90 km of where NASA's list puts it. With the shorter sum we used before, it was up to 330 km off, and no check of ours had noticed.
- **Clocks.** The Earth's spin runs 69 seconds behind the even time that orbits keep. We allowed for that only from this day on. After 2026 the difference is a guess.

## Is that what the Earth looks like? (2026-12-24)

Wasim, on the first version: "The Earth model doesn't look like the Earth even one bit." He was right, and no check of ours had looked. The first version was an old picture with too little air. Now:

- **The Earth is compared with photographs of the same moments.** NASA's EPIC camera, a million miles away towards the Sun, takes the whole sunlit Earth several times a day. We set our clock to three of its pictures (22 December 2026, 0, 9 and 17 hours UTC) and put the two side by side. The same lands must be in the middle, the same edge must be dark, and the blue, the haze towards the edge and the brightness of cloud and desert must look alike. The clouds differ, because ours are those of one day, and the card says so.
- **The other worlds** are compared with a natural-colour photograph of each, and their maps are moved to its colours (`colours_like` in `worldmaps.py`). Io and the Galilean moons are the least sure: published pictures of them differ among themselves.
- **This is a comparison by eye**, unlike the scores on the public page. What is tested by machine: which land faces the Sun at a given time (`where_are_the_planets`), sizes, tilts and flattening, and that the insides in the code match [`../data/INTERIORS.md`](../data/INTERIORS.md).
- **Flicker is measured.** Turn a little for 14 frames and count the points that jump in one frame and are back in the next. On the Earth, the Moon, Jupiter and Saturn that is at most two points in 350,000 by more than 40 of 255 steps (at most 17 by more than 20, on the Moon). The stars behind were switched off for this, because a star that moves by one point counts as a jump. Not measured: real graphics cards, and the first version, which would not run beside the new one.

## How hot are the hot stars? (2026-12-27)

Side by side, thirty hot stars of our wonders looked the same. Their heat came from their colour, which stops telling anything above 10,000 K. The public check on heat had passed all along, because it holds only stars like the Sun and cooler ones, and says so. Now 5,800 stars have the heat that papers give them, and a test holds that no star of type O or B takes its heat from its colour (`tests/test_starheat.py`, [`../data/sources/star-heat.md`](../data/sources/star-heat.md)).

## How it was run

```sh
python -m starsearch.mapdata.build --out /tmp/map --cache /tmp/map-cache
python -m starsearch.mapdata.starheat --cache /tmp/map-cache   # after copying /tmp/map to web/public/data/map
python -m starsearch.mapdata.calibrate --cache /tmp/map-cache --out benchmarks/calibration.json
python -m starsearch.mapdata.deep --out /tmp/deep --cache /tmp/deep-cache
python -m starsearch.truth.score --data web/public/data --write
```

The margins in `distance.py` and `widths.py` come from the second command. If it finds something new, change the constants there, build again, and say so here.

## What this does not prove

- Benchmarks are mostly bright, well-studied stars. The faint red dwarfs that fill the map are tested only for their distances.
- Beyond 33 light years nobody has an exhaustive list, so stars Gaia failed on between 33 and 100 light years may still be missing. CNS5 helps out to 82.
- No one outside the project has reviewed any of it. Wasim is an astronomer and can judge the science, but he is also its author; an outside review needs somebody else.
