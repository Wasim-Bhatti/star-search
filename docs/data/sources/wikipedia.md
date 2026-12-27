# Wikipedia, for the facts on the cards

This page is about the facts written by hand. The openings of thousands more articles, quoted by a program, are in [guide.md](guide.md).

Read 2026-12-25; the 53 planets of other stars on 2026-12-26; 58 star clusters and 62 nebulae more on 2026-12-27, and on the same day 256 galaxies, stars, planets, moons and black holes.

| Item | Value | Source |
|---|---|---|
| What we use | 496 articles of the English Wikipedia, for 502 well-known things (a few share an article) | `web/public/data/space/facts.json` names each |
| How | Read page by page. Of the first 73, 56 as stored copies and three (Gaia BH1, BH2 and BH3) from the site itself; everything since then from the site itself. The day of each copy is in the file and on the card | |
| Licence | Text: CC BY-SA 4.0 | Stated at the foot of each article |
| What we publish | 1,082 facts in our own words. Beside each, the short sentence of the article it rests on, marked as a quotation, with a link and the date | `Wonders.tsx` |
| Our file's terms | CC BY-SA 4.0, unlike the star files, which are non-commercial | said in the file and on "About the data" |

## How a fact gets in

1. Read the article. Pick what a curious twelve-year-old would repeat to a friend.
2. Write it in our own words, and keep the sentence that says so.
3. Every number in the fact must be in the quotation. `web/src/lib/space/stories.test.ts` fails otherwise.
4. Nothing may clash with our own measured numbers. One fact about the Sombrero Galaxy's black hole was left out for that: the article says a billion Suns, the measurement we use says 660 million. For the same reason the weight of Gaia BH1 is not among its facts ([gaia.md](gaia.md)). The article on Gaia BH1 also names a "Gaia BH27" as the nearest: Gaia's table has 26 confirmed ones and the nearest is BH21, so we did not use that sentence.

## Planets of other stars

Their key in the file is the planet's name as our own lists have it ("51 Peg b"). Three rules came on top:

- **No refuted planet.** `tests/test_planetnames.py` compares the stories with the list of refuted ones in `systems.py`.
- **A doubted planet says so.** NASA marks Kepler-186 f and Kepler-452 b as questioned by a published paper, so one of the facts of each says it, and a test holds us to that. The planets of Tau Ceti have no story: the article calls those on our map unconfirmed.
- **No size that clashes with the map.** Kepler-186 f is 1.17 Earths wide in the article and 1.43 on our map. The fact only says that it was announced as about the Earth's size.

A test cannot tell whether the words say what the sentence means. Somebody has to read them.

## Clusters and nebulae

- **The key is the title of the card**, "Messier 2" and not "NGC 7089". Where people say a name, the list has it since 2026-12-27 (`spoken.py`), and the number is still found by the search.
- **Two facts at least**, so that one of them can be the riddle without giving the name away.
- **Said as surely as the article says it.** Where it has "probably" or "is thought to", our sentence has "it seems" or "perhaps".

## Galaxies, stars and planets of the third round

- **Held against our own numbers.** Every width, weight, light, warmth and distance in a new fact was compared with what the card shows. Where they clash, the number is gone or the fact is another one. Peacock gives 2,200 Suns of light in the article and 720 on our map; WASP-33 b is at 3,200 °C there and 2,780 K here; HR 5171 is over a thousand Suns wide there and 104 here, so it has no story at all.
- **No place, no wonder.** Alnilam, Meissa, Almaaz, Wezen, Sadr, Arneb, Rho Cassiopeiae, the Garnet Star and R Coronae Borealis have articles worth telling, but Gaia and Hipparcos give no distance for them that we trust, so the map has nowhere to fly to.
- **Doubted things are left out.** HD 40307 g may not exist.

## Limits

- An encyclopedia is not a measurement. Numbers on the cards come from catalogues; these are stories beside them.
- Articles change. The date says which one we read.
- The other things on the map have no hand-written fact. Many have a quotation ([guide.md](guide.md)), and all get their rank on our own map instead, which `stories.ts` counts and which claims nothing about the whole sky.

## Going further

By hand this stops at a few hundred. For thousands we quote the article's own first sentences ([guide.md](guide.md)), which costs nothing and can be checked. A cheap language model could pick better sentences than the first. It would have to pass rule 3 by machine and a person would still have to read a sample, because a model can word a true number falsely. A model costs money for each run, so that is Wasim's decision.
