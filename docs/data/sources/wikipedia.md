# Wikipedia, for the facts on the cards

This page is about the facts written by hand. The openings of thousands more articles, quoted by a program, are in [guide.md](guide.md).

Read 2026-12-25.

| Item | Value | Source |
|---|---|---|
| What we use | 73 articles of the English Wikipedia, one for each well-known thing | `web/public/data/space/facts.json` names each |
| How | Read page by page, 56 as stored copies and three (Gaia BH1, BH2 and BH3) from the site itself. The day of each copy is in the file and on the card | |
| Licence | Text: CC BY-SA 4.0 | Stated at the foot of each article |
| What we publish | 194 facts in our own words. Beside each, the short sentence of the article it rests on, marked as a quotation, with a link and the date | `Wonders.tsx` |
| Our file's terms | CC BY-SA 4.0, unlike the star files, which are non-commercial | said in the file and on "About the data" |

## How a fact gets in

1. Read the article. Pick what a curious twelve-year-old would repeat to a friend.
2. Write it in our own words, and keep the sentence that says so.
3. Every number in the fact must be in the quotation. `web/src/lib/space/stories.test.ts` fails otherwise.
4. Nothing may clash with our own measured numbers. One fact about the Sombrero Galaxy's black hole was left out for that: the article says a billion Suns, the measurement we use says 660 million. For the same reason the weight of Gaia BH1 is not among its facts ([gaia.md](gaia.md)). The article on Gaia BH1 also names a "Gaia BH27" as the nearest: Gaia's table has 26 confirmed ones and the nearest is BH21, so we did not use that sentence.

A test cannot tell whether the words say what the sentence means. Somebody has to read them.

## Limits

- An encyclopedia is not a measurement. Numbers on the cards come from catalogues; these are stories beside them.
- Articles change. The date says which one we read.
- The other things on the map have no hand-written fact. Many have a quotation ([guide.md](guide.md)), and all get their rank on our own map instead, which `stories.ts` counts and which claims nothing about the whole sky.

## Going further

By hand this stops at a few hundred. For thousands we quote the article's own first sentences ([guide.md](guide.md)), which costs nothing and can be checked. A cheap language model could pick better sentences than the first. It would have to pass rule 3 by machine and a person would still have to read a sample, because a model can word a true number falsely. A model costs money for each run, so that is Wasim's decision.
